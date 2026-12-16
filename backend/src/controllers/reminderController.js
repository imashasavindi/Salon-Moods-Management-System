const reminderService = require('../services/reminderService');
const db = require('../config/db');

// Get all reminders/notifications for logged in customer
const getReminders = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await reminderService.getCustomerReminders(userId);
    res.json(data);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ message: 'Error fetching reminders' });
  }
};

// Get closest upcoming appointment reminder banner
const getUpcomingBanner = async (req, res) => {
  try {
    const userId = req.user.id;
    const bannerData = await reminderService.getUpcomingReminderBanner(userId);
    res.json(bannerData || { active: false });
  } catch (error) {
    console.error('Error fetching upcoming reminder banner:', error);
    res.status(500).json({ message: 'Error fetching reminder banner' });
  }
};

// Send or trigger an instant reminder (email, SMS, or in-app) - Customer version
const sendReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { appointmentId } = req.params;
    const { channel = 'email' } = req.body;

    const result = await reminderService.sendManualReminder(appointmentId, userId, channel);
    res.json(result);
  } catch (error) {
    console.error('Error sending reminder:', error);
    res.status(400).json({ message: error.message || 'Error sending appointment reminder' });
  }
};

// Admin: Send a reminder for any appointment (bypasses customer_id check)
const adminSendReminder = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { channel = 'email' } = req.body;

    const result = await reminderService.sendAdminReminder(appointmentId, channel);
    res.json(result);
  } catch (error) {
    console.error('Error sending admin reminder:', error);
    res.status(400).json({ message: error.message || 'Error sending appointment reminder' });
  }
};

// Admin: Get all upcoming appointments with reminder status for dashboard view
const getAdminReminderOverview = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT a.id, a.appointment_date, a.start_time, a.end_time, a.status, a.reminder_sent, a.reminder_sent_at,
              u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
              s.name as service_name, s.duration_minutes,
              st.name as stylist_name
       FROM appointments a
       JOIN users u ON a.customer_id = u.id
       JOIN services s ON a.service_id = s.id
       JOIN staff st ON a.stylist_id = st.id
       WHERE a.status IN ('confirmed', 'pending')
         AND a.appointment_date >= CURDATE()
       ORDER BY a.appointment_date ASC, a.start_time ASC
       LIMIT 100`
    );
    res.json({ appointments: rows });
  } catch (error) {
    console.error('Error fetching admin reminder overview:', error);
    res.status(500).json({ message: 'Error fetching reminder overview' });
  }
};

// Mark single reminder as read
const markAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updated = await reminderService.markReminderAsRead(id, userId);
    res.json({ success: updated, message: 'Reminder marked as read' });
  } catch (error) {
    console.error('Error marking reminder as read:', error);
    res.status(500).json({ message: 'Error updating reminder' });
  }
};

// Mark all reminders as read
const markAllRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const affected = await reminderService.markAllRemindersAsRead(userId);
    res.json({ success: true, count: affected, message: 'All reminders marked as read' });
  } catch (error) {
    console.error('Error marking all reminders as read:', error);
    res.status(500).json({ message: 'Error updating reminders' });
  }
};

// Delete a reminder
const deleteReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const deleted = await reminderService.deleteReminder(id, userId);
    res.json({ success: deleted, message: 'Reminder deleted' });
  } catch (error) {
    console.error('Error deleting reminder:', error);
    res.status(500).json({ message: 'Error deleting reminder' });
  }
};

module.exports = {
  getReminders,
  getUpcomingBanner,
  sendReminder,
  adminSendReminder,
  getAdminReminderOverview,
  markAsRead,
  markAllRead,
  deleteReminder
};
