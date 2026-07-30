const express = require('express');
const actuatorService = require('../services/actuatorService');
const zoneRegistry = require('../services/zoneRegistryService');

const router = express.Router();

router.get('/', async (_req, res) => {
  const actuators = await actuatorService.getAllActuators();
  res.json({ actuators });
});

router.get('/log', (req, res) => {
  const limit = Number(req.query.limit) || 50;
  res.json({ commands: actuatorService.getCommandLog(limit) });
});

router.get('/zone/:zoneId', async (req, res) => {
  if (!(await zoneRegistry.getZoneById(req.params.zoneId))) {
    return res.status(404).json({ error: 'Zone not found' });
  }
  const actuators = await actuatorService.getZoneActuators(req.params.zoneId);
  res.json({ zoneId: req.params.zoneId, actuators });
});

router.put('/zone/:zoneId/:type', async (req, res) => {
  const { zoneId, type } = req.params;
  const { state, mode } = req.body;

  if (!(await zoneRegistry.getZoneById(zoneId))) return res.status(404).json({ error: 'Zone not found' });
  if (!state && !mode) return res.status(400).json({ error: 'state or mode is required' });

  try {
    if (state) {
      const result = await actuatorService.setActuatorState(zoneId, type, state, mode || 'manual');
      return res.json(result);
    }
    const result = await actuatorService.setActuatorMode(zoneId, type, mode);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/bulk', async (req, res) => {
  const { action, zoneId } = req.body;
  const valid = ['all_off', 'irrigation_on', 'ventilation_on', 'all_auto'];
  if (!valid.includes(action)) {
    return res.status(400).json({ error: `action must be one of: ${valid.join(', ')}` });
  }
  if (zoneId && zoneId !== '*' && !(await zoneRegistry.getZoneById(zoneId))) {
    return res.status(404).json({ error: 'Zone not found' });
  }
  try {
    res.json(await actuatorService.bulkControl(action, zoneId || '*'));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
