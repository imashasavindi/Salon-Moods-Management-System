const db = require('../config/db');

// Get all services (Public / Admin)
const getAllServices = async (req, res) => {
  try {
    const includeAll = req.query.all === 'true';
    const sql = includeAll
      ? `SELECT s.*, c.name as category_name 
         FROM services s
         LEFT JOIN service_categories c ON s.category_id = c.id
         ORDER BY s.id DESC`
      : `SELECT s.*, c.name as category_name 
         FROM services s
         LEFT JOIN service_categories c ON s.category_id = c.id
         WHERE s.is_active = TRUE
         ORDER BY s.id DESC`;

    const [services] = await db.execute(sql);
    res.json(services);
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ message: 'Error fetching services' });
  }
};

// Get all service categories (Public)
const getServiceCategories = async (req, res) => {
  try {
    const [categories] = await db.execute(`
      SELECT c.*, COUNT(s.id) as service_count 
      FROM service_categories c
      LEFT JOIN services s ON c.id = s.category_id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    res.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Error fetching categories' });
  }
};

// Create a new service category (Admin only)
const createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const trimmedName = name.trim();

    // Check if category already exists
    const [existing] = await db.execute(
      'SELECT id FROM service_categories WHERE LOWER(name) = LOWER(?)',
      [trimmedName]
    );

    if (existing.length > 0) {
      return res.status(400).json({ message: 'A category with this name already exists' });
    }

    const [result] = await db.execute(
      'INSERT INTO service_categories (name, description) VALUES (?, ?)',
      [trimmedName, description ? description.trim() : '']
    );

    res.status(201).json({
      id: result.insertId,
      name: trimmedName,
      description: description ? description.trim() : '',
      message: 'Category created successfully'
    });
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({ message: 'Error creating category' });
  }
};

// Update a service category (Admin only)
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const trimmedName = name.trim();

    // Check if name is taken by another category
    const [existing] = await db.execute(
      'SELECT id FROM service_categories WHERE LOWER(name) = LOWER(?) AND id != ?',
      [trimmedName, id]
    );

    if (existing.length > 0) {
      return res.status(400).json({ message: 'Another category with this name already exists' });
    }

    const [result] = await db.execute(
      'UPDATE service_categories SET name = ?, description = ? WHERE id = ?',
      [trimmedName, description ? description.trim() : '', id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json({ message: 'Category updated successfully' });
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ message: 'Error updating category' });
  }
};

// Delete a service category (Admin only)
const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if any services are assigned to this category
    const [services] = await db.execute(
      'SELECT id, name FROM services WHERE category_id = ? LIMIT 5',
      [id]
    );

    if (services.length > 0) {
      return res.status(400).json({
        message: `Cannot delete category because ${services.length} service(s) belong to it. Please reassign or delete them first.`
      });
    }

    const [result] = await db.execute('DELETE FROM service_categories WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ message: 'Error deleting category' });
  }
};

// Create a new service (Admin only)
const createService = async (req, res) => {
  try {
    const { category_id, name, description, price, duration_minutes, image_url, tag, perk } = req.body;
    
    if (!name || !price || !duration_minutes) {
      return res.status(400).json({ message: 'Name, price, and duration are required.' });
    }

    const [result] = await db.execute(
      `INSERT INTO services 
       (category_id, name, description, price, duration_minutes, image_url, tag, perk) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        category_id || null, 
        name, 
        description || '', 
        price, 
        duration_minutes, 
        image_url || null, 
        tag || null, 
        perk || null
      ]
    );

    res.status(201).json({ message: 'Service created successfully', id: result.insertId });
  } catch (error) {
    console.error('Error creating service:', error);
    res.status(500).json({ message: 'Error creating service' });
  }
};

// Update a service (Admin only)
const updateService = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, name, description, price, duration_minutes, is_active, image_url, tag, perk } = req.body;

    const [result] = await db.execute(
      `UPDATE services 
       SET category_id = ?, name = ?, description = ?, price = ?, duration_minutes = ?, is_active = ?, image_url = ?, tag = ?, perk = ? 
       WHERE id = ?`,
      [
        category_id || null, 
        name, 
        description || '', 
        price, 
        duration_minutes, 
        is_active, 
        image_url || null, 
        tag || null, 
        perk || null, 
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Service not found' });
    }

    res.json({ message: 'Service updated successfully' });
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(500).json({ message: 'Error updating service' });
  }
};

// Delete or deactivate a service (Admin only)
const deleteService = async (req, res) => {
  try {
    const { id } = req.params;
    // Check if service is linked to any appointments
    const [appointments] = await db.execute('SELECT id FROM appointments WHERE service_id = ? LIMIT 1', [id]);
    if (appointments.length > 0) {
      await db.execute('UPDATE services SET is_active = FALSE WHERE id = ?', [id]);
      return res.json({ message: 'Service marked as inactive (has linked appointment history).' });
    }

    const [result] = await db.execute('DELETE FROM services WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Service not found' });
    }

    res.json({ message: 'Service deleted successfully' });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ message: 'Error deleting service' });
  }
};

module.exports = {
  getAllServices,
  getServiceCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  createService,
  updateService,
  deleteService
};
