const mongoose = require('mongoose');
const Document = require('../models/Document');
const gridFsService = require('../services/gridFsService');
const aiServiceClient = require('../services/aiServiceClient');
const { sendSuccess, sendError } = require('../utils/responseUtils');

/**
 * Validates PDF header magic bytes (PDF specification starts with '%PDF-' -> 0x25, 0x50, 0x44, 0x46, 0x2D)
 */
const isValidPDFMagicBytes = (buffer) => {
  if (!buffer || buffer.length < 5) return false;
  return (
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d    // -
  );
};

class DocumentController {
  /**
   * POST /api/documents/upload
   * Uploads PDF binary to GridFS, saves metadata, and executes vector indexing.
   */
  async uploadDocument(req, res, next) {
    try {
      if (!req.file) {
        return sendError(res, 400, 'Please select a PDF document to upload.');
      }

      // 1. File Type and Content Verification
      if (req.file.mimetype !== 'application/pdf') {
        return sendError(res, 400, 'Only PDF documents are supported.');
      }

      if (!isValidPDFMagicBytes(req.file.buffer)) {
        return sendError(res, 400, 'Invalid PDF file: Missing %PDF- signature in file header.');
      }

      const docId = new mongoose.Types.ObjectId();
      const namespace = `user_${req.user._id}`;
      const originalFilename = req.file.originalname.trim();
      const storedFilename = `${docId.toString()}_${originalFilename}`;

      // 2. Persist original binary in MongoDB GridFS
      const gridFsFileId = await gridFsService.uploadPDF(
        req.file.buffer,
        storedFilename,
        {
          userId: req.user._id,
          originalFilename,
          documentId: docId.toString()
        }
      );

      // 3. Create initial Document metadata record in MongoDB
      const doc = await Document.create({
        _id: docId,
        userId: req.user._id,
        originalFilename,
        storedFilename,
        mimeType: req.file.mimetype || 'application/pdf',
        fileSize: req.file.size,
        gridFsFileId,
        uploadDate: new Date(),
        ingestionStatus: 'PROCESSING',
        processingStartedAt: new Date(),
        vectorNamespace: namespace,
        embeddingModel: 'gemini-embedding-001 / 3072-dim',
        totalPages: 0,
        totalChunks: 0,
        vectorIds: []
      });

      // 4. Ingest and index vectors via Python AI Microservice
      try {
        const aiResult = await aiServiceClient.uploadDocument(
          req.file.buffer,
          originalFilename,
          req.file.mimetype,
          docId.toString(),
          namespace,
          req.user._id.toString()
        );

        const data = aiResult.data || {};
        doc.ingestionStatus = 'COMPLETED';
        doc.totalPages = data.page_count || 1;
        doc.totalChunks = data.chunks_count || 0;
        doc.vectorIds = data.vector_ids || [];
        doc.processingCompletedAt = new Date();
        doc.ingestionError = '';
        await doc.save();

        return sendSuccess(res, 201, 'Document uploaded and indexed successfully', doc);
      } catch (ingestErr) {
        console.error('[Ingestion Pipeline Failure]', ingestErr.message);
        doc.ingestionStatus = 'FAILED';
        doc.ingestionError = ingestErr.response?.data?.detail || ingestErr.message;
        await doc.save();

        return sendSuccess(
          res,
          201,
          'Document uploaded to GridFS; background vector indexing failed. You can reprocess it anytime.',
          doc
        );
      }
    } catch (error) {
      console.error('[Document Upload Error]', error.message);
      next(error);
    }
  }

