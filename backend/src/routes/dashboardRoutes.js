const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Admin & Receptionist Dashboard Route
router.get('/admin', verifyToken, authorizeRoles('admin', 'receptionist'), dashboardController.getAdminDashboardStats);

// Stylist Dashboard Route
router.get('/stylist/schedule', verifyToken, authorizeRoles('stylist'), dashboardController.getStylistSchedule);

// Shared Route to complete an appointment (Admin, Receptionist, or Stylist)
router.patch('/appointments/:id/complete', verifyToken, authorizeRoles('admin', 'receptionist', 'stylist'), dashboardController.completeAppointment);

// Admin / Receptionist / Stylist Route to update appointment status
router.patch('/appointments/:id/status', verifyToken, authorizeRoles('admin', 'receptionist', 'stylist'), dashboardController.updateAppointmentStatus);

// Staff Schedule Overview (Admin/Receptionist) - all stylists' weekly hours
router.get('/staff-schedules', verifyToken, authorizeRoles('admin', 'receptionist'), dashboardController.getStaffScheduleOverview);

// Staff Workload Stats (Admin/Receptionist) - appointments per stylist
router.get('/staff-workload', verifyToken, authorizeRoles('admin', 'receptionist'), dashboardController.getStaffWorkloadStats);

module.exports = router;
