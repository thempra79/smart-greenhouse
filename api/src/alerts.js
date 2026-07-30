const { METRICS } = require('./config/metrics');
const thresholdService = require('./services/thresholdService');

const recentAlerts = [];
const MAX_RECENT_ALERTS = 500;
const alertCooldown = new Map();
const COOLDOWN_MS = 60000;

function getSeverity(value, range) {
  if (!range) return 'ok';

  const min = range.min;
  const max = range.max;
  const criticalLow = range.criticalLow ?? min - (max - min) * 0.5;
  const criticalHigh = range.criticalHigh ?? max + (max - min) * 0.5;

  if (value >= min && value <= max) return 'ok';
  if (value < criticalLow || value > criticalHigh) return 'critical';
  return 'warning';
}

function getStatus(value, range) {
  const severity = getSeverity(value, range);
  if (severity === 'critical') return 'red';
  if (severity === 'warning') return 'yellow';
  return 'green';
}

function shouldSkipAlert(zone, metric) {
  const key = `${zone}:${metric}`;
  const last = alertCooldown.get(key);
  const now = Date.now();
  if (last && now - last < COOLDOWN_MS) return true;
  alertCooldown.set(key, now);
  return false;
}

async function checkReading(reading) {
  const range = await thresholdService.getEffectiveThreshold(reading.metric, reading.zone);
  if (!range) return null;

  const severity = getSeverity(reading.value, range);
  if (severity === 'ok') return null;
  if (shouldSkipAlert(reading.zone, reading.metric)) return null;

  const metricLabel = METRICS[reading.metric]?.label || reading.metric;
  const direction = reading.value < range.min ? 'ниже минимума' : 'выше максимума';
  const bound = reading.value < range.min ? range.min : range.max;

  const alert = {
    id: `alert-${Date.now()}-${reading.zone}-${reading.metric}`,
    zone: reading.zone,
    metric: reading.metric,
    metricLabel,
    value: reading.value,
    unit: reading.unit,
    severity,
    message: `${metricLabel} (${reading.zone}): ${reading.value}${reading.unit ? ' ' + reading.unit : ''} — ${direction} (${bound})`,
    timestamp: reading.timestamp || new Date().toISOString(),
    acknowledged: false,
  };

  recentAlerts.unshift(alert);
  if (recentAlerts.length > MAX_RECENT_ALERTS) recentAlerts.length = MAX_RECENT_ALERTS;
  return alert;
}

function getRecentAlerts(limit = 20, severity = null) {
  let alerts = recentAlerts;
  if (severity) alerts = alerts.filter((a) => a.severity === severity);
  return alerts.slice(0, limit);
}

function getAlertStats() {
  return {
    total: recentAlerts.length,
    critical: recentAlerts.filter((a) => a.severity === 'critical').length,
    warning: recentAlerts.filter((a) => a.severity === 'warning').length,
  };
}

async function acknowledgeAlert(alertId) {
  const alert = recentAlerts.find((a) => a.id === alertId);
  if (!alert) {
    const err = new Error('Alert not found');
    err.status = 404;
    throw err;
  }
  alert.acknowledged = true;
  alert.acknowledgedAt = new Date().toISOString();
  return alert;
}

module.exports = {
  getSeverity,
  getStatus,
  checkReading,
  getRecentAlerts,
  getAlertStats,
  acknowledgeAlert,
};
