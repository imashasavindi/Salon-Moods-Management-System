const db = require('../config/db');

/**
 * Helper to format 24h time to 12h AM/PM
 */
const formatTime12 = (time24) => {
  if (!time24) return '';
  const [h, m] = time24.split(':');
  let hours = parseInt(h, 10);
  const period = hours >= 12 ? 'PM' : 'AM';
  if (hours === 0) hours = 12;
  else if (hours > 12) hours -= 12;
  return `${hours.toString().padStart(2, '0')}:${m} ${period}`;
};

/**
 * Helper to build Google Calendar URL
 */
const buildGoogleCalendarUrl = (appointment, service, stylist) => {
  try {
    const dateStr = typeof appointment.appointment_date === 'string'
      ? appointment.appointment_date.split('T')[0]
      : new Date(appointment.appointment_date).toISOString().split('T')[0];

    const [startH, startM] = (appointment.start_time || '09:00:00').split(':');
    const [endH, endM] = (appointment.end_time || '10:00:00').split(':');

    // Format YYYYMMDDTHHmmSS
    const cleanDate = dateStr.replace(/-/g, '');
    const startIso = `${cleanDate}T${startH.padStart(2, '0')}${startM.padStart(2, '0')}00`;
    const endIso = `${cleanDate}T${endH.padStart(2, '0')}${endM.padStart(2, '0')}00`;

    const title = encodeURIComponent(`Salon Moods: ${service.name} with ${stylist.name}`);
    const details = encodeURIComponent(
      `Appointment at Salon Moods Haute Coiffure & Aesthetic Atelier.\n\n` +
      `Service: ${service.name}\n` +
      `Artisan Stylist: ${stylist.name}\n` +
      `Duration: ${service.duration_minutes || 60} mins\n` +
      `Location: Manhattan Flagship Atelier (Suite 4)\n\n` +
      `Please arrive 10 minutes prior to your reserved session.`
    );
    const location = encodeURIComponent('Salon Moods Atelier, Manhattan Flagship (Suite 4)');

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startIso}/${endIso}&details=${details}&location=${location}`;
  } catch (err) {
    return 'https://calendar.google.com';
  }
};

/**
 * Automatically checks and creates reminder notifications for appointments happening in the next 48 hours
 */
const checkAndGenerateUpcomingReminders = async (userId) => {
  try {
    const [appointments] = await db.query(
      `SELECT a.id, a.customer_id, a.appointment_date, a.start_time, a.end_time, a.reminder_sent,
              u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
              s.name as service_name, s.duration_minutes,
              st.name as stylist_name
       FROM appointments a
       JOIN users u ON a.customer_id = u.id
       JOIN services s ON a.service_id = s.id
       JOIN staff st ON a.stylist_id = st.id
       WHERE a.customer_id = ?
         AND a.status IN ('confirmed', 'pending')
         AND a.appointment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)`,
      [userId]
    );

    for (const app of appointments) {
      // Check if notification already exists for this appointment
      const [existing] = await db.query(
        `SELECT id FROM notifications WHERE user_id = ? AND appointment_id = ? AND type = 'appointment_reminder'`,
        [userId, app.id]
      );

      if (existing.length === 0) {
        const appDate = typeof app.appointment_date === 'string'
          ? app.appointment_date.split('T')[0]
          : new Date(app.appointment_date).toISOString().split('T')[0];

        const formattedTime = formatTime12(app.start_time);
        const title = `⏰ Upcoming Appointment: ${app.service_name}`;
        const message = `Reminder: Your reserved session for "${app.service_name}" with ${app.stylist_name} is scheduled for ${appDate} at ${formattedTime}. Please arrive 10 minutes prior to your treatment.`;

        await db.query(
          `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
           VALUES (?, ?, 'appointment_reminder', ?, ?, 'in_app', FALSE)`,
          [userId, app.id, title, message]
        );

        await db.query(
          `UPDATE appointments SET reminder_sent = TRUE, reminder_sent_at = NOW() WHERE id = ?`,
          [app.id]
        );
      }
    }
  } catch (error) {
    console.error('Error generating upcoming reminders:', error);
  }
};

/**
 * Fetch all notifications / reminders for a user
 */
const getCustomerReminders = async (userId) => {
  // First, auto-generate any new upcoming reminders
  await checkAndGenerateUpcomingReminders(userId);

  const [notifications] = await db.query(
    `SELECT n.*,
            a.appointment_date, a.start_time, a.end_time, a.status as appointment_status,
            s.name as service_name, s.duration_minutes, s.price, s.image_url as service_image,
            st.name as stylist_name
     FROM notifications n
     LEFT JOIN appointments a ON n.appointment_id = a.id
     LEFT JOIN services s ON a.service_id = s.id
     LEFT JOIN staff st ON a.stylist_id = st.id
     WHERE n.user_id = ?
     ORDER BY n.created_at DESC
     LIMIT 50`,
    [userId]
  );

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const formattedReminders = notifications.map(item => {
    let googleCalUrl = null;
    if (item.appointment_date && item.service_name && item.stylist_name) {
      googleCalUrl = buildGoogleCalendarUrl(
        { appointment_date: item.appointment_date, start_time: item.start_time, end_time: item.end_time },
        { name: item.service_name, duration_minutes: item.duration_minutes },
        { name: item.stylist_name }
      );
    }

    return {
      id: item.id,
      user_id: item.user_id,
      appointment_id: item.appointment_id,
      type: item.type,
      title: item.title,
      message: item.message,
      channel: item.channel,
      is_read: Boolean(item.is_read),
      sent_at: item.sent_at,
      created_at: item.created_at,
      appointment: item.appointment_id ? {
        id: item.appointment_id,
        appointment_date: item.appointment_date,
        start_time: item.start_time,
        time_formatted: formatTime12(item.start_time),
        status: item.appointment_status,
        service_name: item.service_name,
        service_image: item.service_image,
        duration_minutes: item.duration_minutes,
        price: item.price,
        stylist_name: item.stylist_name,
        google_calendar_url: googleCalUrl
      } : null
    };
  });

  return {
    reminders: formattedReminders,
    unread_count: unreadCount
  };
};

/**
 * Fetch the closest upcoming appointment reminder banner data for customer
 */
const getUpcomingReminderBanner = async (userId) => {
  const [rows] = await db.query(
    `SELECT a.id, a.customer_id, a.appointment_date, a.start_time, a.end_time, a.reminder_sent, a.reminder_sent_at, a.status,
            u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
            s.name as service_name, s.price, s.duration_minutes, s.image_url as service_image, s.tag as service_tag,
            st.name as stylist_name, st.specialization as stylist_specialization
     FROM appointments a
     JOIN users u ON a.customer_id = u.id
     JOIN services s ON a.service_id = s.id
     JOIN staff st ON a.stylist_id = st.id
     WHERE a.customer_id = ?
       AND a.status IN ('confirmed', 'pending')
       AND a.appointment_date >= CURDATE()
       AND a.appointment_date <= DATE_ADD(CURDATE(), INTERVAL 2 DAY)
     ORDER BY a.appointment_date ASC, a.start_time ASC
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    return null;
  }

  const app = rows[0];
  const dateStr = typeof app.appointment_date === 'string'
    ? app.appointment_date.split('T')[0]
    : new Date(app.appointment_date).toISOString().split('T')[0];

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  let urgencyLabel = 'Upcoming';
  let isToday = false;
  let isTomorrow = false;

  if (dateStr === todayStr) {
    urgencyLabel = 'Today';
    isToday = true;
  } else if (dateStr === tomorrowStr) {
    urgencyLabel = 'Tomorrow';
    isTomorrow = true;
  }

  const formattedTime = formatTime12(app.start_time);
  const formattedEndTime = formatTime12(app.end_time);

  const googleCalUrl = buildGoogleCalendarUrl(
    { appointment_date: app.appointment_date, start_time: app.start_time, end_time: app.end_time },
    { name: app.service_name, duration_minutes: app.duration_minutes },
    { name: app.stylist_name }
  );

  return {
    appointment_id: app.id,
    service_name: app.service_name,
    service_tag: app.service_tag,
    service_image: app.service_image,
    price: app.price,
    duration_minutes: app.duration_minutes,
    stylist_name: app.stylist_name,
    stylist_specialization: app.stylist_specialization,
    appointment_date: dateStr,
    start_time: app.start_time,
    time_formatted: formattedTime,
    end_time_formatted: formattedEndTime,
    urgency_label: urgencyLabel,
    is_today: isToday,
    is_tomorrow: isTomorrow,
    atelier: 'Manhattan Flagship Atelier (Suite 4)',
    google_calendar_url: googleCalUrl,
    reminder_sent: Boolean(app.reminder_sent),
    reminder_sent_at: app.reminder_sent_at,
    customer_email: app.customer_email,
    customer_phone: app.customer_phone
  };
};

