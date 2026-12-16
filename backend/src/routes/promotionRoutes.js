const express = require('express');
const router = express.Router();
const promotionController = require('../controllers/promotionController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Public routes
router.get('/active', promotionController.getActivePromotions);
router.get('/validate/:code', promotionController.validatePromoCode);

// Admin only routes
router.get('/', verifyToken, authorizeRoles('admin'), promotionController.getAllPromotions);
router.post('/', verifyToken, authorizeRoles('admin'), promotionController.createPromotion);
router.put('/:id', verifyToken, authorizeRoles('admin'), promotionController.updatePromotion);
router.delete('/:id', verifyToken, authorizeRoles('admin'), promotionController.deletePromotion);

module.exports = router;

