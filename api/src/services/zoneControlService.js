const redisStore = require('./redisStore');
const { METRICS } = require('../config/metrics');
const thresholdService = require('./thresholdService');

const KEY_PREFIX = 'greenhouse:control:';
const MODES = ['auto', 'manual', 'abandoned'];

const MODE_LABELS = {
  auto: { label: 'Авто', icon: '🤖', hint: 'Система сама регулирует полив, вентиляцию и условия' },
  manual: { label: 'Ручной', icon: '✋', hint: 'Вы задаёте все параметры и действия сами' },
  abandoned: { label: 'Без контроля', icon: '💀', hint: 'Никто не следит — грядка постепенно погибает' },
};

let configPublisher = null;

function setConfigPublisher(fn) {
  configPublisher = fn;
}

function optimalValue(metric) {
  const m = METRICS[metric];
  return m ? Number(((m.min + m.max) / 2).toFixed(2)) : 0;
}

function defaultValues() {
  const values = {};
  for (const metric of Object.keys(METRICS)) values[metric] = optimalValue(metric);
  return values;
}

async function migrateLegacy(zoneId) {
  const legacy = await redisStore.get(`greenhouse:manual:${zoneId}`);
  if (legacy?.enabled) {
    await redisStore.set(`${KEY_PREFIX}${zoneId}`, {
      mode: 'manual',
      values: { ...defaultValues(), ...legacy.values },
      health: 100,
      updatedAt: legacy.updatedAt || new Date().toISOString(),
    });
    await redisStore.del(`greenhouse:manual:${zoneId}`);
  }
}

async function getControl(zoneId) {
  await migrateLegacy(zoneId);
  const saved = await redisStore.get(`${KEY_PREFIX}${zoneId}`);
  if (!saved) {
    return {
      zoneId,
      mode: 'auto',
      values: defaultValues(),
      health: 100,
      alive: true,
      updatedAt: null,
    };
  }
  const health = saved.health ?? 100;
  return {
    zoneId,
    mode: saved.mode || 'auto',
    values: { ...defaultValues(), ...saved.values },
    health,
    alive: health > 0,
    updatedAt: saved.updatedAt || null,
  };
}

async function setControl(zoneId, { mode, values, health }) {
  const current = await getControl(zoneId);
  if (mode !== undefined && !MODES.includes(mode)) {
    const err = new Error(`mode must be one of: ${MODES.join(', ')}`);
    err.status = 400;
    throw err;
  }
  const nextMode = mode !== undefined ? mode : current.mode;
  let nextHealth = health !== undefined ? Math.max(0, Math.min(100, health)) : current.health;

  if (mode === 'auto' || (mode === undefined && current.mode === 'auto' && health === undefined)) {
    if (nextMode === 'auto' && nextHealth < 100) nextHealth = Math.min(100, nextHealth + 2);
  }
  if (nextMode !== 'abandoned' && nextHealth <= 0) nextHealth = 100;
  if (nextMode === 'manual' || nextMode === 'auto') nextHealth = Math.max(nextHealth, 100);

  const config = {
    mode: nextMode,
    values: { ...current.values, ...(values || {}) },
    health: nextHealth,
    updatedAt: new Date().toISOString(),
  };
  await redisStore.set(`${KEY_PREFIX}${zoneId}`, config);
  await publishAllControls();
  return { zoneId, ...config, alive: config.health > 0 };
}

async function updateHealth(zoneId, health) {
  const current = await getControl(zoneId);
  if (current.mode !== 'abandoned') return current;
  return setControl(zoneId, { health });
}

async function getAllControls() {
  const { getAllZones } = require('./zoneRegistryService');
  const zones = await getAllZones();
  const controls = {};
  for (const zone of zones) {
    controls[zone.id] = await getControl(zone.id);
  }
  return controls;
}

async function publishAllControls() {
  if (!configPublisher) return;
  const controls = await getAllControls();
  configPublisher(JSON.stringify({ controls, updatedAt: new Date().toISOString() }));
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
  MODES,
  MODE_LABELS,
  setConfigPublisher,
  getControl,
  setControl,
  updateHealth,
  getAllControls,
  publishAllControls,
  buildDefaultsFromThresholds,
  defaultValues,
};
