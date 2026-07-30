const redisStore = require('./redisStore');
const { METRICS } = require('../config/metrics');
const thresholdService = require('./thresholdService');

const KEY_PREFIX = 'greenhouse:manual:';
let configPublisher = null;

function setConfigPublisher(fn) {
  configPublisher = fn;
}

function optimalValue(metric) {
  const m = METRICS[metric];
  if (!m) return 0;
  return Number(((m.min + m.max) / 2).toFixed(2));
}

function defaultValues() {
  const values = {};
  for (const metric of Object.keys(METRICS)) {
    values[metric] = optimalValue(metric);
  }
  return values;
}

async function getManualConfig(zoneId) {
  const saved = await redisStore.get(`${KEY_PREFIX}${zoneId}`);
  if (!saved) {
    return { zoneId, enabled: false, values: defaultValues(), updatedAt: null };
  }
  return {
    zoneId,
    enabled: !!saved.enabled,
    values: { ...defaultValues(), ...saved.values },
    updatedAt: saved.updatedAt || null,
  };
}

async function setManualConfig(zoneId, { enabled, values }) {
  const current = await getManualConfig(zoneId);
  const config = {
    enabled: enabled !== undefined ? !!enabled : current.enabled,
    values: { ...current.values, ...(values || {}) },
    updatedAt: new Date().toISOString(),
  };
  await redisStore.set(`${KEY_PREFIX}${zoneId}`, config);
  await publishAllManualConfigs();
  return { zoneId, ...config };
}

async function disableManual(zoneId) {
  return setManualConfig(zoneId, { enabled: false });
}

async function getAllManualConfigs() {
  const { getAllZones } = require('./zoneRegistryService');
  const zones = await getAllZones();
  const configs = {};
  for (const zone of zones) {
    configs[zone.id] = await getManualConfig(zone.id);
  }
  return configs;
}

async function publishAllManualConfigs() {
  if (!configPublisher) return;
  const configs = await getAllManualConfigs();
  configPublisher(JSON.stringify({ configs, updatedAt: new Date().toISOString() }));
}

async function buildDefaultsFromThresholds(zoneId) {
  const thresholds = await thresholdService.getAllZoneThresholds(zoneId);
  const values = {};
  for (const metric of Object.keys(METRICS)) {
    const t = thresholds[metric];
    values[metric] = t ? Number(((t.min + t.max) / 2).toFixed(2)) : optimalValue(metric);
  }
  return values;
}

module.exports = {
  setConfigPublisher,
  getManualConfig,
  setManualConfig,
  disableManual,
  getAllManualConfigs,
  publishAllManualConfigs,
  buildDefaultsFromThresholds,
  defaultValues,
};
