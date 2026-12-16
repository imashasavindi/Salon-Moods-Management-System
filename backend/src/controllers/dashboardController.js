const db = require('../config/db');

// Get Admin Executive Dashboard KPIs and Real-time Floor Roster
const getAdminDashboardStats = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 1. Today's Appointments Count
    const [todayApps] = await db.execute(
      'SELECT COUNT(*) as count FROM appointments WHERE appointment_date = CURDATE() AND status != "cancelled"'
    );

    // 2. Revenue Today (from today's appointments)
    const [todayRev] = await db.execute(
      `SELECT SUM(s.price) as total 
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       WHERE a.appointment_date = CURDATE()
       AND a.status NOT IN ('cancelled')`
    );

    // 3. Monthly Revenue
    const [revenueRes] = await db.execute(
      `SELECT SUM(s.price) as total 
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       WHERE MONTH(a.appointment_date) = MONTH(CURRENT_DATE())
       AND YEAR(a.appointment_date) = YEAR(CURRENT_DATE())
       AND a.status NOT IN ('cancelled')`
    );

    // 4. Active Stylists Count
    const [stylistCount] = await db.execute(
      'SELECT COUNT(*) as count FROM staff WHERE role = "stylist" AND status = "active"'
    );

    // 5. Pending Approvals Count
    const [pendingCount] = await db.execute(
      'SELECT COUNT(*) as count FROM appointments WHERE status = "pending"'
    );

    // 6. Comprehensive Reservations Roster (Today & Upcoming only by default)
    const includePast = req.query.include_past === 'true';
    const rosterWhereClause = includePast ? '' : 'WHERE a.appointment_date >= CURDATE()';

    const [allRoster] = await db.execute(
      `SELECT a.id, a.appointment_date, a.start_time, a.end_time, a.status,
              c.id as customer_id, c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
              s.id as service_id, s.name as service_name, s.price as service_price, s.duration_minutes as service_duration,
              s.perk as service_perk, s.tag as service_tag,
              st.id as stylist_id, st.name as stylist_name, st.specialization as stylist_specialization
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN users c ON a.customer_id = c.id
       JOIN staff st ON a.stylist_id = st.id
       ${rosterWhereClause}
       ORDER BY a.appointment_date ASC, a.start_time ASC`
    );

    // 7. Top Performer Calculation
    const [performerRows] = await db.execute(
      `SELECT st.name, st.specialization, COUNT(a.id) as bookings_count, SUM(s.price) as total_revenue
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN staff st ON a.stylist_id = st.id
       WHERE a.status NOT IN ('cancelled')
       GROUP BY st.id, st.name, st.specialization
       ORDER BY bookings_count DESC, total_revenue DESC
       LIMIT 1`
    );

    const topPerformer = performerRows[0] || {
      name: 'Sarah Stylist',
      specialization: 'Lead Haute Coiffure Master',
      bookings_count: 4,
      total_revenue: 2190
    };

    // 8. Salon Seat Allocations (Live Floor Glance)
    const chambers = [
      { id: '1', name: 'Seat 1', ritual: 'Styling Station', status: 'OCCUPIED', time: 'In-Service' },
      { id: '2', name: 'Seat 2', ritual: 'Styling Station', status: 'AVAILABLE', time: '2:00 PM' },
      { id: '3', name: 'Seat 3', ritual: 'Color & Wash Station', status: 'OCCUPIED', time: 'In-Service' },
      { id: '4', name: 'Seat 4', ritual: 'Treatment & Spa', status: 'AVAILABLE', time: 'Ready' },
      { id: '5', name: 'Seat 5', ritual: 'Bridal Station', status: 'OCCUPIED', time: 'In-Service' }
    ];

    res.json({
      kpis: {
        todayBookings: todayApps[0]?.count || 0,
        todayRevenue: Number(todayRev[0]?.total || 0),
        monthlyRevenue: Number(revenueRes[0]?.total || 0),
        activeStaff: stylistCount[0]?.count || 0,
        pendingApprovals: pendingCount[0]?.count || 0
      },
      chambers,
      topPerformer,
      upcomingAppointments: allRoster.slice(0, 10),
      allAppointments: allRoster
    });
  } catch (error) {
    console.error('Error fetching admin executive stats:', error);
    res.status(500).json({ message: 'Error fetching executive dashboard stats' });
  }
};

const reminderService = require('../services/reminderService');

// Update Appointment Status (Admin or Stylist)
const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'confirmed', 'in-service', 'checked-in', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid appointment status.' });
    }

    // Retrieve previous status and appointment info
    const [existing] = await db.execute(
      `SELECT a.*, s.name AS service_name, st.name AS stylist_name, u.email AS customer_email, u.name AS customer_name
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN staff st ON a.stylist_id = st.id
       JOIN users u ON a.customer_id = u.id
       WHERE a.id = ?`,
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const previousStatus = existing[0].status;

    const [result] = await db.execute(
      'UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // If admin is approving/confirming an appointment that was pending
    if (previousStatus === 'pending' && status === 'confirmed') {
      const app = existing[0];
      try {
        await db.execute(
          `INSERT INTO notifications (user_id, appointment_id, type, title, message, channel, is_read)
           VALUES (?, ?, 'booking_confirmed', ?, ?, 'in_app', FALSE)`,
          [
            app.customer_id,
            app.id,
            `✨ Bridal Reservation Confirmed: ${app.service_name}`,
            `Congratulations! Your bridal package reservation for "${app.service_name}" with ${app.stylist_name} on ${app.appointment_date} at ${app.start_time} has been officially approved and confirmed by the Salon Director.`
          ]
        );

        // Also trigger the confirmation email via reminderService
        await reminderService.sendAdminReminder(app.id, 'email').catch(err => {
          console.warn('Could not auto-dispatch confirmation email on approval:', err.message);
        });
      } catch (notifErr) {
        console.error('Non-critical notification error on appointment approval:', notifErr);
      }
    }

    res.json({ message: `Appointment status updated to ${status}` });
  } catch (error) {
    console.error('Error updating appointment status:', error);
    res.status(500).json({ message: 'Error updating appointment status' });
  }
};

