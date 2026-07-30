const express = require('express');
const { APP_NAME, APP_VERSION } = require('../config');
const influx = require('../influx');
const redisStore = require('../services/redisStore');
const websocket = require('../websocket');
const alertService = require('../alerts');

const router = express.Router();

function buildSystemInfo(mqttClient) {
  return {
    app: APP_NAME,
    version: APP_VERSION,
    node: process.version,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString(),
    services: {
      mqtt: mqttClient?.isConnected?.() || false,
      influxdb: null,
      redis: null,
      websocketClients: websocket.getClientCount(),
    },
    alerts: alertService.getAlertStats(),
  };
}

router.get('/info', async (req, res) => {
  const info = buildSystemInfo(req.app.locals.mqttClient);
  info.services.influxdb = await influx.checkConnection();
  info.services.redis = await redisStore.checkConnection();
  res.json(info);
});

router.get('/health', async (req, res) => {
  const mqtt = req.app.locals.mqttClient?.isConnected?.() || false;
  const influxOk = await influx.checkConnection();
  const redisOk = await redisStore.checkConnection();

  const healthy = mqtt && influxOk && redisOk;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    services: { mqtt, influxdb: influxOk, redis: redisOk, api: true },
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
