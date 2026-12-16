const express = require('express');
const { body } = require('express-validator');
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');
const { requireProjectAccess } = require('../middleware/projectOwnership');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

// Specific file operations before /:projectId
router.get('/download/:reportId', reportController.downloadReport);
router.delete('/file/:reportId', reportController.deleteReport);

router.get('/:projectId', requireProjectAccess, reportController.getProjectReports);
router.post(
  '/:projectId',
  requireProjectAccess,
  [
    body('format').optional().isIn(['pdf', 'csv']).withMessage('Format must be pdf or csv'),
    body('title').optional().trim().isLength({ min: 2, max: 160 }),
    validate,
  ],
  reportController.createReport
);

module.exports = router;
