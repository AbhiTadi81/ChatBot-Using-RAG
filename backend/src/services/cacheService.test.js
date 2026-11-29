const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';

const cacheService = require('./cacheService');

test('uses in-memory cache without an external Redis connection', async () => {
  assert.equal(await cacheService.connect(), true);
  assert.equal(cacheService.isReady(), true);

  const key = cacheService.userKey(`cache-test-${Date.now()}`, 'documents');
  assert.equal(await cacheService.get(key), null);
  assert.equal(await cacheService.set(key, { count: 3 }, 5), true);
  assert.deepEqual(await cacheService.get(key), { count: 3 });
  assert.ok(cacheService.getStats().hits > 0);
});

test('invalidates only the selected user cache namespace', async () => {
  const suffix = `cache-test-${Date.now()}`;
  const firstUserKey = cacheService.userKey('user-one', suffix);
  const secondUserKey = cacheService.userKey('user-two', suffix);
  await cacheService.set(firstUserKey, { owner: 'one' });
  await cacheService.set(secondUserKey, { owner: 'two' });

  await cacheService.invalidateUser('user-one');

  assert.equal(await cacheService.get(firstUserKey), null);
  assert.deepEqual(await cacheService.get(secondUserKey), { owner: 'two' });
});
