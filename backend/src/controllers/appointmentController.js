const db = require('../config/db');
const availabilityService = require('../services/availabilityService');
const bcrypt = require('bcryptjs');

// Get available slots
const getAvailability = async (req, res) => {
  try {
    const { stylist_id, date, service_id } = req.query;

    if (!stylist_id || !date || !service_id) {
      return res.status(400).json({ message: 'stylist_id, date, and service_id are required' });
    }

    const slots = await availabilityService.getAvailableSlots(stylist_id, date, service_id);
    res.json({ available_slots: slots });
  } catch (error) {
    console.error('Error fetching availability:', error);
    res.status(500).json({ message: 'Error fetching availability' });
  }
};

// Create appointment
const createAppointment = async (req, res) => {
  const connection = await db.getConnection();
  try {
    let customer_id = req.user.id; // From JWT
    if (req.user.role === 'admin') {
      if (req.body.customer_id) {
        customer_id = req.body.customer_id;
      } else if (req.body.customer_name) {
        const { customer_name, customer_email, customer_phone } = req.body;
        let existingUser = null;
        if (customer_email) {
          const [uByEmail] = await connection.execute('SELECT id FROM users WHERE email = ?', [customer_email.trim()]);
          if (uByEmail.length > 0) existingUser = uByEmail[0];
        }
        if (!existingUser && customer_phone) {
          const [uByPhone] = await connection.execute('SELECT id FROM users WHERE phone = ?', [customer_phone.trim()]);
          if (uByPhone.length > 0) existingUser = uByPhone[0];
        }

        if (existingUser) {
          customer_id = existingUser.id;
        } else {
          const salt = await bcrypt.genSalt(10);
          const tempHash = await bcrypt.hash(require("crypto").randomBytes(24).toString("hex"), salt);
          const clientEmail = customer_email && customer_email.trim()
            ? customer_email.trim()
            : `client_${Date.now()}@example.test`;
          const [newCust] = await connection.execute(
            'INSERT INTO users (name, email, password_hash, phone, role, status) VALUES (?, ?, ?, ?, ?, ?)',
            [customer_name.trim(), clientEmail, tempHash, customer_phone ? customer_phone.trim() : null, 'customer', 'active']
          );
          customer_id = newCust.insertId;
        }
      }
    }
    const { stylist_id, service_id, appointment_date, start_time } = req.body;

    if (!stylist_id || !service_id || !appointment_date || !start_time) {
      return res.status(400).json({ message: 'All booking fields are required' });
    }

    await connection.beginTransaction();

    // 1. Get service details and category
    const [services] = await connection.execute(
      `SELECT s.*, c.name AS category_name 
       FROM services s 
       LEFT JOIN service_categories c ON s.category_id = c.id 
       WHERE s.id = ?`,
      [service_id]
    );
    if (services.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Invalid service' });
    }
    
    const svc = services[0];
    const catName = (svc.category_name || '').toLowerCase();
    const svcName = (svc.name || '').toLowerCase();
    const svcTag = (svc.tag || '').toLowerCase();

    // Check if service is a bridal package
    const isBridalPackage = (
      svc.category_id === 9 ||
      catName.includes('bridal') ||
      svcTag.includes('bridal') ||
      svcName.includes('bridal package')
    );

    // 2. Enforce 3 months in advance policy for bridal package bookings
    if (isBridalPackage) {
      const requestedDate = new Date(`${appointment_date}T00:00:00`);
      const minDate = new Date();
      minDate.setHours(0, 0, 0, 0);
      minDate.setMonth(minDate.getMonth() + 3);

      if (requestedDate < minDate) {
        await connection.rollback();
        const y = minDate.getFullYear();
        const m = String(minDate.getMonth() + 1).padStart(2, '0');
        const d = String(minDate.getDate()).padStart(2, '0');
        const minDateStr = `${y}-${m}-${d}`;
        return res.status(400).json({
          message: `Bridal package bookings require reservation at least 3 months in advance (earliest date: ${minDateStr}) to coordinate master artisans and bespoke atelier suites.`
        });
      }
    }

    const duration = svc.duration_minutes || 60;
    const [h, m] = start_time.split(':');
    const startMins = parseInt(h) * 60 + parseInt(m);
    const endMins = startMins + duration;
    
    const end_time = `${Math.floor(endMins / 60).toString().padStart(2, '0')}:${(endMins % 60).toString().padStart(2, '0')}:00`;
    const formatted_start_time = `${start_time}:00`;

    // 3. Critical Double Booking Prevention Check
    const [existing] = await connection.execute(
      `SELECT id FROM appointments 
       WHERE stylist_id = ? 
       AND appointment_date = ? 
       AND status NOT IN ('cancelled')
       AND (
         (? < end_time AND ? > start_time)
       ) FOR UPDATE`,
      [stylist_id, appointment_date, formatted_start_time, end_time]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({ message: 'Sorry, this time slot is no longer available.' });
    }

    // 4. Initial Status: Bridal package booked by customer requires admin approval ('pending')
    // Regular services or bookings made by admin are immediately 'confirmed'
    const initialStatus = (isBridalPackage && req.user.role !== 'admin') ? 'pending' : 'confirmed';

    // 5. Insert Appointment
    const [result] = await connection.execute(
      `INSERT INTO appointments 
       (customer_id, stylist_id, service_id, appointment_date, start_time, end_time, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [customer_id, stylist_id, service_id, appointment_date, formatted_start_time, end_time, initialStatus]
    );

    const newAppointmentId = result.insertId;

    // 6. Create booking notification
    try {
      const [stRow] = await connection.execute('SELECT name FROM staff WHERE id = ?', [stylist_id]);
      const serviceName = svc.name || 'Salon Treatment';
      const stylistName = stRow.length > 0 ? stRow[0].name : 'Artisan Stylist';

      if (initialStatus === 'pending') {
        // Customer notification: Pending admin approval
        await connection.execute(
          `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
           VALUES (?, ?, 'booking_pending_approval', ?, ?, 'in_app', FALSE)`,
          [
            customer_id,
            newAppointmentId,
            `⏳ Bridal Reservation Submitted: ${serviceName}`,
            `Your bridal package reservation for "${serviceName}" with ${stylistName} on ${appointment_date} at ${start_time} has been submitted for admin approval. You will receive an official confirmation notice once reviewed and confirmed by the Salon Director.`
          ]
        );
      } else {
        // Customer notification: Immediately confirmed
        await connection.execute(
          `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
           VALUES (?, ?, 'booking_confirmed', ?, ?, 'in_app', FALSE)`,
          [
            customer_id,
            newAppointmentId,
            `✨ Reservation Confirmed: ${serviceName}`,
            `Your appointment for "${serviceName}" with ${stylistName} on ${appointment_date} at ${start_time} is confirmed. A reminder will be sent prior to your appointment.`
          ]
        );
      }
    } catch (notifErr) {
      console.error('Non-critical error creating initial booking notification:', notifErr);
    }

    await connection.commit();
    res.status(201).json({ 
      message: initialStatus === 'pending'
        ? 'Bridal package reservation submitted for admin approval.'
        : 'Appointment booked successfully', 
      appointment_id: result.insertId,
      status: initialStatus,
      isBridalPackage
    });

  } catch (error) {
    await connection.rollback();
    console.error('Error booking appointment:', error);
    res.status(500).json({ message: 'Internal server error during booking' });
  } finally {
    connection.release();
  }
};

// Get upcoming appointments for a customer
const getCustomerAppointments = async (req, res) => {
  try {
    const customer_id = req.user.id;

    // Automatically transition any past pending or confirmed appointments to completed
    await db.execute(
      `UPDATE appointments 
       SET status = 'completed', updated_at = NOW() 
       WHERE status IN ('pending', 'confirmed') 
         AND (
           appointment_date < CURDATE() 
           OR (appointment_date = CURDATE() AND end_time <= CURTIME())
         )`
    );

    const [appointments] = await db.execute(
      `SELECT a.*, 
              s.name as service_name, 
              s.price, 
              s.duration_minutes,
              s.description as service_description,
              s.image_url as service_image,
              s.tag as service_tag,
              s.perk as service_perk,
              u.name as stylist_name,
              u.specialization as stylist_specialization
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN staff u ON a.stylist_id = u.id
       WHERE a.customer_id = ?
       ORDER BY a.appointment_date DESC, a.start_time DESC`,
      [customer_id]
    );
    res.json(appointments);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ message: 'Error fetching appointments' });
  }
};

// Reschedule appointment
const rescheduleAppointment = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const role = req.user.role;
    const { appointment_date, start_time } = req.body;

    if (!appointment_date || !start_time) {
      return res.status(400).json({ message: 'New appointment date and start time are required.' });
    }

    await connection.beginTransaction();

    // 1. Verify existing appointment
    const [existing] = await connection.execute('SELECT * FROM appointments WHERE id = ?', [id]);
    if (existing.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const app = existing[0];
    if (role === 'customer' && app.customer_id !== user_id) {
      await connection.rollback();
      return res.status(403).json({ message: 'Unauthorized to modify this reservation' });
    }

    // Check if appointment is already completed, cancelled, or in the past
    const now = new Date();
    const appDateStr = typeof app.appointment_date === 'string'
      ? app.appointment_date.split('T')[0]
      : new Date(app.appointment_date).toISOString().split('T')[0];
    const appTimeStr = app.end_time || app.start_time;
    const appDateTime = new Date(`${appDateStr}T${appTimeStr}`);

    if (app.status === 'completed' || app.status === 'cancelled' || appDateTime < now) {
      await connection.rollback();
      return res.status(400).json({ message: 'Past or completed reservations cannot be rescheduled.' });
    }

    // Check if new requested date/time is in the past
    const newDateTime = new Date(`${appointment_date}T${start_time}`);
    if (newDateTime < now) {
      await connection.rollback();
      return res.status(400).json({ message: 'Cannot reschedule to a past date or time.' });
    }

    // 2. Fetch service duration to calculate end_time
    const [services] = await connection.execute('SELECT duration_minutes FROM services WHERE id = ?', [app.service_id]);
    const duration = services.length > 0 ? services[0].duration_minutes : 60;

    const [h, m] = start_time.split(':');
    const startMins = parseInt(h) * 60 + parseInt(m);
    const endMins = startMins + duration;
    const end_time = `${Math.floor(endMins / 60).toString().padStart(2, '0')}:${(endMins % 60).toString().padStart(2, '0')}:00`;
    const formatted_start_time = start_time.length === 5 ? `${start_time}:00` : start_time;

    // 3. Double-booking check (excluding this appointment)
    const [conflicts] = await connection.execute(
      `SELECT id FROM appointments 
       WHERE stylist_id = ? 
       AND appointment_date = ? 
       AND id != ?
       AND status NOT IN ('cancelled')
       AND (
         (? < end_time AND ? > start_time)
       ) FOR UPDATE`,
      [app.stylist_id, appointment_date, id, formatted_start_time, end_time]
    );

    if (conflicts.length > 0) {
      await connection.rollback();
      return res.status(409).json({ message: 'This slot is already reserved with this stylist. Please select another time.' });
    }

    // 4. Update appointment
    await connection.execute(
      `UPDATE appointments 
       SET appointment_date = ?, start_time = ?, end_time = ?, status = 'confirmed', updated_at = NOW() 
       WHERE id = ?`,
      [appointment_date, formatted_start_time, end_time, id]
    );

    await connection.commit();
    res.json({ message: 'Reservation rescheduled successfully.' });
  } catch (error) {
    await connection.rollback();
    console.error('Error rescheduling appointment:', error);
    res.status(500).json({ message: 'Internal server error while rescheduling' });
  } finally {
    connection.release();
  }
};

// Cancel appointment
const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const role = req.user.role;

    // Verify ownership if customer
    const [existing] = await db.execute('SELECT * FROM appointments WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const app = existing[0];
    if (role === 'customer' && app.customer_id !== user_id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    // Check if appointment is already completed, cancelled, or in the past
    const now = new Date();
    const appDateStr = typeof app.appointment_date === 'string'
      ? app.appointment_date.split('T')[0]
      : new Date(app.appointment_date).toISOString().split('T')[0];
    const appTimeStr = app.end_time || app.start_time;
    const appDateTime = new Date(`${appDateStr}T${appTimeStr}`);

    if (app.status === 'completed' || app.status === 'cancelled' || appDateTime < now) {
      return res.status(400).json({ message: 'Past or completed reservations cannot be cancelled.' });
    }

    const [result] = await db.execute(
      'UPDATE appointments SET status = "cancelled", updated_at = NOW() WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.json({ message: 'Appointment cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling appointment:', error);
    res.status(500).json({ message: 'Error cancelling appointment' });
  }
};

module.exports = {
  getAvailability,
  createAppointment,
  getCustomerAppointments,
  rescheduleAppointment,
  cancelAppointment
};
