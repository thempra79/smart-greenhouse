const express = require('express');
const alertService = require('../alerts');
const influx = require('../influx');

const router = express.Router();

router.get('/stats', (_req, res) => {
  res.json(alertService.getAlertStats());
});

router.get('/', async (req, res) => {
  const { severity, limit } = req.query;
  const maxLimit = Number(limit) || 20;

  try {
    const memoryAlerts = alertService.getRecentAlerts(maxLimit, severity || null);
    if (memoryAlerts.length > 0) {
      return res.json({ alerts: memoryAlerts, source: 'memory' });
    }
    const dbAlerts = await influx.queryRecentAlerts(maxLimit);
    res.json({ alerts: dbAlerts, source: 'influxdb' });
  } catch {
    res.json({ alerts: alertService.getRecentAlerts(maxLimit), source: 'memory' });
  }
});

router.post('/:alertId/acknowledge', async (req, res) => {
  try {
    const alert = await alertService.acknowledgeAlert(req.params.alertId);
    res.json({ alert });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
