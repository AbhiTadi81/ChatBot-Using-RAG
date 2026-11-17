const Document = require('../models/Document');
const aiServiceClient = require('../services/aiServiceClient');
const { sendSuccess, sendError } = require('../utils/responseUtils');

class DocumentController {
  async uploadDocument(req, res, next) {
    try {
      if (!req.file) {
        return sendError(res, 400, 'Please select a PDF document to upload.');
      }

      if (req.file.mimetype !== 'application/pdf') {
        return sendError(res, 400, 'Only PDF documents are supported.');
      }

      const mongoose = require('mongoose');
      const docId = new mongoose.Types.ObjectId();
      const namespace = `user_${req.user._id}`;

      // 1. Send file buffer to FastAPI microservice for ingestion & indexing
      const aiResult = await aiServiceClient.uploadDocument(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        docId.toString(),
        namespace
      );

      const parsedData = aiResult.data || {};

      // 2. Persist Document in MongoDB
      const doc = await Document.create({
        _id: docId,
        userId: req.user._id,
        filename: parsedData.filename || req.file.originalname,
        originalName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        pageCount: parsedData.page_count || 1,
        chunksCount: parsedData.chunks_count || 0,
        processingStatus: 'ready',
        vectorNamespace: namespace
      });

      return sendSuccess(res, 201, 'Document uploaded and indexed successfully', doc);
    } catch (error) {
      console.error('[Document Upload Error]', error.message);
      next(error);
    }
  }

  async getDocuments(req, res, next) {
    try {
      const documents = await Document.find({ userId: req.user._id }).sort({ createdAt: -1 });
      return sendSuccess(res, 200, 'Documents retrieved', documents);
    } catch (error) {
      next(error);
    }
  }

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

  async deleteDocument(req, res, next) {
    try {
      const document = await Document.findOneAndDelete({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!document) {
        return sendError(res, 404, 'Document not found');
      }

      // Clean up vector store chunks via AI service
      try {
        await aiServiceClient.deleteDocument(document._id.toString(), document.vectorNamespace);
      } catch (aiErr) {
        console.warn(`[AI Service Document Delete Warning] ${aiErr.message}`);
      }

      return sendSuccess(res, 200, 'Document deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DocumentController();

