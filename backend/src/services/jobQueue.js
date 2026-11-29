const BackgroundJob = require('../models/BackgroundJob');
const Document = require('../models/Document');
const Conversation = require('../models/Conversation');
const cacheService = require('./cacheService');

const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const enqueue = async (type, payload) => {
  const dedupeKey = type === 'ingest_document'
    ? `ingest:${payload.documentId}`
    : `cleanup:${payload.conversationId}`;
  const existing = await BackgroundJob.findOne({ dedupeKey });

  if (existing && ['PENDING', 'PROCESSING'].includes(existing.status)) {
    return existing;
  }

  const jobData = {
    dedupeKey,
    type,
    documentId: payload.documentId,
    conversationId: payload.conversationId,
    userId: payload.userId,
    filename: payload.filename || '',
    status: 'PENDING',
    attempts: 0,
    availableAt: new Date(),
    lockedBy: '',
    lockExpiresAt: null,
    lastError: ''
  };

  if (existing) {
    Object.assign(existing, jobData);
    return existing.save();
  }

  try {
    return await BackgroundJob.create(jobData);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const concurrentJob = await BackgroundJob.findOne({ dedupeKey });
    if (concurrentJob && ['PENDING', 'PROCESSING'].includes(concurrentJob.status)) {
      return concurrentJob;
    }
    throw error;
  }
};

const finalizeFailedJob = async (job, error) => {
  if (job.type === 'ingest_document') {
    const document = await Document.findOneAndUpdate(
      { _id: job.documentId, conversationId: job.conversationId },
      { $set: { ingestionStatus: 'FAILED', ingestionError: error } },
      { new: true }
    ).select('userId');
    if (document) await cacheService.invalidateUser(document.userId);
  } else {
    const conversation = await Conversation.findByIdAndUpdate(
      job.conversationId,
      {
        $set: { status: 'CLEANUP_PENDING', cleanupError: error },
        $inc: { cleanupAttempts: 1 }
      },
      { new: true }
    ).select('userId');
    if (conversation) await cacheService.invalidateUser(conversation.userId);
  }
};

const claimNext = async (workerId) => {
  const now = new Date();
  const expiredJob = await BackgroundJob.findOneAndUpdate(
    {
      status: 'PROCESSING',
      lockExpiresAt: { $lte: now },
      attempts: { $gte: MAX_ATTEMPTS }
    },
    {
      $set: {
        status: 'FAILED',
        lockedBy: '',
        lockExpiresAt: null,
        lastError: 'Worker lease expired after the maximum number of attempts.'
      }
    },
    { new: true }
  );
  if (expiredJob) await finalizeFailedJob(expiredJob, expiredJob.lastError);

  const job = await BackgroundJob.findOneAndUpdate(
    {
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        { status: 'PENDING', availableAt: { $lte: now } },
        { status: 'PROCESSING', lockExpiresAt: { $lte: now } }
      ]
    },
    {
      $set: {
        status: 'PROCESSING',
        lockedBy: workerId,
        lockExpiresAt: new Date(now.getTime() + LOCK_DURATION_MS)
      },
      $inc: { attempts: 1 }
    },
    { new: true, sort: { availableAt: 1, createdAt: 1 } }
  );

  return job;
};

const heartbeat = async (jobId, workerId) => {
  const job = await BackgroundJob.findOneAndUpdate(
    { _id: jobId, status: 'PROCESSING', lockedBy: workerId },
    { $set: { lockExpiresAt: new Date(Date.now() + LOCK_DURATION_MS) } },
    { new: true }
  ).select('_id');
  return Boolean(job);
};

const complete = async (jobId, workerId) => {
  const job = await BackgroundJob.findOneAndUpdate(
    { _id: jobId, status: 'PROCESSING', lockedBy: workerId },
    {
      $set: {
        status: 'COMPLETED',
        lockedBy: '',
        lockExpiresAt: null,
        lastError: ''
      }
    },
    { new: true }
  ).select('_id');
  return Boolean(job);
};

const fail = async (jobId, workerId, message, terminal = false) => {
  const job = await BackgroundJob.findOne({
    _id: jobId,
    status: 'PROCESSING',
    lockedBy: workerId
  });
  if (!job) return null;

  const error = String(message || 'Background job failed').slice(0, 1000);
  if (!terminal && job.attempts < MAX_ATTEMPTS) {
    job.status = 'PENDING';
    job.availableAt = new Date(Date.now() + Math.min(60, 2 ** job.attempts) * 1000);
    job.lastError = error;
    job.lockedBy = '';
    job.lockExpiresAt = null;
    await job.save();
    return { status: job.status, attempts: job.attempts };
  }

  job.status = 'FAILED';
  job.lastError = error;
  job.lockedBy = '';
  job.lockExpiresAt = null;
  await job.save();
  await finalizeFailedJob(job, error);
  return { status: job.status, attempts: job.attempts };
};

module.exports = {
  enqueueIngestion: (payload) => enqueue('ingest_document', payload),
  enqueueCleanup: (payload) => enqueue('cleanup_conversation', payload),
  claimNext,
  heartbeat,
  complete,
  fail
};
