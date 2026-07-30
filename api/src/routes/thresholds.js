const express = require('express');
const thresholdService = require('../services/thresholdService');
const { getMetricList } = require('../config/metrics');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json({
      thresholds: await thresholdService.getGlobalThresholds(),
      metrics: getMetricList(),
    });
  } catch (err) { next(err); }
});

router.put('/', async (req, res, next) => {
  try {
    const { thresholds } = req.body;
    if (!thresholds || typeof thresholds !== 'object') {
      return res.status(400).json({ error: 'thresholds object is required' });
    }
    const updated = await thresholdService.setGlobalThresholds(thresholds);
    res.json({ thresholds: updated });
  } catch (err) { next(err); }
});

router.post('/reset', async (_req, res, next) => {
  try {
    const { getDefaultThresholds } = require('../config/metrics');
    const defaults = getDefaultThresholds();
    await thresholdService.setGlobalThresholds(defaults);
    res.json({ thresholds: defaults });
  } catch (err) { next(err); }
});

module.exports = router;
