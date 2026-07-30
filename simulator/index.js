const mqtt = require('mqtt');
const http = require('http');
const { METRICS, ACTUATOR_TYPES, generateValue } = require('./lib/metrics');
const { createActuatorState } = require('./lib/actuators');

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const API_URL = process.env.API_URL || 'http://api:3000';
const INTERVAL_MS = Number(process.env.PUBLISH_INTERVAL_MS || 5000);
const ANOMALY_CHANCE = Number(process.env.ANOMALY_CHANCE || 0.03);
const HEARTBEAT_INTERVAL_MS = Number(process.env.HEARTBEAT_INTERVAL_MS || 15000);
const CONFIG_POLL_MS = Number(process.env.CONFIG_POLL_MS || 10000);

let zones = [];
const zoneControls = {};
const abandonRuntime = {};
const actuatorState = createActuatorState();
const activeScenarios = new Map();
let globalMqttClient = null;

function fetchJson(path) {
  return new Promise((resolve) => {
    http.get(`${API_URL}${path}`, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

function putJson(path, body) {
  return new Promise((resolve) => {
    const url = new URL(`${API_URL}${path}`);
    const payload = JSON.stringify(body);
    const req = http.request({
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
    }, (res) => {
      res.on('data', () => {});
      res.on('end', () => resolve(true));
    });
    req.on('error', () => resolve(false));
    req.write(payload);
    req.end();
  });
}

async function fetchZones() {
  const json = await fetchJson('/api/zones');
  if (json?.zones) {
    zones = json.zones.filter((z) => z.active !== false).map((z) => ({
      id: z.id, name: z.name, crop: z.crop,
    }));
  }
  if (zones.length === 0) {
    zones = [
      { id: 'zone-a', name: 'Томаты', crop: 'tomatoes' },
      { id: 'zone-b', name: 'Огурцы', crop: 'cucumbers' },
    ];
  }
  for (const zone of zones) {
    if (!actuatorState[zone.id]) {
      actuatorState[zone.id] = {};
      for (const type of ACTUATOR_TYPES) {
        actuatorState[zone.id][type] = { state: type === 'shade_screen' ? 'open' : 'off', mode: 'auto' };
      }
    }
  }
  return zones;
}

async function fetchControls() {
  const json = await fetchJson('/api/zones/control/all');
  if (json?.controls) {
    for (const [zoneId, cfg] of Object.entries(json.controls)) {
      zoneControls[zoneId] = cfg;
      if (cfg.mode !== 'abandoned') delete abandonRuntime[zoneId];
    }
  }
}

function getScenarioOverrides(zoneId) {
  for (const [, data] of activeScenarios.entries()) {
    if (data.zoneId === '*' || data.zoneId === zoneId) return data.overrides;
  }
  return null;
}

function getControl(zoneId) {
  return zoneControls[zoneId] || { mode: 'auto', values: {}, health: 100 };
}

function roundMetric(metric, value) {
  if (metric === 'co2' || metric === 'light') return Math.round(value);
  return Number(Number(value).toFixed(2));
}

function initAbandon(zoneId, control) {
  if (!abandonRuntime[zoneId]) {
    const base = {};
    for (const m of Object.keys(METRICS)) {
      base[m] = control.values?.[m] ?? generateValue(m, false, {});
    }
    abandonRuntime[zoneId] = { values: base, health: control.health ?? 100 };
  }
}

function tickAbandon(zoneId) {
  initAbandon(zoneId, getControl(zoneId));
  const r = abandonRuntime[zoneId];
  r.health = Math.max(0, r.health - (3 + Math.random() * 4));
  r.values.soil_moisture = Math.max(3, r.values.soil_moisture - (1.2 + Math.random() * 2));
  r.values.water_level = Math.max(0, r.values.water_level - (1 + Math.random() * 1.5));
  r.values.temperature = Math.min(44, r.values.temperature + (0.15 + Math.random() * 0.5));
  r.values.humidity = Math.max(12, r.values.humidity - (0.6 + Math.random() * 1.2));
  r.values.light = Math.max(150, r.values.light - (150 + Math.random() * 250));
  r.values.co2 = Math.min(2600, r.values.co2 + (20 + Math.random() * 40));
  r.values.ph = Math.max(4.0, r.values.ph - (0.015 + Math.random() * 0.025));
  if (r.health <= 20) {
    r.values.soil_moisture = Math.max(3, r.values.soil_moisture * 0.85);
    r.values.temperature = Math.min(44, r.values.temperature + 0.3);
  }
  for (const m of Object.keys(r.values)) r.values[m] = roundMetric(m, r.values[m]);
  return r;
}

async function publishReadings(client) {
  const timestamp = new Date().toISOString();
  const stats = { auto: 0, manual: 0, abandoned: 0, dead: 0 };

  for (const zone of zones) {
    const control = getControl(zone.id);
    const scenarioOverrides = getScenarioOverrides(zone.id);
    stats[control.mode] = (stats[control.mode] || 0) + 1;

    const effects = {};
    for (const type of ACTUATOR_TYPES) {
      effects[type] = actuatorState[zone.id]?.[type]?.state || 'off';
    }

    let health = control.health ?? 100;
    let zoneValues = null;

    if (!scenarioOverrides && control.mode === 'manual') {
      zoneValues = control.values;
    } else if (!scenarioOverrides && control.mode === 'abandoned') {
      const r = tickAbandon(zone.id);
      zoneValues = r.values;
      health = r.health;
      if (health <= 0) stats.dead++;
      putJson(`/api/zones/${zone.id}/control`, { health }).catch(() => {});
    }

    const anomaly = !scenarioOverrides && !zoneValues && control.mode === 'auto' && Math.random() < ANOMALY_CHANCE;
    const anomalyMetric = anomaly ? Object.keys(METRICS)[Math.floor(Math.random() * Object.keys(METRICS).length)] : null;

    for (const metric of Object.keys(METRICS)) {
      let value;
      if (scenarioOverrides && scenarioOverrides[metric] !== undefined) {
        value = scenarioOverrides[metric];
      } else if (zoneValues && zoneValues[metric] !== undefined) {
        value = zoneValues[metric];
      } else {
        value = generateValue(metric, metric === anomalyMetric, effects);
      }

      client.publish(`greenhouse/${zone.id}/${metric}`, JSON.stringify({
        zone: zone.id, zoneName: zone.name, crop: zone.crop, metric, value,
        unit: METRICS[metric].unit, timestamp,
        anomaly: !!scenarioOverrides || metric === anomalyMetric,
        controlMode: control.mode,
        health,
      }));
    }

    client.publish(`greenhouse/${zone.id}/heartbeat`, JSON.stringify({
      deviceId: `gateway-${zone.id}`, zone: zone.id, timestamp,
      status: health > 0 ? 'online' : 'dead',
      health, controlMode: control.mode,
    }));
  }

  console.log(`[${timestamp}] ${zones.length} zones · auto:${stats.auto || 0} manual:${stats.manual || 0} abandoned:${stats.abandoned || 0}${stats.dead ? ` dead:${stats.dead}` : ''}`);
}

function handleScenarioControl(payload) {
  try {
    const data = JSON.parse(payload.toString());
    if (data.action === 'start') {
      activeScenarios.set(`${data.scenarioId}:${data.zoneId}`, {
        zoneId: data.zoneId, overrides: data.overrides, endsAt: Date.now() + data.durationSec * 1000,
      });
    } else if (data.action === 'stop') {
      activeScenarios.delete(`${data.scenarioId}:${data.zoneId}`);
    } else if (data.action === 'stop_all') {
      activeScenarios.clear();
    }
  } catch (err) {
    console.error('Scenario error:', err.message);
  }
}

function handleZoneConfig(payload) {
  try {
    const data = JSON.parse(payload.toString());
    if (data.zones) zones = data.zones.filter((z) => z.active !== false);
  } catch { /* ignore */ }
}

function handleControlConfig(payload) {
  try {
    const data = JSON.parse(payload.toString());
    if (data.controls) {
      for (const [zoneId, cfg] of Object.entries(data.controls)) {
        zoneControls[zoneId] = cfg;
        if (cfg.mode !== 'abandoned') delete abandonRuntime[zoneId];
      }
    }
  } catch { /* ignore */ }
}

function handleActuatorCommand(topic, payload) {
  try {
    const data = JSON.parse(payload.toString());
    const [, zoneId, , type] = topic.split('/');
    if (!actuatorState[zoneId]?.[type]) return;
    actuatorState[zoneId][type] = { state: data.state, mode: data.mode || 'manual', lastChanged: data.timestamp };
    globalMqttClient?.publish(`greenhouse/${zoneId}/actuator/${type}/status`, JSON.stringify({
      zone: zoneId, type, state: data.state, mode: data.mode, timestamp: new Date().toISOString(),
    }));
  } catch (err) {
    console.error('Command error:', err.message);
  }
}

const client = mqtt.connect(BROKER_URL, { reconnectPeriod: 2000 });

client.on('connect', async () => {
  globalMqttClient = client;
  console.log(`Simulator → ${BROKER_URL}`);
  await fetchZones();
  await fetchControls();

  client.subscribe('greenhouse/+/actuator/+/command');
  client.subscribe('greenhouse/config/zones');
  client.subscribe('greenhouse/config/control');
  client.subscribe('greenhouse/scenario/control');

  publishReadings(client);
  setInterval(() => publishReadings(client), INTERVAL_MS);
  setInterval(async () => { await fetchZones(); await fetchControls(); }, CONFIG_POLL_MS);
});

client.on('message', (topic, payload) => {
  if (topic.includes('/actuator/') && topic.endsWith('/command')) handleActuatorCommand(topic, payload);
  else if (topic === 'greenhouse/config/zones') handleZoneConfig(payload);
  else if (topic === 'greenhouse/config/control') handleControlConfig(payload);
  else if (topic === 'greenhouse/scenario/control') handleScenarioControl(payload);
});

client.on('error', (err) => console.error('MQTT error:', err.message));
client.on('reconnect', () => console.log('Reconnecting...'));
