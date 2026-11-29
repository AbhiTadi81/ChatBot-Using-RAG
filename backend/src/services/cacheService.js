const { InMemoryRedis, DEFAULT_LIMITS } = require('./inMemoryRedis');

const CACHE_PREFIX = 'knowora:cache:v1:user:';
const DEFAULT_TTL_SECONDS = 30;
const client = new InMemoryRedis(DEFAULT_LIMITS);
let lastWarningAt = 0;

const warnUnavailable = (error) => {
  if (Date.now() - lastWarningAt < 30000) return;
  lastWarningAt = Date.now();
  console.warn('[In-memory Cache] Cache operation failed; continuing without cached data:', error.message);
};

const connect = async () => true;

const get = async (key) => {
  try {
    const value = await client.get(key);
    return value === null ? null : JSON.parse(value);
  } catch (error) {
    warnUnavailable(error);
    await client.del(key);
    return null;
  }
};

const set = async (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) return false;
    await client.set(key, serialized, { EX: ttlSeconds });
    return true;
  } catch (error) {
    warnUnavailable(error);
    return false;
  }
};

const userKey = (userId, suffix) => `${CACHE_PREFIX}${userId}:${suffix}`;

const invalidateUser = async (userId) => {
  if (!userId) return;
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
  isReady: () => true,
  getStats: () => client.getStats(),
  close: async () => {}
};
