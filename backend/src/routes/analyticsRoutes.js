const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');
const { requireProjectAccess } = require('../middleware/projectOwnership');

const router = express.Router();

router.use(protect);

// Specific sub-routes first before /:projectId
router.get('/trends/:projectId', requireProjectAccess, analyticsController.getTrends);
router.get('/keywords/:projectId', requireProjectAccess, analyticsController.getKeywords);
router.get('/:projectId', requireProjectAccess, analyticsController.getOverviewAnalytics);

module.exports = router;
