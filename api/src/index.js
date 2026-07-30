require('dotenv').config();

const express = require('express');
const path = require('path');
const mqttService = require('./mqtt');
const alertService = require('./alerts');
const { requestLogger } = require('./middleware/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const sensorsRouter = require('./routes/sensors');
const alertsRouter = require('./routes/alerts');
const thresholdsRouter = require('./routes/thresholds');
const actuatorsRouter = require('./routes/actuators');
const automationRouter = require('./routes/automation');
const statisticsRouter = require('./routes/statistics');
const reportsRouter = require('./routes/reports');
const exportRouter = require('./routes/export');
const devicesRouter = require('./routes/devices');
const systemRouter = require('./routes/system');
const websocket = require('./websocket');

const API_PORT = Number(process.env.API_PORT || 3000);
const WS_PORT = Number(process.env.WS_PORT || 3002);

const app = express();
const mqttClient = mqttService.initMqtt();
app.locals.mqttClient = mqttClient;

app.use(requestLogger);
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/health', async (_req, res) => {
  const influx = require('./influx');
  const redisStore = require('./services/redisStore');
  res.json({
    status: 'ok',
    services: {
      api: true,
      mqtt: mqttClient.isConnected(),
      influxdb: await influx.checkConnection(),
      redis: await redisStore.checkConnection(),
    },
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/zones', sensorsRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/thresholds', thresholdsRouter);
app.use('/api/actuators', actuatorsRouter);
app.use('/api/automation', automationRouter);
app.use('/api/statistics', statisticsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/export', exportRouter);
app.use('/api/devices', devicesRouter);
app.use('/api/scenarios', require('./routes/scenarios'));
app.use('/api/search', require('./routes/search'));
app.use('/api/system', systemRouter);

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

websocket.initWebSocket(WS_PORT);

app.listen(API_PORT, () => {
  console.log(`GreenhousePulse API v2.0 running on http://localhost:${API_PORT}`);
  console.log(`WebSocket live stream on ws://localhost:${WS_PORT}/live`);
});
