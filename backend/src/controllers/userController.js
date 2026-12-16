const bcrypt = require('bcryptjs');
const db = require('../config/db');

// Get Customer Profile (Client Dossier) or Staff Profile
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const isStaff = req.user.isStaff;

    if (isStaff) {
      const [staffRows] = await db.execute(
        'SELECT id, name, email, phone, role, status, specialization, avatar_url, created_at FROM staff WHERE id = ?',
        [userId]
      );

      if (staffRows.length === 0) {
        return res.status(404).json({ message: 'User not found' });
      }

      const staff = staffRows[0];
      const [appointmentCounts] = await db.execute(
        "SELECT COUNT(*) as completed_count FROM appointments WHERE stylist_id = ? AND status IN ('confirmed', 'completed')",
        [userId]
      );

      const completedRituals = appointmentCounts[0]?.completed_count || 0;
      const memberSince = staff.created_at ? new Date(staff.created_at).getFullYear() : 2024;

      return res.json({
        ...staff,
        completed_rituals: completedRituals,
        member_since: memberSince
      });
    }

    const [users] = await db.execute(
      'SELECT id, name, email, phone, role, status, avatar_url, preferred_atelier, preferences, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];

    // Count completed / non-cancelled bespoke rituals
    const [appointmentCounts] = await db.execute(
      "SELECT COUNT(*) as completed_count FROM appointments WHERE customer_id = ? AND status IN ('confirmed', 'completed')",
      [userId]
    );

    const completedRituals = appointmentCounts[0]?.completed_count || 0;
    const memberSince = user.created_at ? new Date(user.created_at).getFullYear() : 2024;

    res.json({
      ...user,
      completed_rituals: completedRituals,
      member_since: memberSince
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ message: 'Error fetching client profile.' });
  }
};

// Update Customer Profile or Staff Profile
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const isStaff = req.user.isStaff;
    const { name, phone, avatar_url, preferred_atelier, preferences, specialization } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Full legal name is required.' });
    }

    if (isStaff) {
      await db.execute(
        'UPDATE staff SET name = ?, phone = ?, avatar_url = ?, specialization = ?, updated_at = NOW() WHERE id = ?',
        [
          name.trim(),
          phone ? phone.trim() : null,
          avatar_url ? avatar_url.trim() : null,
          specialization ? specialization.trim() : null,
          userId
        ]
      );

      const [updatedStaff] = await db.execute(
        'SELECT id, name, email, phone, role, status, specialization, avatar_url, created_at FROM staff WHERE id = ?',
        [userId]
      );

      return res.json({
        message: 'Profile updated successfully.',
        user: updatedStaff[0]
      });
    }

    await db.execute(
      'UPDATE users SET name = ?, phone = ?, avatar_url = ?, preferred_atelier = ?, preferences = ?, updated_at = NOW() WHERE id = ?',
      [
        name.trim(),
        phone ? phone.trim() : null,
        avatar_url ? avatar_url.trim() : null,
        preferred_atelier ? preferred_atelier.trim() : 'Manhattan Flagship Atelier (Suite 4)',
        preferences ? preferences.trim() : null,
        userId
      ]
    );

    // Return updated user
    const [updatedUsers] = await db.execute(
      'SELECT id, name, email, phone, role, status, avatar_url, preferred_atelier, preferences, created_at FROM users WHERE id = ?',
      [userId]
    );

    res.json({
      message: 'Profile updated successfully.',
      user: updatedUsers[0]
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ message: 'Error updating client profile.' });
  }
};

// Change Password
const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const isStaff = req.user.isStaff;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Please provide both current and new passwords.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long.' });
    }

    const table = isStaff ? 'staff' : 'users';

    // Fetch existing password hash
    const [accounts] = await db.execute(`SELECT password_hash FROM ${table} WHERE id = ?`, [userId]);
    if (accounts.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, accounts[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'The current password you entered is incorrect.' });
    }

    // Hash and update
    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    await db.execute(`UPDATE ${table} SET password_hash = ?, updated_at = NOW() WHERE id = ?`, [newHash, userId]);

    res.json({ message: 'Security credentials updated successfully.' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ message: 'Error updating password.' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword
};
