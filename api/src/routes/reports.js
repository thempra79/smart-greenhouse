const express = require('express');
const reportService = require('../services/reportService');

const router = express.Router();

router.get('/daily', async (req, res) => {
  try {
    const date = req.query.date ? new Date(req.query.date) : new Date();
    const report = await reportService.generateDailyReport(date);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/weekly', async (_req, res) => {
  try {
    const report = await reportService.generateWeeklyReport();
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
