const express = require('express');
const scenarioService = require('../services/scenarioService');
const zoneRegistry = require('../services/zoneRegistryService');

const router = express.Router();

router.get('/', (_req, res) => {
  res.json({ scenarios: scenarioService.getScenarios() });
});

router.get('/active', (_req, res) => {
  res.json({ active: scenarioService.getActiveScenarios() });
});

router.post('/:id/trigger', async (req, res, next) => {
  try {
    const { zoneId } = req.body;
    if (zoneId && zoneId !== '*') {
      const zone = await zoneRegistry.getZoneById(zoneId);
      if (!zone) return res.status(404).json({ error: 'Zone not found' });
    }
    const result = await scenarioService.triggerScenario(req.params.id, zoneId || '*');
    res.json(result);
  } catch (err) { next(err); }
});

router.post('/:id/stop', (req, res) => {
  scenarioService.stopScenario(req.params.id, req.body.zoneId || '*');
  res.json({ stopped: req.params.id });
});

router.post('/stop-all', (_req, res) => {
  scenarioService.stopAllScenarios();
  res.json({ stopped: true });
});

module.exports = router;
