const express = require('express');
const { body } = require('express-validator');
const sentimentController = require('../controllers/sentimentController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/analyze',
  [
    body('text').optional().isString().isLength({ min: 1, max: 5000 }),
    body('projectId').optional().isMongoId(),
    body('targetAspects').optional().isArray(),
    validate,
  ],
  sentimentController.analyzeSentiment
);

module.exports = router;