/**
 * Manually trigger or resend an appointment reminder (In-App, Email, SMS simulation)
 */
const sendManualReminder = async (appointmentId, userId, requestedChannel = 'email') => {
  const [rows] = await db.query(
    `SELECT a.id, a.customer_id, a.appointment_date, a.start_time, a.end_time,
            u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
            s.name as service_name, s.duration_minutes, s.price,
            st.name as stylist_name
     FROM appointments a
     JOIN users u ON a.customer_id = u.id
     JOIN services s ON a.service_id = s.id
     JOIN staff st ON a.stylist_id = st.id
     WHERE a.id = ? AND a.customer_id = ?`,
    [appointmentId, userId]
  );

  if (rows.length === 0) {
    throw new Error('Appointment not found or unauthorized');
  }

  const app = rows[0];
  const dateStr = typeof app.appointment_date === 'string'
    ? app.appointment_date.split('T')[0]
    : new Date(app.appointment_date).toISOString().split('T')[0];

  const formattedTime = formatTime12(app.start_time);
  const formattedEndTime = formatTime12(app.end_time);

  const title = `⏰ Confirmed Reminder: ${app.service_name}`;
  const message = `Hello ${app.customer_name}, this is your official appointment reminder for "${app.service_name}" with ${app.stylist_name} on ${dateStr} from ${formattedTime} to ${formattedEndTime} at Salon Moods Atelier. We look forward to seeing you!`;

  // Create or update in-app notification
  const [insertRes] = await db.query(
    `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
     VALUES (?, ?, 'appointment_reminder', ?, ?, ?, FALSE)`,
    [userId, app.id, title, message, requestedChannel]
  );

  // Update appointment reminder status
  await db.query(
    `UPDATE appointments SET reminder_sent = TRUE, reminder_sent_at = NOW() WHERE id = ?`,
    [app.id]
  );

  const recipient = requestedChannel === 'sms' 
    ? (app.customer_phone || '+1 (555) 019-2834') 
    : app.customer_email;

  return {
    success: true,
    notification_id: insertRes.insertId,
    appointment_id: app.id,
    channel: requestedChannel,
    recipient: recipient,
    subject: `⏰ Salon Moods Appointment Reminder - ${app.service_name}`,
    preview_message: message,
    sent_at: new Date().toISOString(),
    status_text: `Reminder delivered via ${requestedChannel.toUpperCase()} to ${recipient}`
  };
};

