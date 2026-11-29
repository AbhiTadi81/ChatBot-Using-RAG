const crypto = require('crypto');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const Conversation = require('../models/Conversation');
const gridFsService = require('../services/gridFsService');
const jobQueue = require('../services/jobQueue');
const cacheService = require('../services/cacheService');
const aiServiceClient = require('../services/aiServiceClient');
const { sendSuccess, sendError } = require('../utils/responseUtils');
const {
  isDefaultConversationTitle,
  buildConversationTitle
} = require('../utils/conversationTitle');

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
   * Stage 1 only: validates PDF, stores binary in GridFS, saves Document metadata,
   * enqueues background RAG ingestion job, and responds immediately.
   */
  async uploadDocument(req, res, next) {
    const requestId = req.headers['x-request-id'] || crypto.randomUUID();
    const startedAt = Date.now();
    let gridFsFileId = null;
    let docCreated = false;
    let docId = null;

    try {
      console.log(`[UPLOAD] Request received (requestId=${requestId})`);

      if (mongoose.connection.readyState !== 1) {
        return sendError(res, 503, 'Database unavailable; please try again shortly.');
      }

      if (!req.user?._id) {
        return sendError(res, 401, 'Authentication required.');
      }
      console.log(`[UPLOAD] Authentication verified (requestId=${requestId}, userId=${req.user._id})`);

      if (!req.file) {
        return sendError(res, 400, 'Please select a PDF document to upload.');
      }
      if (!req.file.buffer || req.file.size === 0 || req.file.buffer.length === 0) {
        return sendError(res, 400, 'Uploaded PDF file is empty.');
      }

      const { conversationId } = req.body;
      if (!mongoose.isValidObjectId(conversationId)) {
        return sendError(res, 400, 'A valid conversationId is required.');
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId: req.user._id
      });
      if (!conversation) {
        return sendError(res, 404, 'Conversation not found.');
      }
      if (conversation.status && conversation.status !== 'ACTIVE') {
        return sendError(res, 409, 'Cannot upload files to an ended conversation. Start a new chat to continue.');
      }

      // 1. File Type and Magic Byte Content Verification
      const originalFilename = (req.file.originalname || '').trim();
      const allowedMimes = ['application/pdf', 'application/x-pdf', 'application/octet-stream'];
      if (!originalFilename.toLowerCase().endsWith('.pdf') || !allowedMimes.includes(req.file.mimetype)) {
        return sendError(res, 400, 'Only PDF documents are supported.');
      }
      if (!isValidPDFMagicBytes(req.file.buffer)) {
        return sendError(res, 400, 'Invalid PDF file: Missing %PDF- signature in file header.');
      }
      console.log(
        `[UPLOAD] PDF validation completed (requestId=${requestId}, file='${originalFilename}', size=${req.file.size})`
      );

      docId = new mongoose.Types.ObjectId();
      const storedFilename = `${docId.toString()}_${originalFilename}`;

      // 2. Persist original binary in MongoDB GridFS
      console.log(`[UPLOAD] GridFS upload started (requestId=${requestId}, documentId=${docId})`);
      gridFsFileId = await gridFsService.uploadPDF(
        req.file.buffer,
        storedFilename,
        {
          userId: req.user._id,
          originalFilename,
          documentId: docId.toString()
        }
      );
      console.log(
        `[UPLOAD] GridFS upload completed (requestId=${requestId}, documentId=${docId}, gridFsFileId=${gridFsFileId})`
      );

      // 3. Create initial Document metadata record in MongoDB
      const doc = await Document.create({
        _id: docId,
        userId: req.user._id,
        conversationId: conversation._id,
        originalFilename,
        storedFilename,
        mimeType: 'application/pdf',
        fileSize: req.file.size,
        gridFsFileId,
        uploadDate: new Date(),
        ingestionStatus: 'UPLOADED',
        vectorNamespace: `conversation_${conversation._id.toString().toLowerCase()}`,
        embeddingModel: 'BAAI/bge-m3 / 1024-dim',
        denseEmbeddingModel: 'BAAI/bge-m3',
        sparseEmbeddingModel: 'prithivida/Splade_PP_en_v1',
        denseDimension: 1024,
        vectorIndexName: process.env.PINECONE_INDEX_NAME || 'knowora-hybrid-dense',
        sparseIndexName: process.env.PINECONE_SPARSE_INDEX_NAME || 'knowora-hybrid-sparse',
        ingestionVersion: 2,
        totalPages: 0,
        totalChunks: 0,
        vectorIds: []
      });
      docCreated = true;
      console.log(`[UPLOAD] Document record created (requestId=${requestId}, documentId=${docId})`);

      conversation.documentIds.addToSet(doc._id);
      if (isDefaultConversationTitle(conversation.title)) {
        const nextTitle = buildConversationTitle(originalFilename, { stripPdfExt: true });
        if (!isDefaultConversationTitle(nextTitle)) {
          conversation.title = nextTitle;
        }
      }
      conversation.lastMessageAt = new Date();
      await conversation.save();

      // 4. Create ingestion background job (preserving uploaded file on failure for safe retry)
      let job;
      try {
        job = await jobQueue.enqueueIngestion({
          documentId: doc._id.toString(),
          conversationId: conversation._id.toString(),
          userId: req.user._id.toString(),
          filename: originalFilename
        });
        await cacheService.invalidateUser(req.user._id);
        console.log(
          `[UPLOAD] Background job created (requestId=${requestId}, documentId=${docId}, jobId=${job._id})`
        );
      } catch (queueError) {
        doc.ingestionStatus = 'FAILED';
        doc.ingestionError = 'Ingestion could not be queued in MongoDB. Use Retry to process this uploaded PDF.';
        await doc.save();
        await cacheService.invalidateUser(req.user._id);
        console.error(
          `[UPLOAD] service=backend-gateway operation=enqueueIngestion documentId=${docId} requestId=${requestId} durationMs=${Date.now() - startedAt} error=${queueError.message}`
        );
        return res.status(503).json({
          success: false,
          message: 'PDF stored cleanly, but background indexing queue is temporarily unavailable. Please retry processing.',
          data: doc,
          document: {
            id: doc._id.toString(),
            filename: originalFilename,
            status: 'FAILED'
          }
        });
      }

      console.log(
        `[UPLOAD] Response sent successfully (requestId=${requestId}, documentId=${docId}, jobId=${job._id}, durationMs=${Date.now() - startedAt})`
      );

      return res.status(202).json({
        success: true,
        message: 'PDF uploaded successfully',
        data: doc,
        document: {
          id: doc._id.toString(),
          filename: originalFilename,
          status: doc.ingestionStatus
        },
        conversationTitle: conversation.title,
        jobId: job._id.toString()
      });
    } catch (error) {
      if (gridFsFileId && !docCreated) {
        try {
          await gridFsService.deletePDF(gridFsFileId);
        } catch (cleanupErr) {
          console.error(`[UPLOAD] GridFS rollback error (requestId=${requestId}):`, cleanupErr.message);
        }
      }
      console.error(
        `[UPLOAD] service=backend-gateway operation=uploadDocument documentId=${docId || 'none'} requestId=${requestId} durationMs=${Date.now() - startedAt} error=${error.message}`
      );
      next(error);
    }
  }

  /**
   * GET /api/documents
   * Returns list of documents belonging to authenticated user.
   */
  async getDocuments(req, res, next) {
    try {
      const filter = {
        userId: req.user._id,
        ingestionStatus: { $ne: 'DEINDEXED' }
      };
      if (req.query.conversationId) {
        if (!mongoose.isValidObjectId(req.query.conversationId)) {
          return sendError(res, 400, 'Invalid conversationId.');
        }
        const activeConv = await Conversation.exists({
          _id: req.query.conversationId,
          userId: req.user._id,
          $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
        });
        if (!activeConv) {
          return sendSuccess(res, 200, 'Documents retrieved successfully', []);
        }
        filter.conversationId = req.query.conversationId;
      } else {
        const activeConvs = await Conversation.find({
          userId: req.user._id,
          $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
        }).select('_id');
        filter.conversationId = { $in: activeConvs.map((c) => c._id) };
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
        filename: document.originalFilename,
        status: document.ingestionStatus,
        ingestionStatus: document.ingestionStatus,
        ingestionError: document.ingestionError || null,
        totalPages: document.totalPages,
        totalChunks: document.totalChunks,
        denseEmbeddingModel: document.denseEmbeddingModel || 'BAAI/bge-m3',
        sparseEmbeddingModel: document.sparseEmbeddingModel || 'prithivida/Splade_PP_en_v1',
        denseDimension: document.denseDimension || 1024,
        vectorIndexName: document.vectorIndexName || '',
        sparseIndexName: document.sparseIndexName || '',
        ingestionVersion: document.ingestionVersion || 2,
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
      if (['UPLOADED', 'PROCESSING', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'INDEXING'].includes(document.ingestionStatus)) {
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
