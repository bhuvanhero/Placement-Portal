const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const VerificationController = require('../controllers/verificationController');
const { logAction } = require('../utils/audit');
require('dotenv').config();

const router = express.Router();

// POST /api/auth/signup
router.post('/signup', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['student', 'alumni', 'tpo']).withMessage('Invalid role'),
  body('name').trim().notEmpty().withMessage('Name required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { email, password, role, name, cgpa, backlogs, branch, batch_year, phone,
          roll_number, company, designation, graduation_year } = req.body;

  try {
    const [existing] = await pool.execute('SELECT id FROM Users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [userResult] = await pool.execute(
      'INSERT INTO Users (email, password, role) VALUES (?, ?, ?)',
      [email, hashedPassword, role]
    );
    const userId = userResult.insertId;

    if (role === 'student') {
      await pool.execute(
        `INSERT INTO Students (user_id, name, cgpa, backlogs, branch, batch_year, phone, roll_number) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, name, cgpa || 0, backlogs || 0, branch || null, batch_year || null, phone || null, roll_number || null]
      );
      // Auto-generate Portfolio QR for new student
      try {
        await VerificationController.generatePortfolioQR(userId);
      } catch (e) {
        console.error("Signup QR generation failed:", e);
      }
    } else if (role === 'alumni') {
      await pool.execute(
        `INSERT INTO Alumni (user_id, name, company, designation, graduation_year, phone) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, name, company || null, designation || null, graduation_year || null, phone || null]
      );
    } else if (role === 'tpo') {
      await pool.execute(
        `INSERT INTO TPOProfiles (user_id, name) VALUES (?, ?)`,
        [userId, name]
      );
    }

    await logAction(userId, 'SIGNUP', 'Users', userId, { email, role }, req);

    const token = jwt.sign({ id: userId, email, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
    res.status(201).json({ success: true, message: 'Account created successfully', token, role });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ success: false, message: 'Server error during signup' });
  }
});

// POST /api/auth/login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { email, password } = req.body;
  try {
    const [users] = await pool.execute('SELECT * FROM Users WHERE email = ? AND is_active = TRUE', [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = users[0];
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    await logAction(user.id, 'LOGIN', 'Users', user.id, { email }, req);

    let profile = null;
    if (user.role === 'student') {
      const [rows] = await pool.execute('SELECT * FROM Students WHERE user_id = ?', [user.id]);
      profile = rows[0] || null;
    } else if (user.role === 'alumni') {
      const [rows] = await pool.execute('SELECT * FROM Alumni WHERE user_id = ?', [user.id]);
      profile = rows[0] || null;
    } else if (user.role === 'tpo') {
      const [rows] = await pool.execute('SELECT * FROM TPOProfiles WHERE user_id = ?', [user.id]);
      profile = rows[0] || null;
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
    res.json({ success: true, token, role: user.role, profile });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').authenticate, async (req, res) => {
  try {
    const [users] = await pool.execute('SELECT id, email, role, created_at FROM Users WHERE id = ?', [req.user.id]);
    if (users.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: users[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
