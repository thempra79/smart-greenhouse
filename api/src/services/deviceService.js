const { getAllZones, getZoneById, initZones } = require('./zoneRegistryService');
const { METRICS } = require('../config/metrics');
const { getAllActuatorTypes } = require('../config/actuators');

const deviceRegistry = new Map();
const heartbeatTimeout = 30000;
let staleCheckStarted = false;

function registerDevice(device) {
  deviceRegistry.set(device.id, {
    ...device,
    lastSeen: new Date().toISOString(),
    status: 'online',
  });
}

function registerZoneDevices(zoneId, zoneName) {
  for (const metric of Object.keys(METRICS)) {
    registerDevice({
      id: `sensor-${zoneId}-${metric}`,
      type: 'sensor',
      zoneId,
      metric,
      label: `${METRICS[metric].label} (${zoneName})`,
    });
  }
  for (const actuator of getAllActuatorTypes()) {
    registerDevice({
      id: `actuator-${zoneId}-${actuator.type}`,
      type: 'actuator',
      zoneId,
      actuatorType: actuator.type,
      label: `${actuator.label} (${zoneName})`,
    });
  }
}

function unregisterZoneDevices(zoneId) {
  for (const [id, device] of deviceRegistry.entries()) {
    if (device.zoneId === zoneId) deviceRegistry.delete(id);
  }
}

async function rebuildRegistry(zones) {
  deviceRegistry.clear();
  for (const zone of zones) {
    if (zone.active !== false) registerZoneDevices(zone.id, zone.name);
  }
}

function updateHeartbeat(deviceId) {
  const device = deviceRegistry.get(deviceId);
  if (device) {
    device.lastSeen = new Date().toISOString();
    device.status = 'online';
  }
}

function checkStaleDevices() {
  const now = Date.now();
  for (const device of deviceRegistry.values()) {
    const lastSeen = new Date(device.lastSeen).getTime();
    if (now - lastSeen > heartbeatTimeout) device.status = 'offline';
  }
}

async function initDeviceRegistry() {
  const zones = await initZones();
  await rebuildRegistry(zones);
  if (!staleCheckStarted) {
    setInterval(checkStaleDevices, 10000);
    staleCheckStarted = true;
  }
}

function getAllDevices() {
  checkStaleDevices();
  return [...deviceRegistry.values()];
}

function getDevicesByZone(zoneId) {
  return getAllDevices().filter((d) => d.zoneId === zoneId);
}

function getDevicesByType(type) {
  return getAllDevices().filter((d) => d.type === type);
}

function getDeviceStats() {
  const devices = getAllDevices();
  return {
    total: devices.length,
    online: devices.filter((d) => d.status === 'online').length,
    offline: devices.filter((d) => d.status === 'offline').length,
    sensors: devices.filter((d) => d.type === 'sensor').length,
    actuators: devices.filter((d) => d.type === 'actuator').length,
  };
}

function markSensorReading(zoneId, metric) {
  updateHeartbeat(`sensor-${zoneId}-${metric}`);
}

module.exports = {
  initDeviceRegistry,
  registerZoneDevices,
  unregisterZoneDevices,
  rebuildRegistry,
  getAllDevices,
  getDevicesByZone,
  getDevicesByType,
  getDeviceStats,
  markSensorReading,
  updateHeartbeat,
};
