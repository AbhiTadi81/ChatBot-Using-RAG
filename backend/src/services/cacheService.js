const { createClient } = require('redis');
const env = require('../config/environment');

const CACHE_PREFIX = 'knowora:cache:v1:user:';
const DEFAULT_TTL_SECONDS = 30;
let client;
let connecting;
let lastWarningAt = 0;

const warnUnavailable = (error) => {
  if (Date.now() - lastWarningAt < 30000) return;
  lastWarningAt = Date.now();
  console.warn('[Redis Cache] Cache unavailable; serving data from MongoDB:', error.message);
};

const connect = () => {
  if (!env.REDIS_URL) return Promise.resolve(false);
  if (!client) {
    try {
      client = createClient({
        url: env.REDIS_URL,
        disableOfflineQueue: true,
        socket: {
          connectTimeout: 3000,
          reconnectStrategy: (retries) => Math.min(250 * (2 ** Math.min(retries, 7)), 30000)
        }
      });
    } catch (error) {
      warnUnavailable(error);
      return Promise.resolve(false);
    }
    client.on('error', warnUnavailable);
  }
  if (client.isReady) return Promise.resolve(true);
  if (!connecting && !client.isOpen) {
    connecting = client.connect()
      .then(() => true)
      .catch((error) => {
        warnUnavailable(error);
        return false;
      })
      .finally(() => {
        connecting = null;
      });
  }
  return connecting || Promise.resolve(false);
};

const get = async (key) => {
  if (!client?.isReady) return null;
  try {
    const value = await client.get(key);
    return value === null ? null : JSON.parse(value);
  } catch (error) {
    warnUnavailable(error);
    return null;
  }
};

const set = async (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  if (!client?.isReady) return false;
  try {
    await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
    return true;
  } catch (error) {
    warnUnavailable(error);
    return false;
  }
};

const userKey = (userId, suffix) => `${CACHE_PREFIX}${userId}:${suffix}`;

const invalidateUser = async (userId) => {
  if (!client?.isReady || !userId) return;
  try {
    const keys = [];
    for await (const key of client.scanIterator({
      MATCH: `${CACHE_PREFIX}${userId}:*`,
      COUNT: 100
    })) {
      keys.push(key);
      if (keys.length >= 100) {
        await client.del(keys.splice(0, keys.length));
      }
    }
    if (keys.length) await client.del(keys);
  } catch (error) {
    warnUnavailable(error);
  }
};

module.exports = {
  connect,
  get,
  set,
  userKey,
  invalidateUser,
  isReady: () => Boolean(client?.isReady),
  close: async () => {
    if (client?.isOpen) await client.quit();
  }
};
