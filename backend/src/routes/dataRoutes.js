const express = require('express');
const { body } = require('express-validator');
const dataController = require('../controllers/dataController');
const { protect } = require('../middleware/auth');
const { csvUpload } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/datasets', dataController.getDemoDatasets);

router.post(
  '/collect',
  [
    body('projectId').isMongoId().withMessage('Valid projectId is required'),
    body('sources').optional().isArray(),
    body('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  dataController.collectData
);

router.post('/upload-csv', csvUpload.single('file'), dataController.uploadCsv);

router.post(
  '/manual',
  [
    body('projectId').isMongoId().withMessage('Valid projectId is required'),
    body('entries')
      .isArray({ min: 1, max: 50 })
      .withMessage('entries must be an array of 1-50 items'),
    body('entries.*.text')
      .trim()
      .isLength({ min: 2, max: 5000 })
      .withMessage('Each entry text must be 2-5000 characters'),
    validate,
  ],
  dataController.ingestManual
);

module.exports = router;
