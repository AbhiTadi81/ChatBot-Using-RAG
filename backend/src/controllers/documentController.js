const mongoose = require('mongoose');
const Document = require('../models/Document');
const Conversation = require('../models/Conversation');
const gridFsService = require('../services/gridFsService');
const jobQueue = require('../services/jobQueue');
const cacheService = require('../services/cacheService');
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
      const { conversationId } = req.body;
      if (!mongoose.isValidObjectId(conversationId)) {
        return sendError(res, 400, 'A valid conversationId is required.');
      }
      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId: req.user._id,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!conversation) {
        return sendError(res, 404, 'Active conversation not found.');
      }

      // 1. File Type and Content Verification
      if (req.file.mimetype !== 'application/pdf') {
        return sendError(res, 400, 'Only PDF documents are supported.');
      }

      if (!isValidPDFMagicBytes(req.file.buffer)) {
        return sendError(res, 400, 'Invalid PDF file: Missing %PDF- signature in file header.');
      }

      const docId = new mongoose.Types.ObjectId();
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
        conversationId: conversation._id,
        originalFilename,
        storedFilename,
        mimeType: req.file.mimetype || 'application/pdf',
        fileSize: req.file.size,
        gridFsFileId,
        uploadDate: new Date(),
        ingestionStatus: 'PROCESSING',
        vectorNamespace: `conversation_${conversation._id.toString().toLowerCase()}`,
        embeddingModel: 'gemini-embedding-001 / 3072-dim',
        totalPages: 0,
        totalChunks: 0,
        vectorIds: []
      });

      conversation.documentIds.addToSet(doc._id);
      conversation.lastMessageAt = new Date();
      await conversation.save();

      try {
        await jobQueue.enqueueIngestion({
          documentId: doc._id.toString(),
          conversationId: conversation._id.toString(),
          userId: req.user._id.toString(),
          filename: originalFilename
        });
        await cacheService.invalidateUser(req.user._id);
      } catch (queueError) {
        doc.ingestionStatus = 'FAILED';
        doc.ingestionError = 'Ingestion could not be queued in MongoDB. Please retry.';
        await doc.save();
        await cacheService.invalidateUser(req.user._id);
        throw queueError;
      }
      return sendSuccess(res, 202, 'Document uploaded; ingestion is queued.', doc);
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
      const filter = { userId: req.user._id };
      if (req.query.conversationId) {
        if (!mongoose.isValidObjectId(req.query.conversationId)) {
          return sendError(res, 400, 'Invalid conversationId.');
        }
        filter.conversationId = req.query.conversationId;
      }
      const cacheKey = cacheService.userKey(
        req.user._id,
        req.query.conversationId ? `documents:${req.query.conversationId}` : 'documents:all'
      );
      const cachedDocuments = await cacheService.get(cacheKey);
      if (cachedDocuments !== null) {
        return sendSuccess(res, 200, 'Documents retrieved successfully', cachedDocuments);
      }

      const documents = await Document.find(filter).sort({ uploadDate: -1 });
      await cacheService.set(cacheKey, documents, 10);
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

      const conversation = await Conversation.findOne({
        _id: document.conversationId,
        userId: req.user._id,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!conversation) {
        return sendError(res, 409, 'Documents can only be reprocessed in an active conversation.');
      }

      document.ingestionStatus = 'PROCESSING';
      document.ingestionError = '';
      document.processingStartedAt = new Date();
      await document.save();
      await cacheService.invalidateUser(req.user._id);

      try {
        await jobQueue.enqueueIngestion({
          documentId: document._id.toString(),
          conversationId: document.conversationId.toString(),
          userId: req.user._id.toString(),
          filename: document.originalFilename
        });
        await cacheService.invalidateUser(req.user._id);
      } catch (queueError) {
        document.ingestionStatus = 'FAILED';
        document.ingestionError = 'Reprocessing could not be queued in MongoDB. Please retry.';
        await document.save();
        await cacheService.invalidateUser(req.user._id);
        throw queueError;
      }
      return sendSuccess(res, 202, 'Document reprocessing is queued', document);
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
      if (document.ingestionStatus === 'PROCESSING') {
        return sendError(res, 409, 'Wait for document processing to finish before deleting it.');
      }

      await aiServiceClient.deleteDocument(
        document._id.toString(),
        document.conversationId.toString()
      );

      if (document.gridFsFileId) {
        await gridFsService.deletePDF(document.gridFsFileId);
      }

      await Document.deleteOne({ _id: document._id });
      await Conversation.updateOne(
        { _id: document.conversationId, userId: req.user._id },
        { $pull: { documentIds: document._id } }
      );
      await cacheService.invalidateUser(req.user._id);

      return sendSuccess(res, 200, 'Document deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DocumentController();
