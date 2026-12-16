const db = require('../config/db');

// Get all active promotions (Public)
const getActivePromotions = async (req, res) => {
  try {
    const [promotions] = await db.execute(`
      SELECT * FROM promotions 
      WHERE is_active = TRUE 
      AND start_date <= CURDATE() 
      AND end_date >= CURDATE()
      ORDER BY id ASC
    `);
    res.json(promotions);
  } catch (error) {
    console.error('Error fetching promotions:', error);
    res.status(500).json({ message: 'Error fetching promotions' });
  }
};

// Get all promotions including inactive (Admin only)
const getAllPromotions = async (req, res) => {
  try {
    const [promotions] = await db.execute('SELECT * FROM promotions ORDER BY id DESC');
    res.json(promotions);
  } catch (error) {
    console.error('Error fetching all promotions:', error);
    res.status(500).json({ message: 'Error fetching promotions' });
  }
};

// Create a new promotion (Admin only)
const createPromotion = async (req, res) => {
  try {
    const {
      name,
      description,
      discount_type,
      discount_value,
      promo_code,
      image_url,
      category,
      badge_text,
      start_date,
      end_date,
      is_active
    } = req.body;
    
    if (!name || !discount_type || !discount_value || !start_date || !end_date) {
      return res.status(400).json({ message: 'Name, discount type, value, start date, and end date are required.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const sDate = String(start_date).split('T')[0];
    const eDate = String(end_date).split('T')[0];

    if (sDate < todayStr) {
      return res.status(400).json({ message: 'Campaign start date cannot be a past date.' });
    }

    if (eDate < todayStr) {
      return res.status(400).json({ message: 'Campaign end date cannot be a past date.' });
    }

    if (sDate > eDate) {
      return res.status(400).json({ message: 'Campaign end date cannot be earlier than the start date.' });
    }

    const activeFlag = is_active === undefined ? 1 : (is_active ? 1 : 0);

    const [result] = await db.execute(
      `INSERT INTO promotions 
       (name, description, discount_type, discount_value, promo_code, image_url, category, badge_text, start_date, end_date, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        description || '',
        discount_type,
        parseFloat(discount_value),
        promo_code ? promo_code.trim().toUpperCase() : null,
        image_url || null,
        category || 'Hair Rituals',
        badge_text || null,
        start_date,
        end_date,
        activeFlag
      ]
    );

    res.status(201).json({ message: 'Promotion created successfully', id: result.insertId });
  } catch (error) {
    console.error('Error creating promotion:', error);
    res.status(500).json({ message: 'Error creating promotion' });
  }
};

// Update promotion (Admin only)
const updatePromotion = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      discount_type,
      discount_value,
      promo_code,
      image_url,
      category,
      badge_text,
      start_date,
      end_date,
      is_active
    } = req.body;

    const todayStr = new Date().toISOString().split('T')[0];
    const sDate = start_date ? String(start_date).split('T')[0] : null;
    const eDate = end_date ? String(end_date).split('T')[0] : null;

    if (eDate && eDate < todayStr) {
      return res.status(400).json({ message: 'Campaign end date cannot be a past date.' });
    }

    if (sDate && eDate && sDate > eDate) {
      return res.status(400).json({ message: 'Campaign end date cannot be earlier than the start date.' });
    }

    const activeFlag = is_active ? 1 : 0;

    const [result] = await db.execute(
      `UPDATE promotions 
       SET name = ?, description = ?, discount_type = ?, discount_value = ?, 
           promo_code = ?, image_url = ?, category = ?, badge_text = ?, 
           start_date = ?, end_date = ?, is_active = ? 
       WHERE id = ?`,
      [
        name.trim(),
        description || '',
        discount_type,
        parseFloat(discount_value),
        promo_code ? promo_code.trim().toUpperCase() : null,
        image_url || null,
        category || 'Hair Rituals',
        badge_text || null,
        start_date,
        end_date,
        activeFlag,
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Promotion not found' });
    }

    res.json({ message: 'Promotion updated successfully' });
  } catch (error) {
    console.error('Error updating promotion:', error);
    res.status(500).json({ message: 'Error updating promotion' });
  }
};

// Delete promotion (Admin only)
const deletePromotion = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.execute('DELETE FROM promotions WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Promotion not found' });
    }

    res.json({ message: 'Promotion deleted successfully' });
  } catch (error) {
    console.error('Error deleting promotion:', error);
    res.status(500).json({ message: 'Error deleting promotion' });
  }
};

// Validate promo code (Public)
const validatePromoCode = async (req, res) => {
  try {
    const { code } = req.params;
    if (!code) {
      return res.status(400).json({ valid: false, message: 'Promo code is required' });
    }

    const [promos] = await db.execute(
      `SELECT id, name, description, discount_type, discount_value, promo_code, category, badge_text
       FROM promotions 
       WHERE UPPER(promo_code) = UPPER(?) 
       AND is_active = TRUE 
       AND start_date <= CURDATE() 
       AND end_date >= CURDATE()
       LIMIT 1`,
      [code.trim()]
    );

    if (promos.length === 0) {
      return res.status(404).json({ valid: false, message: 'Invalid or expired promotional code' });
    }

    res.json({ valid: true, promotion: promos[0] });
  } catch (error) {
    console.error('Error validating promo code:', error);
    res.status(500).json({ valid: false, message: 'Error validating promotional code' });
  }
};

module.exports = {
  getActivePromotions,
  getAllPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
  validatePromoCode
};
