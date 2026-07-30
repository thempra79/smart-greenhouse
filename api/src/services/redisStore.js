const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
let client = null;

function getClient() {
  if (!client) {
    client = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
    client.on('error', (err) => console.error('Redis error:', err.message));
  }
  return client;
}

async function get(key) {
  const redis = getClient();
  const value = await redis.get(key);
  return value ? JSON.parse(value) : null;
}

async function set(key, value, ttlSeconds = 0) {
  const redis = getClient();
  const serialized = JSON.stringify(value);
  if (ttlSeconds > 0) {
    await redis.set(key, serialized, 'EX', ttlSeconds);
  } else {
    await redis.set(key, serialized);
  }
}

async function del(key) {
  const redis = getClient();
  await redis.del(key);
}

async function hgetall(key) {
  const redis = getClient();
  const data = await redis.hgetall(key);
  const result = {};
  for (const [field, value] of Object.entries(data)) {
    try {
      result[field] = JSON.parse(value);
    } catch {
      result[field] = value;
    }
  }
  return result;
}

async function hset(key, field, value) {
  const redis = getClient();
  await redis.hset(key, field, JSON.stringify(value));
}

async function checkConnection() {
  try {
    const redis = getClient();
    await redis.connect();
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}

module.exports = { get, set, del, hgetall, hset, checkConnection, getClient };
