const express = require('express');
const { body } = require('express-validator');
const alertController = require('../controllers/alertController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', alertController.getAlerts);

router.post(
  '/',
  [
    body('projectId').isMongoId().withMessage('Valid projectId is required'),
    body('type')
      .isIn(['negative_spike', 'trending_keyword', 'collection_error', 'report_ready'])
      .withMessage('Invalid alert type'),
    body('severity').optional().isIn(['info', 'warning', 'critical']),
    body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Title is required'),
    body('message').trim().isLength({ min: 2, max: 1000 }).withMessage('Message is required'),
    validate,
  ],
  alertController.createManualOrRuleAlert
);

router.patch('/read-all', alertController.markAllRead);
router.patch('/:id/read', alertController.markAlertRead);
router.delete('/:id', alertController.deleteAlert);

module.exports = router;
