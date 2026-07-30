const zoneRegistry = require('./zoneRegistryService');
const { METRICS } = require('../config/metrics');
const { getActuatorsForZone } = require('../config/actuators');
const thresholdService = require('./thresholdService');
const alertService = require('../alerts');

let zoneStateProvider = () => ({});

function setZoneStateProvider(provider) {
  zoneStateProvider = provider;
}

function getZoneOverallStatus(metrics) {
  const statuses = Object.values(metrics).map((m) => m.status);
  if (statuses.includes('red')) return 'critical';
  if (statuses.includes('yellow')) return 'warning';
  return 'ok';
}

async function buildZoneSummary(zone, state) {
  const metrics = state?.metrics || {};
  const thresholds = await thresholdService.getAllZoneThresholds(zone.id);
  const zoneControlService = require('./zoneControlService');
  const control = await zoneControlService.getControl(zone.id);

  const enrichedMetrics = {};
  for (const [key, m] of Object.entries(metrics)) {
    enrichedMetrics[key] = {
      ...m,
      status: thresholds[key] ? alertService.getStatus(m.value, thresholds[key]) : m.status,
    };
  }

  let status = getZoneOverallStatus(enrichedMetrics);
  if (!control.alive) status = 'critical';
  else if (control.mode === 'abandoned' && control.health < 40) status = 'critical';
  else if (control.mode === 'abandoned' && control.health < 70) status = 'warning';

  const actuators = getActuatorsForZone(zone.id);

  return {
    ...zone,
    status,
    metrics: enrichedMetrics,
    thresholds,
    control,
    manual: { enabled: control.mode === 'manual', values: control.values },
    actuators: actuators.map((a) => ({
      ...a,
      state: state?.actuators?.[a.type]?.state || a.defaultState,
      lastChanged: state?.actuators?.[a.type]?.lastChanged || null,
    })),
    lastUpdate: state?.lastUpdate || null,
    sensorCount: Object.keys(METRICS).length,
    actuatorCount: actuators.length,
  };
}

async function getAllZoneSummaries() {
  const zones = await zoneRegistry.getAllZones();
  const state = zoneStateProvider();
  const activeZones = zones.filter((z) => z.active !== false);
  const summaries = await Promise.all(activeZones.map((z) => buildZoneSummary(z, state[z.id])));
  return summaries;
}

async function getZoneDetail(zoneId) {
  const zone = await zoneRegistry.getZoneById(zoneId);
  if (!zone) return null;
  const state = zoneStateProvider();
  return buildZoneSummary(zone, state[zoneId]);
}

async function getGreenhouseOverview() {
  const zones = await getAllZoneSummaries();
  const statusCounts = { ok: 0, warning: 0, critical: 0 };
  for (const zone of zones) {
    statusCounts[zone.status === 'ok' ? 'ok' : zone.status === 'warning' ? 'warning' : 'critical']++;
  }
  return {
    totalZones: zones.length,
    totalArea: zones.reduce((sum, z) => sum + (z.area || 0), 0),
    statusCounts,
    crops: [...new Set(zones.map((z) => z.crop))],
    zones,
  };
}

module.exports = {
  setZoneStateProvider,
  getAllZoneSummaries,
  getZoneDetail,
  getGreenhouseOverview,
  getZoneOverallStatus,
};
