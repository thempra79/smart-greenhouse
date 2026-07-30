const express = require('express');
const zoneService = require('../services/zoneService');
const zoneRegistry = require('../services/zoneRegistryService');
const thresholdService = require('../services/thresholdService');
const influx = require('../influx');
const { getMetricList } = require('../config/metrics');

const router = express.Router();

router.get('/overview', async (_req, res, next) => {
  try {
    res.json(await zoneService.getGreenhouseOverview());
  } catch (err) { next(err); }
});

router.get('/metrics', (_req, res) => {
  res.json({ metrics: getMetricList() });
});

router.get('/crops', (_req, res) => {
  res.json({ crops: zoneRegistry.getCropOptions() });
});

router.get('/control/all', async (_req, res, next) => {
  try {
    const zoneControlService = require('../services/zoneControlService');
    res.json({ controls: await zoneControlService.getAllControls() });
  } catch (err) { next(err); }
});

router.get('/manual/all', async (_req, res, next) => {
  try {
    const zoneControlService = require('../services/zoneControlService');
    const controls = await zoneControlService.getAllControls();
    const configs = {};
    for (const [id, c] of Object.entries(controls)) {
      configs[id] = { enabled: c.mode === 'manual', values: c.values, updatedAt: c.updatedAt };
    }
    res.json({ configs });
  } catch (err) { next(err); }
});

router.get('/', async (_req, res, next) => {
  try {
    res.json({ zones: await zoneService.getAllZoneSummaries() });
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { thresholds, ...zoneData } = req.body;
    const zone = await zoneRegistry.createZone(zoneData);
    if (thresholds && typeof thresholds === 'object') {
      await thresholdService.setZoneThresholds(zone.id, thresholds);
    }
    res.status(201).json(zone);
  } catch (err) { next(err); }
});

router.post('/reset', async (_req, res, next) => {
  try {
    const zones = await zoneRegistry.resetZones();
    res.json({ zones });
  } catch (err) { next(err); }
});

router.get('/:zone', async (req, res, next) => {
  try {
    const detail = await zoneService.getZoneDetail(req.params.zone);
    if (!detail) return res.status(404).json({ error: 'Zone not found' });
    res.json(detail);
  } catch (err) { next(err); }
});

router.put('/:zone', async (req, res, next) => {
  try {
    const zone = await zoneRegistry.updateZone(req.params.zone, req.body);
    res.json(zone);
  } catch (err) { next(err); }
});

router.delete('/:zone', async (req, res, next) => {
  try {
    const zone = await zoneRegistry.deleteZone(req.params.zone);
    res.json({ deleted: zone });
  } catch (err) { next(err); }
});

router.get('/:zone/control', async (req, res, next) => {
  try {
    if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });
    const zoneControlService = require('../services/zoneControlService');
    res.json(await zoneControlService.getControl(req.params.zone));
  } catch (err) { next(err); }
});

router.put('/:zone/control', async (req, res, next) => {
  try {
    if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });
    const zoneControlService = require('../services/zoneControlService');
    res.json(await zoneControlService.setControl(req.params.zone, req.body));
  } catch (err) { next(err); }
});

router.get('/:zone/manual', async (req, res, next) => {
  try {
    if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });
    const zoneControlService = require('../services/zoneControlService');
    const c = await zoneControlService.getControl(req.params.zone);
    res.json({ zoneId: c.zoneId, enabled: c.mode === 'manual', values: c.values, updatedAt: c.updatedAt });
  } catch (err) { next(err); }
});

router.put('/:zone/manual', async (req, res, next) => {
  try {
    if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });
    const zoneControlService = require('../services/zoneControlService');
    const body = { mode: req.body.enabled ? 'manual' : 'auto', values: req.body.values };
    const c = await zoneControlService.setControl(req.params.zone, body);
    res.json({ zoneId: c.zoneId, enabled: c.mode === 'manual', values: c.values, updatedAt: c.updatedAt });
  } catch (err) { next(err); }
});

router.post('/:zone/manual/disable', async (req, res, next) => {
  try {
    const zoneControlService = require('../services/zoneControlService');
    res.json(await zoneControlService.setControl(req.params.zone, { mode: 'auto', health: 100 }));
  } catch (err) { next(err); }
});

router.post('/:zone/manual/defaults', async (req, res, next) => {
  try {
    if (!(await zoneRegistry.getZoneById(req.params.zone))) return res.status(404).json({ error: 'Zone not found' });
    const zoneControlService = require('../services/zoneControlService');
    const values = await zoneControlService.buildDefaultsFromThresholds(req.params.zone);
    res.json(await zoneControlService.setControl(req.params.zone, { values }));
  } catch (err) { next(err); }
});

router.get('/:zone/thresholds', async (req, res, next) => {
  try {
    const zone = await zoneRegistry.getZoneById(req.params.zone);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });
    const thresholds = await thresholdService.getAllZoneThresholds(req.params.zone);
    const global = await thresholdService.getGlobalThresholds();
    res.json({ zoneId: req.params.zone, thresholds, global });
  } catch (err) { next(err); }
});

router.put('/:zone/thresholds', async (req, res, next) => {
  try {
    const zone = await zoneRegistry.getZoneById(req.params.zone);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });
    const thresholds = await thresholdService.setZoneThresholds(req.params.zone, req.body.thresholds);
    res.json({ zoneId: req.params.zone, thresholds });
  } catch (err) { next(err); }
});

router.post('/:zone/thresholds/reset', async (req, res, next) => {
  try {
    const thresholds = await thresholdService.resetZoneThresholds(req.params.zone);
    res.json({ zoneId: req.params.zone, thresholds });
  } catch (err) { next(err); }
});

router.get('/:zone/history', async (req, res, next) => {
  const { zone } = req.params;
  const { metric, from, to, metrics } = req.query;

  try {
    const exists = await zoneRegistry.getZoneById(zone);
    if (!exists) return res.status(404).json({ error: 'Zone not found' });

    if (metrics) {
      const history = await influx.queryMultiMetricHistory(zone, metrics.split(','), from || '-6h');
      return res.json({ zone, history });
    }
    if (!metric) return res.status(400).json({ error: 'metric or metrics parameter required' });

    const history = await influx.queryHistory(zone, metric, from, to);
    res.json({ zone, metric, history });
  } catch (err) { next(err); }
});

module.exports = router;
