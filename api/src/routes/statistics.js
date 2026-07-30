const express = require('express');
const statisticsService = require('../services/statisticsService');
const zoneRegistry = require('../services/zoneRegistryService');
const { METRICS } = require('../config/metrics');

const router = express.Router();

router.get('/greenhouse', async (req, res) => {
  const period = req.query.period || '-24h';
  try {
    const stats = await statisticsService.getGreenhouseStats(period);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/compare/:metric', async (req, res) => {
  const { metric } = req.params;
  if (!METRICS[metric]) return res.status(400).json({ error: 'Unknown metric' });

  try {
    const comparison = await statisticsService.getMetricComparison(metric, req.query.period || '-24h');
    res.json(comparison);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:zone', async (req, res) => {
  if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });

  try {
    const stats = await statisticsService.getZoneStats(req.params.zone, req.query.period || '-24h');
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:zone/:metric/hourly', async (req, res) => {
  const { zone, metric } = req.params;
  if (!(await zoneRegistry.getZoneById(zone))) return res.status(404).json({ error: 'Zone not found' });
  if (!METRICS[metric]) return res.status(400).json({ error: 'Unknown metric' });

  try {
    const data = await statisticsService.getHourlyAverages(zone, metric, req.query.period || '-24h');
    res.json({ zone, metric, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
