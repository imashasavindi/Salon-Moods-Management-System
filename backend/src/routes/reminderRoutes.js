const express = require('express');
const router = express.Router();
const reminderController = require('../controllers/reminderController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// All reminder endpoints require authentication
router.get('/', verifyToken, reminderController.getReminders);
router.get('/upcoming-banner', verifyToken, reminderController.getUpcomingBanner);
router.post('/:appointmentId/send', verifyToken, reminderController.sendReminder);
router.patch('/read-all', verifyToken, reminderController.markAllRead);
router.patch('/:id/read', verifyToken, reminderController.markAsRead);
router.delete('/:id', verifyToken, reminderController.deleteReminder);

// Admin-only: Send reminder for any appointment (bypasses customer ownership check)
router.get('/admin/overview', verifyToken, authorizeRoles('admin', 'receptionist'), reminderController.getAdminReminderOverview);
router.post('/admin/:appointmentId/send', verifyToken, authorizeRoles('admin', 'receptionist'), reminderController.adminSendReminder);

module.exports = router;
