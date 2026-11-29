const Conversation = require('../models/Conversation');
const jobQueue = require('./jobQueue');
const cacheService = require('./cacheService');
const env = require('../config/environment');

const RETRY_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 100;
let interval;
let running = false;

const enqueueCleanup = async (conversation) => {
  const claimed = await Conversation.findOneAndUpdate(
    {
      _id: conversation._id,
      status: conversation.status,
      ...(conversation.status === 'ACTIVE'
        ? { lastMessageAt: { $lte: conversation.lastMessageAt } }
        : {})
    },
    {
      $set: {
        status: 'CLOSING',
        cleanupRequestedAt: conversation.cleanupRequestedAt || new Date(),
        cleanupError: ''
      }
    },
    { new: true }
  );
  if (!claimed) return;

  try {
    await jobQueue.enqueueCleanup({
      conversationId: claimed._id.toString()
    });
    await cacheService.invalidateUser(claimed.userId);
  } catch (error) {
    await Conversation.updateOne(
      { _id: claimed._id, status: 'CLOSING' },
      {
        $set: {
          status: 'CLEANUP_PENDING',
          cleanupError: 'Cleanup could not be queued; the scheduler will retry.'
        }
      }
    );
    await cacheService.invalidateUser(claimed.userId);
    console.error(`[Conversation Cleanup] Could not queue ${claimed._id}:`, error.message);
  }
};

const scheduleCleanups = async () => {
  if (running) return;
  running = true;
  try {
    const now = Date.now();
    const expiry = new Date(now - env.CONVERSATION_INACTIVITY_HOURS * 60 * 60 * 1000);
    const retryCutoff = new Date(now - RETRY_INTERVAL_MS);
    const conversations = await Conversation.find({
      $or: [
        {
          $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }],
          lastMessageAt: { $lte: expiry }
        },
        { status: 'CLEANUP_PENDING', updatedAt: { $lte: retryCutoff } }
      ]
    })
      .sort({ lastMessageAt: 1 })
      .limit(BATCH_SIZE)
      .select('_id userId status lastMessageAt cleanupRequestedAt');

    await Promise.all(conversations.map(enqueueCleanup));
  } catch (error) {
    console.error('[Conversation Cleanup] Scheduler run failed:', error.message);
  } finally {
    running = false;
  }
};

const start = () => {
  if (interval) return;
  interval = setInterval(scheduleCleanups, RETRY_INTERVAL_MS);
  interval.unref();
  scheduleCleanups();
};

const stop = () => {
  if (interval) clearInterval(interval);
  interval = undefined;
};

module.exports = { start, stop, scheduleCleanups };
