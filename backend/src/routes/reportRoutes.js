const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Executive Revenue Overview & Ledgers (Admin protected)
router.get('/overview', verifyToken, authorizeRoles('admin'), reportController.getRevenueOverview);

// Generate Custom Fiscal Statement / Report Data
router.get('/generate', verifyToken, authorizeRoles('admin'), reportController.generateReport);

module.exports = router;