/**
 * Admin: Send appointment reminder for any appointment (no customer check)
 */
const sendAdminReminder = async (appointmentId, requestedChannel = 'email') => {
  const [rows] = await db.query(
    `SELECT a.id, a.customer_id, a.appointment_date, a.start_time, a.end_time,
            u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
            s.name as service_name, s.duration_minutes, s.price,
            st.name as stylist_name
     FROM appointments a
     JOIN users u ON a.customer_id = u.id
     JOIN services s ON a.service_id = s.id
     JOIN staff st ON a.stylist_id = st.id
     WHERE a.id = ?`,
    [appointmentId]
  );

  if (rows.length === 0) {
    throw new Error('Appointment not found');
  }

  const app = rows[0];
  const dateStr = typeof app.appointment_date === 'string'
    ? app.appointment_date.split('T')[0]
    : new Date(app.appointment_date).toISOString().split('T')[0];

  const formattedTime = formatTime12(app.start_time);
  const formattedEndTime = formatTime12(app.end_time);

  const title = `⏰ Appointment Reminder: ${app.service_name}`;
  const message = `Hello ${app.customer_name}, this is your appointment reminder for "${app.service_name}" with ${app.stylist_name} on ${dateStr} from ${formattedTime} to ${formattedEndTime} at Salon Moods Atelier. We look forward to seeing you!`;

  const [insertRes] = await db.query(
    `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
     VALUES (?, ?, 'appointment_reminder', ?, ?, ?, FALSE)`,
    [app.customer_id, app.id, title, message, requestedChannel]
  );

  await db.query(
    `UPDATE appointments SET reminder_sent = TRUE, reminder_sent_at = NOW() WHERE id = ?`,
    [app.id]
  );

  const recipient = requestedChannel === 'sms'
    ? (app.customer_phone || 'N/A')
    : app.customer_email;

  return {
    success: true,
    notification_id: insertRes.insertId,
    appointment_id: app.id,
    channel: requestedChannel,
    recipient: recipient,
    customer_name: app.customer_name,
    subject: `⏰ Salon Moods Appointment Reminder - ${app.service_name}`,
    preview_message: message,
    sent_at: new Date().toISOString(),
    status_text: `Reminder dispatched via ${requestedChannel.toUpperCase()} to ${recipient}`
  };
};

/**
 * Mark a specific notification as read
 */
const markReminderAsRead = async (notificationId, userId) => {
  const [res] = await db.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return res.affectedRows > 0;
};

/**
 * Mark all notifications as read for a user
 */
const markAllRemindersAsRead = async (userId) => {
  const [res] = await db.query(
    `UPDATE notifications SET is_read = TRUE WHERE user_id = ?`,
    [userId]
  );
  return res.affectedRows;
};

/**
 * Delete a notification
 */
const deleteReminder = async (notificationId, userId) => {
  const [res] = await db.query(
    `DELETE FROM notifications WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return res.affectedRows > 0;
};

module.exports = {
  checkAndGenerateUpcomingReminders,
  getCustomerReminders,
  getUpcomingReminderBanner,
  sendManualReminder,
  sendAdminReminder,
  markReminderAsRead,
  markAllRemindersAsRead,
  deleteReminder,
  formatTime12,
  buildGoogleCalendarUrl
};
