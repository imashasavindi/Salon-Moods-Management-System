const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Public routes
router.get('/', serviceController.getAllServices);
router.get('/categories', serviceController.getServiceCategories);

// Admin Category routes
router.post('/categories', verifyToken, authorizeRoles('admin'), serviceController.createCategory);
router.put('/categories/:id', verifyToken, authorizeRoles('admin'), serviceController.updateCategory);
router.delete('/categories/:id', verifyToken, authorizeRoles('admin'), serviceController.deleteCategory);

// Admin Service routes
router.post('/', verifyToken, authorizeRoles('admin'), serviceController.createService);
router.put('/:id', verifyToken, authorizeRoles('admin'), serviceController.updateService);
router.delete('/:id', verifyToken, authorizeRoles('admin'), serviceController.deleteService);

module.exports = router;
