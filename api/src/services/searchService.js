const zoneRegistry = require('./zoneRegistryService');
const deviceService = require('./deviceService');
const alertService = require('../alerts');
const automationService = require('./automationService');
const scenarioService = require('./scenarioService');
const zoneService = require('./zoneService');
const { cropLabel } = require('./zoneRegistryService');
const { METRICS } = require('../config/metrics');
const { ACTUATOR_TYPES } = require('../config/actuators');

const NAV_ITEMS = [
  { type: 'page', id: 'dashboard', title: 'Дашборд', subtitle: 'Обзор теплицы', page: 'dashboard', icon: '📊' },
  { type: 'page', id: 'zones', title: 'Зоны', subtitle: 'Мониторинг зон', page: 'zones', icon: '🌱' },
  { type: 'page', id: 'zones-manage', title: 'Грядки', subtitle: 'Добавить / редактировать', page: 'zones-manage', icon: '➕' },
  { type: 'page', id: 'scenarios', title: 'Сценарии', subtitle: 'Демо-ситуации', page: 'scenarios', icon: '🎬' },
  { type: 'page', id: 'actuators', title: 'Актуаторы', subtitle: 'Управление', page: 'actuators', icon: '⚙️' },
  { type: 'page', id: 'automation', title: 'Автоматизация', subtitle: 'Правила', page: 'automation', icon: '🤖' },
  { type: 'page', id: 'alerts', title: 'Алерты', subtitle: 'Уведомления', page: 'alerts', icon: '🔔' },
  { type: 'page', id: 'devices', title: 'Устройства', subtitle: 'IoT-реестр', page: 'devices', icon: '📡' },
  { type: 'page', id: 'settings', title: 'Настройки', subtitle: 'Пороги', page: 'settings', icon: '🔧' },
];

function matchQuery(text, q) {
  return String(text || '').toLowerCase().includes(q);
}

async function search(query, options = {}) {
  const q = String(query || '').trim().toLowerCase();
  const limit = Number(options.limit) || 30;
  if (!q) return { query: '', results: [], counts: {} };

  const results = [];

  for (const nav of NAV_ITEMS) {
    if (matchQuery(nav.title, q) || matchQuery(nav.subtitle, q)) {
      results.push({ ...nav, category: 'navigation' });
    }
  }

  const zones = await zoneRegistry.getAllZones();
  const zoneSummaries = await zoneService.getAllZoneSummaries();
  const summaryMap = Object.fromEntries(zoneSummaries.map((z) => [z.id, z]));

  for (const zone of zones) {
    const haystack = [zone.id, zone.name, zone.crop, zone.description, cropLabel(zone.crop)].join(' ');
    if (matchQuery(haystack, q)) {
      const summary = summaryMap[zone.id];
      results.push({
        type: 'zone',
        category: 'zones',
        id: zone.id,
        title: zone.name,
        subtitle: `${cropLabel(zone.crop)} · ${zone.area} м² · ${summary?.status || 'unknown'}`,
        page: 'zones',
        param: zone.id,
        icon: '🌱',
        status: summary?.status,
      });
    }
  }

  for (const [metric, meta] of Object.entries(METRICS)) {
    if (matchQuery(metric, q) || matchQuery(meta.label, q)) {
      results.push({
        type: 'metric',
        category: 'metrics',
        id: metric,
        title: meta.label,
        subtitle: `Норма: ${meta.min}–${meta.max} ${meta.unit}`,
        page: 'settings',
        icon: '📊',
      });
    }
  }

  for (const device of deviceService.getAllDevices()) {
    const haystack = [device.id, device.label, device.zoneId, device.type, device.metric, device.actuatorType].join(' ');
    if (matchQuery(haystack, q)) {
      results.push({
        type: 'device',
        category: 'devices',
        id: device.id,
        title: device.label,
        subtitle: `${device.type} · ${device.zoneId} · ${device.status}`,
        page: 'devices',
        icon: device.type === 'sensor' ? '📡' : '⚙️',
        status: device.status,
      });
    }
  }

  for (const alert of alertService.getRecentAlerts(100)) {
    if (matchQuery(alert.message, q) || matchQuery(alert.zone, q) || matchQuery(alert.metric, q)) {
      results.push({
        type: 'alert',
        category: 'alerts',
        id: alert.id,
        title: alert.message,
        subtitle: `${alert.severity} · ${alert.zone} · ${new Date(alert.timestamp).toLocaleString('ru-RU')}`,
        page: 'alerts',
        icon: alert.severity === 'critical' ? '🚨' : '⚠️',
        severity: alert.severity,
      });
    }
  }

  const rules = await automationService.getRules();
  for (const rule of rules) {
    if (matchQuery(rule.name, q) || matchQuery(rule.condition?.metric, q)) {
      results.push({
        type: 'rule',
        category: 'automation',
        id: rule.id,
        title: rule.name,
        subtitle: `${rule.enabled ? 'активно' : 'выкл'} · ${rule.condition.metric} ${rule.condition.operator} ${rule.condition.value}`,
        page: 'automation',
        icon: '🤖',
      });
    }
  }

  for (const scenario of scenarioService.getScenarios()) {
    if (matchQuery(scenario.name, q) || matchQuery(scenario.description, q)) {
      results.push({
        type: 'scenario',
        category: 'scenarios',
        id: scenario.id,
        title: scenario.name,
        subtitle: scenario.description,
        page: 'scenarios',
        icon: scenario.icon,
      });
    }
  }

  for (const [type, meta] of Object.entries(ACTUATOR_TYPES)) {
    if (matchQuery(type, q) || matchQuery(meta.label, q)) {
      results.push({
        type: 'actuator-type',
        category: 'actuators',
        id: type,
        title: meta.label,
        subtitle: meta.description,
        page: 'actuators',
        icon: '⚙️',
      });
    }
  }

  const counts = results.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {});

  return {
    query: query,
    results: results.slice(0, limit),
    total: results.length,
    counts,
  };
}

