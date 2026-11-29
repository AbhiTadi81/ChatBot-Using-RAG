const express = require('express');
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Document = require('../models/Document');
const gridFsService = require('../services/gridFsService');
const jobQueue = require('../services/jobQueue');
const cacheService = require('../services/cacheService');
const verifyInternalService = require('../middleware/verifyInternalService');

const router = express.Router();
router.use(verifyInternalService);

router.post('/jobs/claim', async (req, res, next) => {
  try {
    const body = req.body || {};
    const workerId = typeof body.workerId === 'string' ? body.workerId.trim() : '';
    if (!workerId || workerId.length > 128) {
      return res.status(400).json({ success: false, message: 'A valid workerId is required.' });
    }

    const job = await jobQueue.claimNext(workerId);
    return res.json({
      success: true,
      job: job
        ? {
            id: job._id.toString(),
            type: job.type,
            documentId: job.documentId?.toString(),
            conversationId: job.conversationId.toString(),
            userId: job.userId?.toString(),
            filename: job.filename,
            attempts: job.attempts
          }
        : null
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/jobs/:jobId/heartbeat', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(req.params.jobId) || typeof body.workerId !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid job heartbeat.' });
    }
    const renewed = await jobQueue.heartbeat(req.params.jobId, body.workerId);
    if (!renewed) {
      return res.status(409).json({ success: false, message: 'Job lease is no longer owned by this worker.' });
    }
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.patch('/jobs/:jobId/complete', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(req.params.jobId) || typeof body.workerId !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid job completion request.' });
    }
    const completed = await jobQueue.complete(req.params.jobId, body.workerId);
    if (!completed) {
      return res.status(409).json({ success: false, message: 'Job lease is no longer owned by this worker.' });
    }
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.patch('/jobs/:jobId/fail', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(req.params.jobId) || typeof body.workerId !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid job failure request.' });
    }
    const result = await jobQueue.fail(
      req.params.jobId,
      body.workerId,
      body.error,
      Boolean(body.terminal)
    );
    if (!result) {
      return res.status(409).json({ success: false, message: 'Job lease is no longer owned by this worker.' });
    }
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

router.get('/documents/:documentId/file', async (req, res, next) => {
  try {
    const { conversationId } = req.query;
    if (
      !mongoose.isValidObjectId(req.params.documentId) ||
      !mongoose.isValidObjectId(conversationId) ||
      !mongoose.isValidObjectId(req.query.userId)
    ) {
      return res.status(400).json({ success: false, message: 'Invalid document or conversation ID.' });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      userId: req.query.userId,
      $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
    }).select('_id');
    if (!conversation) {
      return res.status(409).json({ success: false, message: 'Conversation is not active.' });
    }

    const document = await Document.findOne({
      _id: req.params.documentId,
      conversationId,
      userId: req.query.userId
    });
    if (!document?.gridFsFileId) {
      return res.status(404).json({ success: false, message: 'Document file not found.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    const stream = gridFsService.downloadPDFStream(document.gridFsFileId);
    stream.on('error', next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
});

router.get('/documents/migration-candidates', async (req, res, next) => {
  try {
    const { conversationId, documentId, force, targetVersion, targetIndex } = req.query;
    const activeConvs = await Conversation.find({
      ...(conversationId && mongoose.isValidObjectId(conversationId) ? { _id: conversationId } : {}),
      $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
    }).select('_id');
    const activeConvIds = activeConvs.map((c) => c._id);

    if (activeConvIds.length === 0) {
      return res.json({ success: true, documents: [] });
    }

    const query = {
      conversationId: { $in: activeConvIds },
      ...(documentId && mongoose.isValidObjectId(documentId) ? { _id: documentId } : {})
    };

    if (String(force).toLowerCase() !== 'true') {
      const targetVerNum = Number(targetVersion) || 2;
      const orClauses = [{ ingestionVersion: { $lt: targetVerNum } }, { ingestionVersion: { $exists: false } }];
      if (typeof targetIndex === 'string' && targetIndex.trim()) {
        orClauses.push({ vectorIndexName: { $ne: targetIndex.trim() } });
      }
      query.$or = orClauses;
    }

    const docs = await Document.find(query)
      .select('_id userId conversationId originalFilename vectorIndexName sparseIndexName ingestionVersion ingestionStatus')
      .sort({ createdAt: 1 })
      .lean();

    return res.json({
      success: true,
      documents: docs.map((d) => ({
        documentId: d._id.toString(),
        conversationId: d.conversationId.toString(),
        userId: d.userId.toString(),
        filename: d.originalFilename,
        vectorIndexName: d.vectorIndexName || '',
        sparseIndexName: d.sparseIndexName || '',
        ingestionVersion: d.ingestionVersion || 1,
        ingestionStatus: d.ingestionStatus
      }))
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/documents/:documentId/ingestion', async (req, res, next) => {
  try {
    const {
      conversationId,
      status,
      error,
      pageCount,
      chunkCount,
      denseEmbeddingModel,
      sparseEmbeddingModel,
      denseDimension,
      vectorIndexName,
      sparseIndexName,
      ingestionVersion
    } = req.body;
    const allowedStatuses = [
      'UPLOADED',
      'PROCESSING',
      'EXTRACTING',
      'CHUNKING',
      'EMBEDDING',
      'INDEXING',
      'COMPLETED',
      'FAILED'
    ];
    if (
      !mongoose.isValidObjectId(req.params.documentId) ||
      !mongoose.isValidObjectId(conversationId) ||
      !allowedStatuses.includes(status)
    ) {
      return res.status(400).json({ success: false, message: 'Invalid ingestion status update.' });
    }

    const update = {
      ingestionStatus: status,
      ingestionError: status === 'FAILED' ? String(error || 'Ingestion failed').slice(0, 1000) : ''
    };
    if (['PROCESSING', 'EXTRACTING'].includes(status)) {
      update.processingStartedAt = new Date();
    }
    if (status === 'COMPLETED') {
      update.processingCompletedAt = new Date();
      update.totalPages = Math.max(0, Number(pageCount) || 0);
      update.totalChunks = Math.max(0, Number(chunkCount) || 0);
      if (typeof denseEmbeddingModel === 'string' && denseEmbeddingModel.trim()) {
        update.denseEmbeddingModel = denseEmbeddingModel.trim();
        const dim = Number(denseDimension) || 1024;
        update.denseDimension = dim;
        update.embeddingModel = `${denseEmbeddingModel.trim()} / ${dim}-dim`;
      }
      if (typeof sparseEmbeddingModel === 'string' && sparseEmbeddingModel.trim()) {
        update.sparseEmbeddingModel = sparseEmbeddingModel.trim();
      }
      if (typeof vectorIndexName === 'string' && vectorIndexName.trim()) {
        update.vectorIndexName = vectorIndexName.trim();
      }
      if (typeof sparseIndexName === 'string' && sparseIndexName.trim()) {
        update.sparseIndexName = sparseIndexName.trim();
      }
      if (ingestionVersion !== undefined && ingestionVersion !== null) {
        update.ingestionVersion = Number(ingestionVersion) || 2;
      }
    }

    if (status !== 'FAILED') {
      const activeConversation = await Conversation.exists({
        _id: conversationId,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!activeConversation) {
        return res.status(409).json({ success: false, message: 'Conversation is not active.' });
      }
    }

    const document = await Document.findOneAndUpdate(
      { _id: req.params.documentId, conversationId },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found.' });
    }
    await cacheService.invalidateUser(document.userId);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.patch('/conversations/:conversationId/cleanup', async (req, res, next) => {
  try {
    const { status, error } = req.body;
    if (!mongoose.isValidObjectId(req.params.conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }
    if (!['CLOSED', 'CLEANUP_PENDING'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid cleanup status.' });
    }

    const update = status === 'CLOSED'
      ? { status, endedAt: new Date(), cleanupError: '' }
      : { status, cleanupError: String(error || 'Cleanup failed').slice(0, 1000) };
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.conversationId, status: { $in: ['CLOSING', 'CLEANUP_PENDING'] } },
      { $set: update, $inc: { cleanupAttempts: 1 } },
      { new: true, runValidators: true }
    );
    if (!conversation) {
      return res.status(409).json({ success: false, message: 'Conversation is not awaiting cleanup.' });
    }

    // When Pinecone vectors have been purged, zero out chunk counts on all
    // documents belonging to this conversation so the UI reflects reality.
    if (status === 'CLOSED') {
      await Document.updateMany(
        { conversationId: conversation._id },
        { $set: { totalChunks: 0, ingestionStatus: 'DEINDEXED' } }
      );
    }

    await cacheService.invalidateUser(conversation.userId);
    return res.json({ success: true, status: conversation.status });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
