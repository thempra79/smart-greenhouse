const influx = require('../influx');
const zoneRegistry = require('./zoneRegistryService');
const { METRICS } = require('../config/metrics');

async function getMetricStats(zoneId, metric, period = '-24h') {
  return influx.queryMetricStats(zoneId, metric, period);
}

async function getZoneStats(zoneId, period = '-24h') {
  const stats = {};
  for (const metric of Object.keys(METRICS)) {
    try {
      stats[metric] = await influx.queryMetricStats(zoneId, metric, period);
    } catch {
      stats[metric] = null;
    }
  }
  return { zoneId, period, stats };
}

async function getGreenhouseStats(period = '-24h') {
  const zones = await zoneRegistry.getAllZones();
  const result = [];

  for (const zone of zones) {
    const zoneStats = await getZoneStats(zone.id, period);
    result.push({
      zoneId: zone.id,
      zoneName: zone.name,
      crop: zone.crop,
      stats: zoneStats.stats,
    });
  }

  return { period, zones: result };
}

async function getMetricComparison(metric, period = '-24h') {
  const zones = await zoneRegistry.getAllZones();
  const comparison = [];

  for (const zone of zones) {
    const stats = await influx.queryMetricStats(zone.id, metric, period);
    comparison.push({
      zoneId: zone.id,
      zoneName: zone.name,
      ...stats,
    });
  }

  return { metric, period, comparison };
}

async function getHourlyAverages(zoneId, metric, period = '-24h') {
  return influx.queryHourlyAverages(zoneId, metric, period);
}

module.exports = {
  getMetricStats,
  getZoneStats,
  getGreenhouseStats,
  getMetricComparison,
  getHourlyAverages,
};
