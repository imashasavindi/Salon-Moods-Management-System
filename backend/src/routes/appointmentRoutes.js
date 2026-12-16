const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointmentController');
const { verifyToken } = require('../middleware/authMiddleware');

// Public/Open route to check availability (no login required to just see slots)
router.get('/availability', appointmentController.getAvailability);

// Protected routes (Customer or Admin)
router.post('/', verifyToken, appointmentController.createAppointment);
router.get('/my-appointments', verifyToken, appointmentController.getCustomerAppointments);
router.patch('/:id/reschedule', verifyToken, appointmentController.rescheduleAppointment);
router.patch('/:id/cancel', verifyToken, appointmentController.cancelAppointment);

module.exports = router;