// Complete appointment (backward compatibility)
const completeAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.execute(
      'UPDATE appointments SET status = "completed", updated_at = NOW() WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.json({ message: 'Appointment marked as completed' });
  } catch (error) {
    console.error('Error completing appointment:', error);
    res.status(500).json({ message: 'Error updating appointment' });
  }
};

// Get Stylist Schedule
const getStylistSchedule = async (req, res) => {
  try {
    const stylist_id = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    const [appointments] = await db.execute(
      `SELECT a.id, a.appointment_date, a.start_time, a.end_time, a.status, 
              s.name as service_name, s.duration_minutes, c.name as customer_name, c.phone as customer_phone
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN users c ON a.customer_id = c.id
       WHERE a.stylist_id = ? AND a.appointment_date >= ? AND a.status != 'cancelled'
       ORDER BY a.appointment_date ASC, a.start_time ASC`,
      [stylist_id, today]
    );

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching stylist schedule:', error);
    res.status(500).json({ message: 'Error fetching schedule' });
  }
};

// Get Staff Schedule Overview - all staff working hours in one call (Admin)
const getStaffScheduleOverview = async (req, res) => {
  try {
    const [staff] = await db.execute(
      `SELECT s.id, s.name, s.specialization, s.status, s.role, c.name as category_name
       FROM staff s
       LEFT JOIN service_categories c ON s.category_id = c.id
       WHERE s.role = 'stylist'
       ORDER BY s.name ASC`
    );

    const [hours] = await db.execute(
      `SELECT swh.staff_id, swh.day_of_week, swh.start_time, swh.end_time, swh.is_day_off
       FROM staff_working_hours swh
       JOIN staff s ON swh.staff_id = s.id
       WHERE s.role = 'stylist'
       ORDER BY swh.staff_id, FIELD(swh.day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')`
    );

    // Attach hours to each staff member
    const result = staff.map(s => ({
      ...s,
      schedule: hours.filter(h => h.staff_id === s.id).map(h => ({
        day_of_week: h.day_of_week,
        start_time: h.start_time ? h.start_time.substring(0, 5) : null,
        end_time: h.end_time ? h.end_time.substring(0, 5) : null,
        is_day_off: Boolean(h.is_day_off)
      }))
    }));

    res.json({ staff: result });
  } catch (error) {
    console.error('Error fetching staff schedule overview:', error);
    res.status(500).json({ message: 'Error fetching staff schedules' });
  }
};

// Get Staff Workload Stats (Admin) - appointments per stylist + revenue breakdown
const getStaffWorkloadStats = async (req, res) => {
  try {
    const { from, to } = req.query;
    const today = new Date().toISOString().split('T')[0];
    const startDate = from || today;
    const endDate = to || new Date(new Date().setDate(new Date().getDate() + 30)).toISOString().split('T')[0];

    // Per-stylist appointment counts by status
    const [workloadRows] = await db.execute(
      `SELECT st.id as stylist_id, st.name as stylist_name, st.specialization,
              st.status as staff_status, c.name as category_name,
              COUNT(a.id) as total_appointments,
              SUM(CASE WHEN a.status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_count,
              SUM(CASE WHEN a.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
              SUM(CASE WHEN a.status = 'completed' THEN 1 ELSE 0 END) as completed_count,
              SUM(CASE WHEN a.status = 'in-service' THEN 1 ELSE 0 END) as inservice_count,
              SUM(CASE WHEN a.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count,
              SUM(CASE WHEN a.status != 'cancelled' THEN s.price ELSE 0 END) as total_revenue,
              SUM(CASE WHEN a.status != 'cancelled' THEN s.duration_minutes ELSE 0 END) as total_minutes_booked
       FROM staff st
       LEFT JOIN appointments a ON a.stylist_id = st.id
         AND a.appointment_date BETWEEN ? AND ?
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN service_categories c ON st.category_id = c.id
       WHERE st.role = 'stylist'
       GROUP BY st.id, st.name, st.specialization, st.status, c.name
       ORDER BY total_appointments DESC`,
      [startDate, endDate]
    );

    // Today's schedule per stylist
    const [todayRows] = await db.execute(
      `SELECT a.stylist_id, a.start_time, a.end_time, a.status,
              s.name as service_name, u.name as customer_name
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN users u ON a.customer_id = u.id
       WHERE a.appointment_date = CURDATE() AND a.status != 'cancelled'
       ORDER BY a.start_time ASC`
    );

    const result = workloadRows.map(row => ({
      ...row,
      today_appointments: todayRows.filter(t => t.stylist_id === row.stylist_id)
    }));

    res.json({
      staff_workload: result,
      date_range: { from: startDate, to: endDate },
      summary: {
        total_stylists: workloadRows.length,
        total_appointments: workloadRows.reduce((sum, r) => sum + Number(r.total_appointments || 0), 0),
        total_revenue: workloadRows.reduce((sum, r) => sum + Number(r.total_revenue || 0), 0)
      }
    });
  } catch (error) {
    console.error('Error fetching staff workload:', error);
    res.status(500).json({ message: 'Error fetching staff workload stats' });
  }
};

module.exports = {
  getAdminDashboardStats,
  updateAppointmentStatus,
  completeAppointment,
  getStylistSchedule,
  getStaffScheduleOverview,
  getStaffWorkloadStats
};
