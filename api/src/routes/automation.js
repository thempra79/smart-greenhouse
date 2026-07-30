const express = require('express');
const automationService = require('../services/automationService');

const router = express.Router();

router.get('/', async (_req, res) => {
  const rules = await automationService.getRules();
  res.json({ rules });
});

router.get('/history', (req, res) => {
  const limit = Number(req.query.limit) || 50;
  res.json({ history: automationService.getExecutionHistory(limit) });
});

router.get('/:id', async (req, res) => {
  const rule = await automationService.getRuleById(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule not found' });
  res.json(rule);
});

router.put('/:id', async (req, res) => {
  try {
    const rule = await automationService.updateRule(req.params.id, req.body);
    res.json(rule);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/:id/toggle', async (req, res) => {
  try {
    const rule = await automationService.toggleRule(req.params.id);
    res.json(rule);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
