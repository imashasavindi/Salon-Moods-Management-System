const express = require('express');
const router = express.Router();
const staffController = require('../controllers/staffController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Public route for booking
router.get('/stylists/public', staffController.getPublicStylists);

// All other staff routes require admin access
router.use(verifyToken, authorizeRoles('admin'));

// Staff CRUD
router.get('/', staffController.getAllStaff);
router.post('/', staffController.createStaff);
router.put('/:id', staffController.updateStaff);
router.delete('/:id', staffController.deleteStaff);

// Staff Working Hours
router.get('/:id/working-hours', staffController.getWorkingHours);
router.put('/:id/working-hours', staffController.updateWorkingHours);

// Reset Staff Password
router.put('/:id/reset-password', staffController.resetStaffPassword);

module.exports = router;
