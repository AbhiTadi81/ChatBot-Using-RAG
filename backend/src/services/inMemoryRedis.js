const DEFAULT_LIMITS = Object.freeze({
  maxEntries: 1000,
  maxBytes: 16 * 1024 * 1024,
  maxEntryBytes: 256 * 1024
});

const toString = (value) => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  throw new TypeError('In-memory Redis values must be strings or numbers.');
};

const globToRegex = (pattern) => {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
};

class InMemoryRedis {
  constructor(limits = {}) {
    this.maxEntries = limits.maxEntries === undefined ? DEFAULT_LIMITS.maxEntries : limits.maxEntries;
    this.maxBytes = limits.maxBytes === undefined ? DEFAULT_LIMITS.maxBytes : limits.maxBytes;
    this.maxEntryBytes = limits.maxEntryBytes === undefined
      ? DEFAULT_LIMITS.maxEntryBytes
      : limits.maxEntryBytes;
    if (![this.maxEntries, this.maxBytes, this.maxEntryBytes].every(
      (limit) => Number.isInteger(limit) && limit > 0
    )) {
      throw new RangeError('In-memory Redis limits must be positive integers.');
    }

    this.clock = limits.clock || Date.now;
    this.entries = new Map();
    this.bytes = 0;
    this.counters = {
      hits: 0,
      misses: 0,
      writes: 0,
      deletes: 0,
      expirations: 0,
      evictions: 0,
      rejectedWrites: 0
    };
  }

  _key(key) {
    if (typeof key !== 'string' || !key) {
      throw new TypeError('Redis keys must be non-empty strings.');
    }
    return key;
  }

  _valueBytes(type, value) {
    if (type === 'string') return Buffer.byteLength(value);
    let bytes = 0;
    for (const [field, fieldValue] of value) {
      bytes += Buffer.byteLength(field) + Buffer.byteLength(fieldValue) + 32;
    }
    return bytes;
  }

  _entrySize(key, type, value) {
    return Buffer.byteLength(key) + this._valueBytes(type, value) + 64;
  }

  _remove(key, reason) {
    const entry = this.entries.get(key);
    if (!entry) return false;
    this.entries.delete(key);
    this.bytes -= entry.size;
    if (reason === 'expired') this.counters.expirations += 1;
    if (reason === 'eviction') this.counters.evictions += 1;
    if (reason === 'delete') this.counters.deletes += 1;
    return true;
  }

