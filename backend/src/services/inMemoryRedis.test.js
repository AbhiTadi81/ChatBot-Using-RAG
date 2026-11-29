const assert = require('node:assert/strict');
const { test } = require('node:test');
const { InMemoryRedis } = require('./inMemoryRedis');

test('supports the Redis commands used by the cache service and common scalar operations', async () => {
  const redis = new InMemoryRedis();

  assert.equal(await redis.set('key', 'value'), 'OK');
  assert.equal(await redis.get('key'), 'value');
  assert.equal(await redis.exists('key', 'missing'), 1);
  assert.equal(await redis.ttl('key'), -1);
  assert.equal(await redis.expire('key', 10), 1);
  assert.ok((await redis.ttl('key')) > 0);
  assert.equal(await redis.del('key'), 1);
  assert.equal(await redis.get('key'), null);

  assert.equal(await redis.mSet({ first: 'one', second: 'two' }), 'OK');
  assert.deepEqual(await redis.mGet(['first', 'missing', 'second']), ['one', null, 'two']);
  assert.equal(await redis.incr('counter'), 1);
  assert.equal(await redis.incr('counter'), 2);
  assert.equal(await redis.hSet('hash', { name: 'Knowora', status: 'ready' }), 2);
  assert.equal(await redis.hGet('hash', 'name'), 'Knowora');
  assert.equal(await redis.hGet('hash', 'missing'), null);
  assert.equal(await redis.set('short-expiry', 'value'), 'OK');
  assert.equal(await redis.expire('short-expiry', 0), 1);
  assert.equal(await redis.exists('short-expiry'), 0);
});

test('expires keys and reports missing, persistent, and expiring TTLs', async () => {
  let now = 1000;
  const redis = new InMemoryRedis({ clock: () => now });
  await redis.set('expiring', 'value', { PX: 2000 });
  assert.ok((await redis.ttl('expiring')) >= 0);
  now += 2001;

  assert.equal(await redis.get('expiring'), null);
  assert.equal(await redis.ttl('expiring'), -2);
  assert.equal(await redis.ttl('missing'), -2);
});

test('evicts least recently used entries and enforces byte and entry limits', async () => {
  const redis = new InMemoryRedis({ maxEntries: 2, maxBytes: 300, maxEntryBytes: 100 });
  await redis.set('first', 'a');
  await redis.set('second', 'b');
  await redis.get('first');
  await redis.set('third', 'c');

  assert.equal(await redis.get('second'), null);
  assert.equal(await redis.get('first'), 'a');
  assert.equal(await redis.get('third'), 'c');
  await assert.rejects(redis.set('oversized', 'x'.repeat(100)), /per-entry limit/);

  const stats = redis.getStats();
  assert.equal(stats.entries, 2);
  assert.ok(stats.bytes <= stats.maxBytes);
  assert.equal(stats.evictions, 1);
  assert.equal(stats.rejectedWrites, 1);
});

test('evicts entries to stay within the configured byte budget', async () => {
  const redis = new InMemoryRedis({ maxEntries: 10, maxBytes: 150, maxEntryBytes: 100 });
  await redis.set('first', 'a');
  await redis.set('second', 'b');
  await redis.set('third', 'c');

  assert.equal(await redis.get('first'), null);
  assert.equal(await redis.get('second'), 'b');
  assert.equal(await redis.get('third'), 'c');
  assert.ok(redis.getStats().bytes <= 150);
});

test('keeps command updates atomic within concurrent calls', async () => {
  const redis = new InMemoryRedis();
  await Promise.all(Array.from({ length: 100 }, () => redis.incr('concurrent')));

  assert.equal(await redis.get('concurrent'), '100');
});

test('expires entries while scanning and matches only the requested key pattern', async () => {
  let now = 1000;
  const redis = new InMemoryRedis({ clock: () => now });
  await redis.set('user:one:first', '1');
  await redis.set('user:two:first', '2');
  await redis.set('user:one:temporary', '3', { PX: 10 });
  now += 11;

  const matched = [];
  for await (const key of redis.scanIterator({ MATCH: 'user:one:*' })) matched.push(key);
  assert.deepEqual(matched, ['user:one:first']);
});
