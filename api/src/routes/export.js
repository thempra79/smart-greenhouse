const express = require('express');
const influx = require('../influx');
const zoneRegistry = require('../services/zoneRegistryService');
const { METRICS } = require('../config/metrics');

const router = express.Router();

router.get('/csv/:zone/:metric', async (req, res) => {
  const { zone, metric } = req.params;
  if (!(await zoneRegistry.getZoneById(zone))) return res.status(404).json({ error: 'Zone not found' });
  if (!METRICS[metric]) return res.status(400).json({ error: 'Unknown metric' });

  try {
    const history = await influx.queryHistory(zone, metric, req.query.from || '-24h', req.query.to);
    const csv = ['time,value', ...history.map((r) => `${r.time},${r.value}`)].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${zone}_${metric}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/json/:zone', async (req, res) => {
  if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });

  try {
    const metrics = Object.keys(METRICS);
    const history = await influx.queryMultiMetricHistory(req.params.zone, metrics, req.query.from || '-24h');
    res.json({ zone: req.params.zone, history, exportedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
