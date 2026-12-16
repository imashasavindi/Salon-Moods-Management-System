const db = require('../config/db');

// Get all active packages (Public)
const getActivePackages = async (req, res) => {
  try {
    const [packages] = await db.execute('SELECT * FROM bridal_packages WHERE is_active = TRUE');
    res.json(packages);
  } catch (error) {
    console.error('Error fetching bridal packages:', error);
    res.status(500).json({ message: 'Error fetching bridal packages' });
  }
};

// Get all packages (Admin only)
const getAllPackages = async (req, res) => {
  try {
    const [packages] = await db.execute('SELECT * FROM bridal_packages ORDER BY id DESC');
    res.json(packages);
  } catch (error) {
    console.error('Error fetching bridal packages:', error);
    res.status(500).json({ message: 'Error fetching bridal packages' });
  }
};

// Helper to sync package into services table
const syncPackageToService = async (pkgName, pkgDesc, pkgPrice, isActive = true, oldPkgName = null) => {
  try {
    // Dynamically find the Bridal Packages category ID
    const [cats] = await db.execute("SELECT id FROM service_categories WHERE LOWER(name) LIKE '%bridal%' ORDER BY id ASC LIMIT 1");
    const bridalCatId = cats.length > 0 ? cats[0].id : 4;

    // Check if service exists under either new name or old name
    const searchName = oldPkgName || pkgName;
    const [existing] = await db.execute('SELECT id FROM services WHERE name = ?', [searchName]);

    if (existing.length > 0) {
      await db.execute(
        'UPDATE services SET category_id = ?, name = ?, description = ?, price = ?, is_active = ?, tag = ? WHERE id = ?',
        [bridalCatId, pkgName.trim(), pkgDesc || '', parseFloat(pkgPrice), isActive ? 1 : 0, 'BRIDAL PACKAGE', existing[0].id]
      );
    } else {
      await db.execute(
        'INSERT INTO services (category_id, name, description, price, duration_minutes, is_active, tag, perk) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [bridalCatId, pkgName.trim(), pkgDesc || '', parseFloat(pkgPrice), 180, isActive ? 1 : 0, 'BRIDAL PACKAGE', 'Full Luxury Bridal Suite & Styling']
      );
    }
  } catch (err) {
    console.error('Error syncing package to services:', err);
  }
};

// Create a new package (Admin only)
const createPackage = async (req, res) => {
  try {
    const { name, description, price, is_active } = req.body;
    
    if (!name || price === undefined || price === null || price === '') {
      return res.status(400).json({ message: 'Name and price are required.' });
    }

    const activeFlag = is_active === undefined ? 1 : (is_active ? 1 : 0);

    const [result] = await db.execute(
      'INSERT INTO bridal_packages (name, description, price, is_active) VALUES (?, ?, ?, ?)',
      [name.trim(), description || '', parseFloat(price), activeFlag]
    );

    await syncPackageToService(name, description, price, activeFlag);

    res.status(201).json({ message: 'Package created successfully', id: result.insertId });
  } catch (error) {
    console.error('Error creating package:', error);
    res.status(500).json({ message: 'Error creating package' });
  }
};

// Update package (Admin only)
const updatePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, is_active } = req.body;

    const [existing] = await db.execute('SELECT name FROM bridal_packages WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }
    const oldName = existing[0].name;

    const activeFlag = is_active ? 1 : 0;

    const [result] = await db.execute(
      'UPDATE bridal_packages SET name = ?, description = ?, price = ?, is_active = ? WHERE id = ?',
      [name.trim(), description || '', parseFloat(price), activeFlag, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }

    await syncPackageToService(name, description, price, activeFlag, oldName);

    res.json({ message: 'Package updated successfully' });
  } catch (error) {
    console.error('Error updating package:', error);
    res.status(500).json({ message: 'Error updating package' });
  }
};

// Delete package (Admin only)
const deletePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db.execute('SELECT name FROM bridal_packages WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }
    const pkgName = existing[0].name;

    await db.execute('DELETE FROM bridal_packages WHERE id = ?', [id]);

    // Also remove or deactivate the synced service
    await db.execute('DELETE FROM services WHERE name = ? AND tag = ?', [pkgName, 'BRIDAL PACKAGE']);

    res.json({ message: 'Package deleted successfully' });
  } catch (error) {
    console.error('Error deleting package:', error);
    res.status(500).json({ message: 'Error deleting package' });
  }
};

module.exports = {
  getActivePackages,
  getAllPackages,
  createPackage,
  updatePackage,
  deletePackage
};
