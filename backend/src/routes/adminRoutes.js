const express = require('express');
const { body } = require('express-validator');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/overview', adminController.getAdminOverview);
router.get('/users', adminController.getUsers);
router.patch(
  '/users/:id',
  [
    body('isActive').optional().isBoolean(),
    body('role').optional().isIn(['user', 'admin']),
    validate,
  ],
  adminController.updateUserStatusOrRole
);
router.get('/projects', adminController.getAllProjects);
router.get('/logs', adminController.getSystemLogs);
router.get('/datasets', adminController.getDatasetsAdmin);

module.exports = router;