async function filterZones(filters = {}) {
  let zones = await zoneService.getAllZoneSummaries();

  if (filters.status) {
    zones = zones.filter((z) => z.status === filters.status);
  }
  if (filters.crop) {
    zones = zones.filter((z) => z.crop === filters.crop);
  }
  if (filters.q) {
    const q = filters.q.toLowerCase();
    zones = zones.filter((z) =>
      [z.id, z.name, z.crop, z.description].some((v) => matchQuery(v, q))
    );
  }

  const sort = filters.sort || 'name';
  zones.sort((a, b) => {
    if (sort === 'area') return b.area - a.area;
    if (sort === 'status') return a.status.localeCompare(b.status);
    return a.name.localeCompare(b.name, 'ru');
  });

  return { zones, total: zones.length, filters };
}

async function filterAlerts(filters = {}) {
  let alerts = alertService.getRecentAlerts(200, filters.severity || null);

  if (filters.zone) alerts = alerts.filter((a) => a.zone === filters.zone);
  if (filters.metric) alerts = alerts.filter((a) => a.metric === filters.metric);
  if (filters.acknowledged === 'true') alerts = alerts.filter((a) => a.acknowledged);
  if (filters.acknowledged === 'false') alerts = alerts.filter((a) => !a.acknowledged);
  if (filters.q) {
    const q = filters.q.toLowerCase();
    alerts = alerts.filter((a) => matchQuery(a.message, q) || matchQuery(a.zone, q));
  }

  return { alerts: alerts.slice(0, Number(filters.limit) || 50), total: alerts.length, filters };
}

function filterDevices(filters = {}) {
  let devices = deviceService.getAllDevices();

  if (filters.type) devices = devices.filter((d) => d.type === filters.type);
  if (filters.status) devices = devices.filter((d) => d.status === filters.status);
  if (filters.zone) devices = devices.filter((d) => d.zoneId === filters.zone);
  if (filters.q) {
    const q = filters.q.toLowerCase();
    devices = devices.filter((d) => matchQuery(d.label, q) || matchQuery(d.id, q));
  }

  return { devices, total: devices.length, filters };
}

module.exports = { search, filterZones, filterAlerts, filterDevices };
