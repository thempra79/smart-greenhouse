const redisStore = require('./redisStore');
const { ZONES: DEFAULT_ZONES } = require('../config/zones');

const ZONES_KEY = 'greenhouse:zones';
const CROPS = ['tomatoes', 'cucumbers', 'greens', 'peppers', 'strawberry', 'microgreens', 'herbs', 'flowers', 'other'];

let cache = null;

function devices() {
  return require('./deviceService');
}

async function initZones() {
  const existing = await redisStore.get(ZONES_KEY);
  if (!existing) {
    await redisStore.set(ZONES_KEY, DEFAULT_ZONES);
    cache = DEFAULT_ZONES;
  } else {
    cache = existing;
  }
  return cache;
}

async function getAllZones() {
  if (!cache) await initZones();
  return cache;
}

async function getZoneById(id) {
  const zones = await getAllZones();
  return zones.find((z) => z.id === id) || null;
}

function slugify(name) {
  return `zone-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20)}`;
}

async function createZone(data) {
  const zones = await getAllZones();
  const id = data.id || slugify(data.name || 'new');
  if (zones.some((z) => z.id === id)) {
    const err = new Error(`Zone "${id}" already exists`);
    err.status = 409;
    throw err;
  }

  const zone = {
    id,
    name: data.name || 'Новая грядка',
    crop: data.crop || 'other',
    area: Number(data.area) || 10,
    description: data.description || '',
    plantingDate: data.plantingDate || new Date().toISOString().split('T')[0],
    harvestExpected: data.harvestExpected || '',
    active: data.active !== false,
    createdAt: new Date().toISOString(),
  };

  zones.push(zone);
  cache = zones;
  await redisStore.set(ZONES_KEY, zones);
  devices().registerZoneDevices(zone.id, zone.name);
  await publishZoneConfig();

  return zone;
}

async function updateZone(id, updates) {
  const zones = await getAllZones();
  const index = zones.findIndex((z) => z.id === id);
  if (index === -1) {
    const err = new Error('Zone not found');
    err.status = 404;
    throw err;
  }

  const forbidden = ['id', 'createdAt'];
  for (const key of Object.keys(updates)) {
    if (!forbidden.includes(key)) {
      zones[index][key] = updates[key];
    }
  }
  zones[index].updatedAt = new Date().toISOString();

  cache = zones;
  await redisStore.set(ZONES_KEY, zones);
  await publishZoneConfig();
  return zones[index];
}

async function deleteZone(id) {
  const zones = await getAllZones();
  if (zones.length <= 1) {
    const err = new Error('Cannot delete the last zone');
    err.status = 400;
    throw err;
  }
  const index = zones.findIndex((z) => z.id === id);
  if (index === -1) {
    const err = new Error('Zone not found');
    err.status = 404;
    throw err;
  }

  const [removed] = zones.splice(index, 1);
  cache = zones;
  await redisStore.set(ZONES_KEY, zones);
  devices().unregisterZoneDevices(id);
  await publishZoneConfig();
  return removed;
}

async function resetZones() {
  cache = [...DEFAULT_ZONES];
  await redisStore.set(ZONES_KEY, cache);
  devices().rebuildRegistry(await getAllZones());
  await publishZoneConfig();
  return cache;
}

let configPublisher = null;

function setConfigPublisher(fn) {
  configPublisher = fn;
}

async function publishZoneConfig() {
  if (configPublisher) {
    const zones = await getAllZones();
    configPublisher(JSON.stringify({ zones, updatedAt: new Date().toISOString() }));
  }
}

function getCropOptions() {
  return CROPS.map((c) => ({ id: c, label: cropLabel(c) }));
}

function cropLabel(crop) {
  const map = {
    tomatoes: 'Томаты', cucumbers: 'Огурцы', greens: 'Зелень', peppers: 'Перцы',
    strawberry: 'Клубника', microgreens: 'Микрозелень', herbs: 'Травы', flowers: 'Цветы', other: 'Другое',
  };
  return map[crop] || crop;
}

module.exports = {
  initZones,
  getAllZones,
  getZoneById,
  createZone,
  updateZone,
  deleteZone,
  resetZones,
  setConfigPublisher,
  publishZoneConfig,
  getCropOptions,
  cropLabel,
};