  /**
   * GET /api/documents
   * Returns list of documents belonging to authenticated user.
   */
  async getDocuments(req, res, next) {
    try {
      const documents = await Document.find({ userId: req.user._id }).sort({ uploadDate: -1 });
      return sendSuccess(res, 200, 'Documents retrieved successfully', documents);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/documents/:id
   * Returns document metadata and status for a single user document.
   */
  async getDocumentById(req, res, next) {
    try {
      const document = await Document.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      return sendSuccess(res, 200, 'Document retrieved', document);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/documents/:id/status
   * Returns live ingestion status and metrics.
   */
  async getDocumentStatus(req, res, next) {
    try {
      const document = await Document.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      return sendSuccess(res, 200, 'Document status retrieved', {
        documentId: document._id,
        ingestionStatus: document.ingestionStatus,
        ingestionError: document.ingestionError || null,
        totalPages: document.totalPages,
        totalChunks: document.totalChunks,
        processingStartedAt: document.processingStartedAt,
        processingCompletedAt: document.processingCompletedAt
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/documents/:id/download (and /:id/file)
   * Streams original PDF binary from MongoDB GridFS.
   */
  async downloadDocument(req, res, next) {
    try {
      const document = await Document.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      if (!document.gridFsFileId) {
        return sendError(res, 404, 'PDF file not available in GridFS storage');
      }

      res.setHeader('Content-Type', document.mimeType || 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(document.originalFilename)}"`
      );

      const downloadStream = gridFsService.downloadPDFStream(document.gridFsFileId);
      downloadStream.on('error', (err) => {
        console.error('[GridFS Download Error]', err.message);
        if (!res.headersSent) {
          sendError(res, 500, 'Error streaming PDF from GridFS');
        }
      });

      return downloadStream.pipe(res);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/documents/:id/reprocess
   * Reprocesses existing PDF from GridFS without requiring re-upload.
   */
  async reprocessDocument(req, res, next) {
    try {
      const document = await Document.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      if (!document.gridFsFileId) {
        return sendError(res, 400, 'Document binary is missing from GridFS storage');
      }

      // 1. Retrieve original PDF binary from GridFS
      const pdfBuffer = await gridFsService.downloadPDFBuffer(document.gridFsFileId);

      // 2. Update status to PROCESSING
      document.ingestionStatus = 'PROCESSING';
      document.ingestionError = '';
      document.processingStartedAt = new Date();
      await document.save();

      // 3. Re-execute vector extraction, chunking, and Pinecone upsert
      try {
        const aiResult = await aiServiceClient.uploadDocument(
          pdfBuffer,
          document.originalFilename,
          document.mimeType,
          document._id.toString(),
          document.vectorNamespace,
          req.user._id.toString()
        );

        const data = aiResult.data || {};
        document.ingestionStatus = 'COMPLETED';
        document.totalPages = data.page_count || 1;
        document.totalChunks = data.chunks_count || 0;
        document.vectorIds = data.vector_ids || [];
        document.processingCompletedAt = new Date();
        document.ingestionError = '';
        await document.save();

        return sendSuccess(res, 200, 'Document reprocessed and indexed successfully', document);
      } catch (ingestErr) {
        document.ingestionStatus = 'FAILED';
        document.ingestionError = ingestErr.response?.data?.detail || ingestErr.message;
        await document.save();
        return sendError(res, 500, `Reprocessing failed: ${document.ingestionError}`);
      }
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/documents/:id
   * Removes vectors from Pinecone, original PDF from GridFS, and metadata from MongoDB.
   */
  async deleteDocument(req, res, next) {
    try {
      const document = await Document.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      // 1. Delete Pinecone vectors
      try {
        await aiServiceClient.deleteDocument(document._id.toString(), document.vectorNamespace);
      } catch (aiErr) {
        console.warn(`[Pinecone Clean Warning] ${aiErr.message}`);
      }

      // 2. Delete original PDF from GridFS
      if (document.gridFsFileId) {
        try {
          await gridFsService.deletePDF(document.gridFsFileId);
        } catch (gridFsErr) {
          console.warn(`[GridFS Clean Warning] ${gridFsErr.message}`);
        }
      }

      // 3. Delete MongoDB metadata document
      await Document.deleteOne({ _id: document._id });

      return sendSuccess(res, 200, 'Document deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DocumentController();
