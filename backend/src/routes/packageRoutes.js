const express = require('express');
const router = express.Router();
const packageController = require('../controllers/packageController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Public routes
router.get('/active', packageController.getActivePackages);

// Admin only routes
router.get('/', verifyToken, authorizeRoles('admin'), packageController.getAllPackages);
router.post('/', verifyToken, authorizeRoles('admin'), packageController.createPackage);
router.put('/:id', verifyToken, authorizeRoles('admin'), packageController.updatePackage);
router.delete('/:id', verifyToken, authorizeRoles('admin'), packageController.deletePackage);

module.exports = router;

