const zoneRegistry = require('./zoneRegistryService');
const { METRICS } = require('../config/metrics');
const statisticsService = require('./statisticsService');
const alertService = require('../alerts');
const actuatorService = require('./actuatorService');
const automationService = require('./automationService');

async function generateDailyReport(date = new Date()) {
  const dateStr = date.toISOString().split('T')[0];
  const zones = await zoneRegistry.getAllZones();
  const zoneReports = [];

  for (const zone of zones) {
    const stats = await statisticsService.getZoneStats(zone.id, '-24h');
    const actuators = await actuatorService.getZoneActuators(zone.id);

    zoneReports.push({
      zoneId: zone.id,
      zoneName: zone.name,
      crop: zone.crop,
      area: zone.area,
      stats: stats.stats,
      actuators: actuators.map((a) => ({
        type: a.type,
        label: a.label,
        state: a.state,
      })),
    });
  }

  const alerts = alertService.getRecentAlerts(50);
  const dayAlerts = alerts.filter((a) => a.timestamp?.startsWith(dateStr));

  const automationRuns = automationService.getExecutionHistory(50);
  const dayAutomation = automationRuns.filter((r) => r.timestamp?.startsWith(dateStr));

  return {
    date: dateStr,
    generatedAt: new Date().toISOString(),
    summary: {
      totalZones: zones.length,
      totalAlerts: dayAlerts.length,
      criticalAlerts: dayAlerts.filter((a) => a.severity === 'critical').length,
      automationRuns: dayAutomation.length,
    },
    zones: zoneReports,
    alerts: dayAlerts,
    automation: dayAutomation,
  };
}

async function generateWeeklyReport() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    days.push(await generateDailyReport(date));
  }

  return {
    period: `${days[0].date} — ${days[days.length - 1].date}`,
    generatedAt: new Date().toISOString(),
    days,
    totals: {
      alerts: days.reduce((sum, d) => sum + d.summary.totalAlerts, 0),
      criticalAlerts: days.reduce((sum, d) => sum + d.summary.criticalAlerts, 0),
      automationRuns: days.reduce((sum, d) => sum + d.summary.automationRuns, 0),
    },
  };
}

module.exports = { generateDailyReport, generateWeeklyReport };
