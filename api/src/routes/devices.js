const express = require('express');
const deviceService = require('../services/deviceService');
const zoneRegistry = require('../services/zoneRegistryService');

const router = express.Router();

router.get('/', (_req, res) => {
  res.json({ devices: deviceService.getAllDevices(), stats: deviceService.getDeviceStats() });
});

router.get('/stats', (_req, res) => {
  res.json(deviceService.getDeviceStats());
});

router.get('/zone/:zoneId', async (req, res, next) => {
  try {
    const zone = await zoneRegistry.getZoneById(req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });
    res.json({ devices: deviceService.getDevicesByZone(req.params.zoneId) });
  } catch (err) { next(err); }
});

router.get('/type/:type', (req, res) => {
  const valid = ['sensor', 'actuator'];
  if (!valid.includes(req.params.type)) return res.status(400).json({ error: 'Invalid type' });
  res.json({ devices: deviceService.getDevicesByType(req.params.type) });
});

module.exports = router;