  _peek(key) {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt !== null && entry.expiresAt <= this.clock()) {
      this._remove(key, 'expired');
      return null;
    }
    return entry || null;
  }

  _lookup(key) {
    const entry = this._peek(key);
    if (!entry) return null;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry;
  }

  _store(key, type, value, expiresAt = null) {
    key = this._key(key);
    const size = this._entrySize(key, type, value);
    if (size > this.maxEntryBytes || size > this.maxBytes) {
      this.counters.rejectedWrites += 1;
      throw new RangeError(`Cache entry exceeds the ${this.maxEntryBytes}-byte per-entry limit.`);
    }

    this._remove(key, 'replace');
    while (
      this.entries.size >= this.maxEntries ||
      this.bytes + size > this.maxBytes
    ) {
      const leastRecentlyUsedKey = this.entries.keys().next().value;
      if (leastRecentlyUsedKey === undefined) break;
      this._remove(leastRecentlyUsedKey, 'eviction');
    }

    this.entries.set(key, { type, value, expiresAt, size });
    this.bytes += size;
    this.counters.writes += 1;
  }

  async get(key) {
    key = this._key(key);
    const entry = this._lookup(key);
    if (!entry) {
      this.counters.misses += 1;
      return null;
    }
    if (entry.type !== 'string') throw new TypeError('WRONGTYPE Operation against a non-string key.');
    this.counters.hits += 1;
    return entry.value;
  }

  async set(key, value, options = {}) {
    key = this._key(key);
    value = toString(value);
    const existing = this._lookup(key);
    if ((options.NX && existing) || (options.XX && !existing)) return null;

    if (options.EX !== undefined && options.PX !== undefined) {
      throw new TypeError('SET accepts only one of EX or PX.');
    }
    let expiresAt = options.KEEPTTL && existing ? existing.expiresAt : null;
    if (options.EX !== undefined) {
      if (!Number.isFinite(options.EX) || options.EX <= 0) {
        throw new RangeError('SET EX must be a positive number of seconds.');
      }
      expiresAt = this.clock() + options.EX * 1000;
    } else if (options.PX !== undefined) {
      if (!Number.isFinite(options.PX) || options.PX <= 0) {
        throw new RangeError('SET PX must be a positive number of milliseconds.');
      }
      expiresAt = this.clock() + options.PX;
    }

    this._store(key, 'string', value, expiresAt);
    return 'OK';
  }

  async del(...keys) {
    const normalizedKeys = keys.flat();
    let removed = 0;
    for (const key of normalizedKeys) {
      if (this._remove(this._key(key), 'delete')) removed += 1;
    }
    return removed;
  }

  async exists(...keys) {
    let found = 0;
    for (const key of keys.flat()) {
      if (this._peek(this._key(key))) found += 1;
    }
    return found;
  }

  async expire(key, seconds) {
    key = this._key(key);
    const entry = this._lookup(key);
    if (!entry) return 0;
    if (!Number.isFinite(seconds)) throw new TypeError('EXPIRE duration must be a number.');
    if (seconds <= 0) {
      this._remove(key, 'expired');
      return 1;
    }
    entry.expiresAt = this.clock() + seconds * 1000;
    return 1;
  }

  async ttl(key) {
    const entry = this._peek(this._key(key));
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    return Math.max(0, Math.floor((entry.expiresAt - this.clock()) / 1000));
  }

  async mGet(keys) {
    if (!Array.isArray(keys)) throw new TypeError('MGET expects an array of keys.');
    return Promise.all(keys.map((key) => this.get(key)));
  }

  async mSet(entries) {
    if (
      !(entries instanceof Map) &&
      !Array.isArray(entries) &&
      (!entries || typeof entries !== 'object')
    ) {
      throw new TypeError('MSET expects an object, map, or array of key-value pairs.');
    }
    const pairs = entries instanceof Map
      ? [...entries.entries()]
      : Array.isArray(entries)
        ? entries
        : Object.entries(entries);
    for (const [key, value] of pairs) {
      this._key(key);
      toString(value);
    }
    for (const [key, value] of pairs) {
      this._store(key, 'string', toString(value));
    }
    return 'OK';
  }

  async incr(key) {
    key = this._key(key);
    const entry = this._lookup(key);
    let current = 0;
    let expiresAt = null;
    if (entry) {
      if (entry.type !== 'string') throw new TypeError('WRONGTYPE Operation against a non-string key.');
      if (!/^-?\d+$/.test(entry.value)) throw new TypeError('ERR value is not an integer or out of range.');
      current = Number(entry.value);
      expiresAt = entry.expiresAt;
    }
    const next = current + 1;
    if (!Number.isSafeInteger(next)) throw new RangeError('INCR result exceeds JavaScript safe integer range.');
    this._store(key, 'string', String(next), expiresAt);
    return next;
  }

  async hGet(key, field) {
    key = this._key(key);
    const entry = this._lookup(key);
    if (!entry) return null;
    if (entry.type !== 'hash') throw new TypeError('WRONGTYPE Operation against a non-hash key.');
    const value = entry.value.get(toString(field));
    return value === undefined ? null : value;
  }

  async hSet(key, fieldOrValues, value) {
    key = this._key(key);
    const existing = this._lookup(key);
    if (existing && existing.type !== 'hash') {
      throw new TypeError('WRONGTYPE Operation against a non-hash key.');
    }
    const values = fieldOrValues && typeof fieldOrValues === 'object' && !Array.isArray(fieldOrValues)
      ? Object.entries(fieldOrValues)
      : [[fieldOrValues, value]];
    const hash = existing ? new Map(existing.value) : new Map();
    let added = 0;
    for (const [field, fieldValue] of values) {
      const normalizedField = toString(field);
      if (!hash.has(normalizedField)) added += 1;
      hash.set(normalizedField, toString(fieldValue));
    }
    this._store(key, 'hash', hash, existing ? existing.expiresAt : null);
    return added;
  }

  async *scanIterator(options = {}) {
    const matcher = globToRegex(options.MATCH || '*');
    for (const key of [...this.entries.keys()]) {
      const entry = this._peek(key);
      if (entry && matcher.test(key)) yield key;
    }
  }

  getStats() {
    for (const key of [...this.entries.keys()]) this._peek(key);
    return {
      ...this.counters,
      entries: this.entries.size,
      bytes: this.bytes,
      maxEntries: this.maxEntries,
      maxBytes: this.maxBytes,
      maxEntryBytes: this.maxEntryBytes
    };
  }
}

module.exports = { InMemoryRedis, DEFAULT_LIMITS };
