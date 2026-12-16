const db = require('../config/db');
const bcrypt = require('bcryptjs');

// Get all staff members (Stylists & Receptionists) (Admin Only)
const getAllStaff = async (req, res) => {
  try {
    const [staff] = await db.execute(
      `SELECT s.id, s.name, s.email, s.phone, s.role, s.status, s.specialization, s.category_id,
              c.name as category_name, s.created_at 
       FROM staff s
       LEFT JOIN service_categories c ON s.category_id = c.id
       ORDER BY s.id ASC`
    );
    res.json(staff);
  } catch (error) {
    console.error('Error fetching staff:', error);
    res.status(500).json({ message: 'Error fetching staff' });
  }
};

// Get active stylists (Public)
const getPublicStylists = async (req, res) => {
  try {
    const { category_id } = req.query;
    let sql = `SELECT s.id, s.name, s.specialization, s.category_id, c.name as category_name 
               FROM staff s 
               LEFT JOIN service_categories c ON s.category_id = c.id
               WHERE s.role = 'stylist' AND s.status = 'active'`;
    const params = [];
    if (category_id) {
      sql += ' AND s.category_id = ?';
      params.push(category_id);
    }
    const [stylists] = await db.execute(sql, params);
    res.json(stylists);
  } catch (error) {
    console.error('Error fetching stylists:', error);
    res.status(500).json({ message: 'Error fetching stylists' });
  }
};

// Add a new staff member (Admin only)
const createStaff = async (req, res) => {
  try {
    const { name, email, password, phone, role, specialization, category_id, status } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required' });
    }

    if (!['stylist', 'receptionist'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role for staff' });
    }

    // Check if email already exists in staff or users
    const [existingStaff] = await db.execute('SELECT id FROM staff WHERE email = ?', [email]);
    const [existingUsers] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existingStaff.length > 0 || existingUsers.length > 0) {
      return res.status(409).json({ message: 'Email already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const [result] = await db.execute(
      'INSERT INTO staff (name, email, password_hash, phone, role, status, specialization, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, passwordHash, phone || null, role, status || 'active', specialization || null, category_id ? parseInt(category_id, 10) : null]
    );

    const newStaffId = result.insertId;

    // Automatically seed standard working hours (Mon-Sun, 09:00 - 18:00) so stylists are immediately bookable
    if (role === 'stylist') {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      for (const day of days) {
        await db.execute(
          'INSERT INTO staff_working_hours (staff_id, day_of_week, start_time, end_time, is_day_off) VALUES (?, ?, ?, ?, ?)',
          [newStaffId, day, '09:00:00', '18:00:00', false]
        );
      }
    }

    res.status(201).json({ message: 'Staff created successfully', id: newStaffId });
  } catch (error) {
    console.error('Error creating staff:', error);
    res.status(500).json({ message: 'Error creating staff' });
  }
};

// Update staff status/details (Admin only)
const updateStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, role, status, specialization, category_id, password } = req.body;

    if (password && password.trim()) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password.trim(), salt);
      const [result] = await db.execute(
        'UPDATE staff SET name = ?, phone = ?, role = ?, status = ?, specialization = ?, category_id = ?, password_hash = ? WHERE id = ?',
        [name, phone || null, role, status, specialization || null, category_id ? parseInt(category_id, 10) : null, passwordHash, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Staff member not found' });
      }
    } else {
      const [result] = await db.execute(
        'UPDATE staff SET name = ?, phone = ?, role = ?, status = ?, specialization = ?, category_id = ? WHERE id = ?',
        [name, phone || null, role, status, specialization || null, category_id ? parseInt(category_id, 10) : null, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Staff member not found' });
      }
    }

    res.json({ message: 'Staff updated successfully' });
  } catch (error) {
    console.error('Error updating staff:', error);
    res.status(500).json({ message: 'Error updating staff' });
  }
};

// Delete staff member (Admin only)
const deleteStaff = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    // Check if staff has appointments
    const [appts] = await connection.execute('SELECT COUNT(*) as count FROM appointments WHERE stylist_id = ?', [id]);
    if (appts[0].count > 0) {
      // Deactivate to keep historical data intact
      await connection.execute("UPDATE staff SET status = 'inactive' WHERE id = ?", [id]);
      return res.json({ 
        message: `Staff member has ${appts[0].count} historical appointments. Their profile has been set to Inactive to preserve record integrity.` 
      });
    }

    await connection.beginTransaction();
    await connection.execute('DELETE FROM staff_working_hours WHERE staff_id = ?', [id]);
    await connection.execute('DELETE FROM staff_availability WHERE staff_id = ?', [id]);
    const [result] = await connection.execute('DELETE FROM staff WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Staff member not found' });
    }
    await connection.commit();
    res.json({ message: 'Staff member deleted successfully' });
  } catch (error) {
    await connection.rollback();
    console.error('Error deleting staff member:', error);
    res.status(500).json({ message: 'Error deleting staff member' });
  } finally {
    connection.release();
  }
};

// Get staff working hours
const getWorkingHours = async (req, res) => {
  try {
    const { id } = req.params; // Staff ID
    const [hours] = await db.execute(
      'SELECT * FROM staff_working_hours WHERE staff_id = ?',
      [id]
    );
    res.json(hours);
  } catch (error) {
    console.error('Error fetching working hours:', error);
    res.status(500).json({ message: 'Error fetching working hours' });
  }
};

// Set or update staff working hours
const updateWorkingHours = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params; // Staff ID
    const { schedule } = req.body; // Array of { day_of_week, start_time, end_time, is_day_off }

    await connection.beginTransaction();

    // Delete existing schedule for this staff member
    await connection.execute('DELETE FROM staff_working_hours WHERE staff_id = ?', [id]);

    // Insert new schedule
    for (const day of schedule) {
      const isOff = day.is_day_off ? 1 : 0;
      let sTime = isOff ? null : (day.start_time || null);
      let eTime = isOff ? null : (day.end_time || null);
      if (sTime && sTime.length === 5) sTime = `${sTime}:00`;
      if (eTime && eTime.length === 5) eTime = `${eTime}:00`;

      await connection.execute(
        'INSERT INTO staff_working_hours (staff_id, day_of_week, start_time, end_time, is_day_off) VALUES (?, ?, ?, ?, ?)',
        [id, day.day_of_week, sTime, eTime, isOff]
      );
    }

    await connection.commit();
    res.json({ message: 'Working hours updated successfully' });
  } catch (error) {
    await connection.rollback();
    console.error('Error updating working hours:', error);
    res.status(500).json({ message: 'Error updating working hours' });
  } finally {
    connection.release();
  }
};

// Reset staff password (Admin only)
const resetStaffPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password || password.trim().length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const [existing] = await db.execute('SELECT id, name FROM staff WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password.trim(), salt);

    await db.execute('UPDATE staff SET password_hash = ? WHERE id = ?', [passwordHash, id]);

    res.json({ message: `Password for ${existing[0].name} has been reset successfully.` });
  } catch (error) {
    console.error('Error resetting staff password:', error);
    res.status(500).json({ message: 'Error resetting password.' });
  }
};

module.exports = {
  getAllStaff,
  getPublicStylists,
  createStaff,
  updateStaff,
  deleteStaff,
  getWorkingHours,
  updateWorkingHours,
  resetStaffPassword
};
