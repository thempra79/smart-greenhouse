const express = require('express');
const searchService = require('../services/searchService');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await searchService.search(req.query.q, { limit: req.query.limit });
    res.json(result);
  } catch (err) { next(err); }
});

router.get('/zones', async (req, res, next) => {
  try {
    res.json(await searchService.filterZones(req.query));
  } catch (err) { next(err); }
});

router.get('/alerts', async (req, res, next) => {
  try {
    res.json(await searchService.filterAlerts(req.query));
  } catch (err) { next(err); }
});

router.get('/devices', async (req, res, next) => {
  try {
    res.json(searchService.filterDevices(req.query));
  } catch (err) { next(err); }
});

module.exports = router;
