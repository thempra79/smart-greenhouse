const redisStore = require('./redisStore');
const { getDefaultThresholds, METRICS } = require('../config/metrics');

const GLOBAL_KEY = 'greenhouse:thresholds';
const ZONE_PREFIX = 'greenhouse:thresholds:zone:';

async function getGlobalThresholds() {
  const saved = await redisStore.get(GLOBAL_KEY);
  return saved ? { ...getDefaultThresholds(), ...saved } : getDefaultThresholds();
}

async function setGlobalThresholds(thresholds) {
  const current = await getGlobalThresholds();
  const merged = { ...current, ...thresholds };
  await redisStore.set(GLOBAL_KEY, merged);
  return merged;
}

async function getZoneThresholds(zoneId) {
  const zoneSpecific = await redisStore.get(`${ZONE_PREFIX}${zoneId}`);
  const global = await getGlobalThresholds();
  if (!zoneSpecific) return { ...global, _source: 'global' };
  return { ...global, ...zoneSpecific, _source: 'zone' };
}

async function setZoneThresholds(zoneId, thresholds) {
  const current = await redisStore.get(`${ZONE_PREFIX}${zoneId}`) || {};
  const merged = { ...current, ...thresholds };
  await redisStore.set(`${ZONE_PREFIX}${zoneId}`, merged);
  return merged;
}

async function resetZoneThresholds(zoneId) {
  await redisStore.del(`${ZONE_PREFIX}${zoneId}`);
  return getZoneThresholds(zoneId);
}

async function getEffectiveThreshold(metric, zoneId) {
  const defaults = getDefaultThresholds()[metric] || {};
  const zoneThresholds = await getZoneThresholds(zoneId);
  const specific = zoneThresholds[metric] || {};
  return { ...defaults, ...specific };
}

async function getAllZoneThresholds(zoneId) {
  const result = {};
  for (const metric of Object.keys(METRICS)) {
    result[metric] = await getEffectiveThreshold(metric, zoneId);
  }
  return result;
}

module.exports = {
  getGlobalThresholds,
  setGlobalThresholds,
  getZoneThresholds,
  setZoneThresholds,
  resetZoneThresholds,
  getEffectiveThreshold,
  getAllZoneThresholds,
};
