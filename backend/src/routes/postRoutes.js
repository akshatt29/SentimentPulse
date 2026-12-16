const express = require('express');
const dataController = require('../controllers/dataController');
const { protect } = require('../middleware/auth');
const { requireProjectAccess } = require('../middleware/projectOwnership');

const router = express.Router();

router.use(protect);
router.get('/:projectId', requireProjectAccess, dataController.getPostsByProject);

module.exports = router;
