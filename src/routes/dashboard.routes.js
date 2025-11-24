const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const checkAuth = require('../middleware/checkAuth');

router.use(checkAuth);
router.get('/by-category', dashboardController.byCategory);
router.get('/monthly', dashboardController.monthlyTotals);

module.exports = router;
