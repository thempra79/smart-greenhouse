const { ACTUATOR_TYPES } = require('../config/actuators');
const redisStore = require('./redisStore');

const REDIS_KEY = 'greenhouse:actuators';
const commandLog = [];
const MAX_LOG = 200;

let mqttPublisher = null;
let stateUpdater = null;

function setMqttPublisher(publisher) {
  mqttPublisher = publisher;
}

function setStateUpdater(updater) {
  stateUpdater = updater;
}

async function loadStates() {
  return redisStore.hgetall(REDIS_KEY);
}

async function getActuatorState(zoneId, type) {
  const states = await loadStates();
  const key = `${zoneId}:${type}`;
  return states[key] || { state: ACTUATOR_TYPES[type]?.defaultState || 'off', lastChanged: null };
}

async function getZoneActuators(zoneId) {
  const states = await loadStates();
  const result = [];

  for (const [type, config] of Object.entries(ACTUATOR_TYPES)) {
    const key = `${zoneId}:${type}`;
    const saved = states[key];
    result.push({
      id: `${zoneId}-${type}`,
      zoneId,
      type,
      label: config.label,
      description: config.description,
      states: config.states,
      state: saved?.state || config.defaultState,
      lastChanged: saved?.lastChanged || null,
      mode: saved?.mode || 'manual',
    });
  }

  return result;
}

async function getAllActuators() {
  const { getAllZones } = require('./zoneRegistryService');
  const zones = await getAllZones();
  const all = [];
  for (const zone of zones) {
    const actuators = await getZoneActuators(zone.id);
    all.push(...actuators);
  }
  return all;
}

async function setActuatorState(zoneId, type, state, mode = 'manual') {
  if (!ACTUATOR_TYPES[type]) {
    const err = new Error(`Unknown actuator type: ${type}`);
    err.status = 400;
    throw err;
  }
  if (!ACTUATOR_TYPES[type].states.includes(state)) {
    const err = new Error(`Invalid state "${state}" for ${type}`);
    err.status = 400;
    throw err;
  }

  const now = new Date().toISOString();
  const key = `${zoneId}:${type}`;
  const record = { state, mode, lastChanged: now };

  await redisStore.hset(REDIS_KEY, key, record);

  const command = {
    zoneId,
    type,
    state,
    mode,
    timestamp: now,
  };

  commandLog.unshift(command);
  if (commandLog.length > MAX_LOG) commandLog.length = MAX_LOG;

  if (mqttPublisher) {
    const topic = `greenhouse/${zoneId}/actuator/${type}/command`;
    mqttPublisher(topic, JSON.stringify(command));
  }

  if (stateUpdater) {
    stateUpdater(zoneId, type, record);
  }

  return { ...command, id: `${zoneId}-${type}` };
}

function getCommandLog(limit = 50) {
  return commandLog.slice(0, limit);
}

async function setActuatorMode(zoneId, type, mode) {
  if (!['manual', 'auto'].includes(mode)) {
    const err = new Error('mode must be "manual" or "auto"');
    err.status = 400;
    throw err;
  }
  const current = await getActuatorState(zoneId, type);
  return setActuatorState(zoneId, type, current.state, mode);
}

async function bulkControl(action, zoneFilter = '*') {
  const { getAllZones } = require('./zoneRegistryService');
  const zones = await getAllZones();
  const targets = zoneFilter === '*' ? zones : zones.filter((z) => z.id === zoneFilter);
  const results = [];

  for (const zone of targets) {
    if (action === 'all_off') {
      for (const [type, config] of Object.entries(ACTUATOR_TYPES)) {
        const offState = type === 'shade_screen' ? 'open' : 'off';
        results.push(await setActuatorState(zone.id, type, offState, 'manual'));
      }
    } else if (action === 'irrigation_on') {
      results.push(await setActuatorState(zone.id, 'irrigation', 'on', 'manual'));
    } else if (action === 'ventilation_on') {
      results.push(await setActuatorState(zone.id, 'ventilation', 'on', 'manual'));
    } else if (action === 'all_auto') {
      for (const type of Object.keys(ACTUATOR_TYPES)) {
        results.push(await setActuatorMode(zone.id, type, 'auto'));
      }
    }
  }

  return { action, zoneFilter, count: results.length, results };
}

module.exports = {
  setMqttPublisher,
  setStateUpdater,
  getActuatorState,
  getZoneActuators,
  getAllActuators,
  setActuatorState,
  setActuatorMode,
  bulkControl,
  getCommandLog,
};
