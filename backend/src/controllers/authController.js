const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Register a new customer (Strictly adds to users table)
const register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    // 1. Basic validation
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please provide all required fields (name, email, password).' });
    }

    // 2. Check if email already exists in users or staff
    const [existingUsers] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    const [existingStaff] = await db.execute('SELECT id FROM staff WHERE email = ?', [email]);
    if (existingUsers.length > 0 || existingStaff.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // 3. Hash the password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // 4. Insert into users table as a customer
    const [result] = await db.execute(
      'INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, phone || null, 'customer']
    );

    res.status(201).json({ message: 'Registration successful. You can now log in.' });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'An error occurred during registration.' });
  }
};

// Login an existing user (Customer/Admin from users table, Stylist/Staff from staff table)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide both email and password.' });
    }

    let account = null;
    let isStaff = false;

    // 1. Find account in users table (Customers and Admins)
    const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length > 0) {
      account = users[0];
      isStaff = false;
    } else {
      // 2. If not found in users, check staff table (Stylists and Receptionists)
      const [staffList] = await db.execute('SELECT * FROM staff WHERE email = ?', [email]);
      if (staffList.length > 0) {
        account = staffList[0];
        isStaff = true;
      }
    }

    if (!account) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 3. Check account status
    if (account.status !== 'active') {
      return res.status(403).json({ message: 'Your account is disabled. Please contact the administrator.' });
    }

    // 4. Verify password
    const isMatch = await bcrypt.compare(password, account.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 5. Generate JWT
    const payload = {
      id: account.id,
      role: account.role,
      isStaff
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });

    // 6. Send response
    res.json({
      message: 'Login successful.',
      token,
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
        isStaff
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'An error occurred during login.' });
  }
};

module.exports = {
  register,
  login
};
