const mqtt = require('mqtt');
const Queue = require('bull');
const influx = require('./influx');
const alertService = require('./alerts');
const websocket = require('./websocket');
const zoneService = require('./services/zoneService');
const zoneRegistry = require('./services/zoneRegistryService');
const thresholdService = require('./services/thresholdService');
const scenarioService = require('./services/scenarioService');
const actuatorService = require('./services/actuatorService');
const automationService = require('./services/automationService');
const deviceService = require('./services/deviceService');

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const zoneState = new Map();
let mqttClient = null;
let mqttConnected = false;
let alertQueue = null;

function getZoneStateMap() {
  const result = {};
  for (const [zoneId, state] of zoneState.entries()) {
    result[zoneId] = { ...state };
  }
  return result;
}

function getZoneState() {
  const zones = {};
  for (const [zoneId, state] of zoneState.entries()) {
    zones[zoneId] = { metrics: { ...state.metrics }, actuators: { ...state.actuators } };
  }
  return zones;
}

async function updateZoneState(reading) {
  if (!zoneState.has(reading.zone)) {
    zoneState.set(reading.zone, { metrics: {}, actuators: {}, lastUpdate: null });
  }
  const state = zoneState.get(reading.zone);
  const range = await thresholdService.getEffectiveThreshold(reading.metric, reading.zone);
  state.metrics[reading.metric] = {
    value: reading.value,
    unit: reading.unit,
    timestamp: reading.timestamp,
    status: range ? alertService.getStatus(reading.value, range) : 'green',
  };
  state.lastUpdate = reading.timestamp;
}

function updateActuatorState(zoneId, type, record) {
  if (!zoneState.has(zoneId)) {
    zoneState.set(zoneId, { metrics: {}, actuators: {}, lastUpdate: null });
  }
  zoneState.get(zoneId).actuators[type] = record;
}

function publishMqtt(topic, payload) {
  if (mqttClient && mqttConnected) {
    mqttClient.publish(topic, payload, { qos: 1 });
  }
}

function initPublishers() {
  const zoneControlService = require('./services/zoneControlService');
  zoneRegistry.setConfigPublisher((payload) => publishMqtt('greenhouse/config/zones', payload));
  scenarioService.setScenarioPublisher((payload) => publishMqtt('greenhouse/scenario/control', payload));
  zoneControlService.setConfigPublisher((payload) => publishMqtt('greenhouse/config/control', payload));
}

function initAlertQueue() {
  alertQueue = new Queue('greenhouse-alerts', REDIS_URL);
  alertQueue.process(async (job) => {
    const alert = job.data;
    console.log(`[ALERT] ${alert.severity.toUpperCase()}: ${alert.message}`);
    influx.writeAlert(alert);
    await influx.flushWrites();
    websocket.broadcastAlert(alert);
    return alert;
  });
  alertQueue.on('failed', (_job, err) => console.error('Alert job failed:', err.message));
}

async function handleReading(reading) {
  await updateZoneState(reading);
  deviceService.markSensorReading(reading.zone, reading.metric);
  influx.writeSensorReading(reading);
  websocket.broadcastReading(reading);

  const alert = await alertService.checkReading(reading);
  if (alert && alertQueue) {
    await alertQueue.add(alert, { removeOnComplete: true, removeOnFail: 50 });
  }

  const automationRuns = await automationService.processReading(reading);
  for (const run of automationRuns) {
    websocket.broadcastAutomation(run);
  }
}

async function handleActuatorStatus(topic, payload) {
  try {
    const data = JSON.parse(payload.toString());
    const parts = topic.split('/');
    const zoneId = parts[1];
    const type = parts[3];

    updateActuatorState(zoneId, type, {
      state: data.state,
      mode: data.mode || 'auto',
      lastChanged: data.timestamp || new Date().toISOString(),
    });

    influx.writeActuatorEvent({ zoneId, type, state: data.state, mode: data.mode });
    deviceService.updateHeartbeat(`actuator-${zoneId}-${type}`);
    websocket.broadcastActuator({ zoneId, type, ...data });
  } catch (err) {
    console.error('Actuator status error:', err.message);
  }
}

function initMqtt() {
  initAlertQueue();
  initPublishers();
  zoneService.setZoneStateProvider(getZoneStateMap);
  actuatorService.setMqttPublisher(publishMqtt);
  actuatorService.setStateUpdater(updateActuatorState);
  automationService.initRules();
  deviceService.initDeviceRegistry().then(async () => {
    zoneRegistry.publishZoneConfig();
    const zoneControlService = require('./services/zoneControlService');
    await zoneControlService.publishAllControls();
  }).catch(console.error);

  mqttClient = mqtt.connect(BROKER_URL, { reconnectPeriod: 2000 });

  mqttClient.on('connect', () => {
    mqttConnected = true;
    const topics = [
      'greenhouse/+/temperature', 'greenhouse/+/humidity', 'greenhouse/+/light',
      'greenhouse/+/soil_moisture', 'greenhouse/+/co2', 'greenhouse/+/ph',
      'greenhouse/+/water_level', 'greenhouse/+/actuator/+/status', 'greenhouse/+/heartbeat',
    ];
    for (const topic of topics) {
      mqttClient.subscribe(topic, (err) => { if (err) console.error(`Subscribe ${topic}:`, err.message); });
    }
    console.log('MQTT connected');
    zoneRegistry.publishZoneConfig();
  });

  mqttClient.on('message', async (topic, buffer) => {
    try {
      if (topic.includes('/actuator/') && topic.endsWith('/status')) {
        await handleActuatorStatus(topic, buffer);
        return;
      }
      if (topic.endsWith('/heartbeat')) {
        deviceService.updateHeartbeat(JSON.parse(buffer.toString()).deviceId);
        return;
      }
      await handleReading(JSON.parse(buffer.toString()));
    } catch (err) {
      console.error('MQTT message error:', err.message);
    }
  });

  mqttClient.on('error', (err) => console.error('MQTT error:', err.message));
  mqttClient.on('close', () => { mqttConnected = false; });
  mqttClient.on('reconnect', () => console.log('MQTT reconnecting...'));

  setInterval(() => influx.flushWrites().catch(console.error), 5000);
  return { isConnected: () => mqttConnected };
}

module.exports = { initMqtt, getZoneState, getZoneStateMap, publishMqtt };
