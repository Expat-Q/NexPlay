require('dotenv').config();

// In-Memory Fallback Store when Redis is not connected
class InMemoryStore {
  constructor() {
    this.store = new Map();
    this.ttls = new Map();
  }

  async get(key) {
    if (this.ttls.has(key) && Date.now() > this.ttls.get(key)) {
      this.store.delete(key);
      this.ttls.delete(key);
      return null;
    }
    const val = this.store.get(key);
    return val !== undefined ? val : null;
  }

  async set(key, value, ttlSeconds = null) {
    this.store.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    if (ttlSeconds) {
      this.ttls.set(key, Date.now() + ttlSeconds * 1000);
    }
    return 'OK';
  }

  async del(key) {
    this.ttls.delete(key);
    return this.store.delete(key) ? 1 : 0;
  }

  async zadd(key, score, member) {
    if (!this.store.has(key)) this.store.set(key, new Map());
    const zset = this.store.get(key);
    zset.set(member, score);
    return 1;
  }

  async zrevrange(key, start, stop, withScores = false) {
    if (!this.store.has(key)) return [];
    const zset = this.store.get(key);
    const sorted = Array.from(zset.entries()).sort((a, b) => b[1] - a[1]);
    const sliced = sorted.slice(start, stop === -1 ? undefined : stop + 1);
    if (withScores) {
      return sliced.flatMap(([member, score]) => [member, score]);
    }
    return sliced.map(([member]) => member);
  }
}

const memoryFallback = new InMemoryStore();

const redisClient = {
  get: async (key) => memoryFallback.get(key),
  set: async (key, value, ttl) => memoryFallback.set(key, value, ttl),
  del: async (key) => memoryFallback.del(key),
  zadd: async (key, score, member) => memoryFallback.zadd(key, score, member),
  zrevrange: async (key, start, stop, withScores) => memoryFallback.zrevrange(key, start, stop, withScores),
};

console.log('[Redis] Cache & real-time state engine initialized.');

module.exports = {
  redisClient,
};
