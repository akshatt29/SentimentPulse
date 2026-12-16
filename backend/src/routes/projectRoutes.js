const express = require('express');
const { body } = require('express-validator');
const projectController = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { requireProjectAccess } = require('../middleware/projectOwnership');
const validate = require('../middleware/validate');

const router = express.Router();

const VALID_SOURCES = ['x', 'meta', 'youtube', 'csv', 'manual', 'demo'];

const projectValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Project name must be 2-120 characters'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('keywords').optional().isArray().withMessage('keywords must be an array'),
  body('hashtags').optional().isArray().withMessage('hashtags must be an array'),
  body('brands').optional().isArray().withMessage('brands must be an array'),
  body('products').optional().isArray().withMessage('products must be an array'),
  body('sources')
    .optional()
    .isArray()
    .custom((arr) => arr.every((s) => VALID_SOURCES.includes(s)))
    .withMessage(`sources must be a subset of: ${VALID_SOURCES.join(', ')}`),
  body('collectionIntervalMinutes')
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage('collectionIntervalMinutes must be between 1 and 1440'),
  body('status')
    .optional()
    .isIn(['active', 'paused', 'archived'])
    .withMessage('Invalid project status'),
  validate,
];

router.use(protect);

router.post(
  '/',
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Project name is required (2-120 characters)'),
    ...projectValidation,
  ],
  projectController.createProject
);

router.get('/', projectController.getProjects);
router.get('/:id', requireProjectAccess, projectController.getProjectById);
router.put('/:id', requireProjectAccess, projectValidation, projectController.updateProject);
router.delete('/:id', requireProjectAccess, projectController.deleteProject);

module.exports = router;
