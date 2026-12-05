const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const VerificationController = require('../controllers/verificationController');
const mailer = require('../utils/mailer');
const { logAction } = require('../utils/audit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();
router.use(authenticate, authorize('student'));

// Multer config for resume upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads/resumes');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `resume_${req.user.id}_${Date.now()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files allowed'));
  }
});

const uploadCert = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(__dirname, '../../uploads/certs');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `cert_${req.user.id}_${Date.now()}${ext}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Invalid certificate format (PDF/JPG/PNG only)'));
  }
});

// ─── PROFILE ─────────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT s.*, u.email FROM Students s JOIN Users u ON s.user_id = u.id WHERE s.user_id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Profile not found' });
    const student = rows[0];

    // Auto-generate Portfolio QR if missing
    if (!student.qr_code_path) {
      try {
        const qrPath = await VerificationController.generatePortfolioQR(req.user.id);
        student.qr_code_path = qrPath;
      } catch (e) {
        console.error("Auto-QR error:", e);
      }
    }
    if (student.skills && typeof student.skills === 'string') {
      try {
        student.skills = JSON.parse(student.skills);
      } catch (e) {
        student.skills = [];
      }
    } else if (student.skills === null) {
      student.skills = [];
    }
    res.json({ success: true, data: student });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching profile' });
  }
});

router.put('/profile', [
  body('cgpa').optional().isFloat({ min: 0, max: 10 }),
  body('backlogs').optional().isInt({ min: 0 }),
  body('phone').optional().matches(/^[0-9]{10}$/).withMessage('Invalid phone number')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const [existing] = await pool.execute('SELECT profile_verified FROM Students WHERE user_id = ?', [req.user.id]);
    if (existing.length > 0 && existing[0].profile_verified) {
      return res.status(403).json({ success: false, message: 'Profile is locked after verification. Contact TPO.' });
    }

    const { 
      name, cgpa, backlogs, branch, batch_year, phone, linkedin, github, 
      portfolio_url, skills, roll_number,
      tenth_marks, twelfth_marks, resume_summary, resume_experience, 
      resume_projects, resume_achievements
    } = req.body;
    
    await pool.execute(
      `UPDATE Students SET 
       name=COALESCE(?,name), cgpa=COALESCE(?,cgpa), backlogs=COALESCE(?,backlogs),
       branch=COALESCE(?,branch), batch_year=COALESCE(?,batch_year), phone=COALESCE(?,phone),
       linkedin=COALESCE(?,linkedin), github=COALESCE(?,github), portfolio_url=COALESCE(?,portfolio_url),
       skills=COALESCE(?,skills), roll_number=COALESCE(?,roll_number),
       tenth_marks=COALESCE(?,tenth_marks), twelfth_marks=COALESCE(?,twelfth_marks),
       resume_summary=COALESCE(?,resume_summary), resume_experience=COALESCE(?,resume_experience),
       resume_projects=COALESCE(?,resume_projects), resume_achievements=COALESCE(?,resume_achievements),
       profile_complete=TRUE, updated_at=NOW() WHERE user_id=?`,
      [
        name || null,
        cgpa || null,
        backlogs ?? null,
        branch || null,
        batch_year || null,
        phone || null,
        linkedin || null,
        github || null,
        portfolio_url || null,
        skills ? JSON.stringify(skills) : null,
        roll_number || null,
        tenth_marks || null,
        twelfth_marks || null,
        resume_summary || null,
        resume_experience || null,
        resume_projects || null,
        resume_achievements || null,
        req.user.id
      ]
    );

    // Ensure QR is generated if missing (lazy catch-up during update)
    const [check] = await pool.query('SELECT qr_code_path FROM Students WHERE user_id = ?', [req.user.id]);
    if (check.length > 0 && !check[0].qr_code_path) {
      try {
        await VerificationController.generatePortfolioQR(req.user.id);
      } catch (e) {
        console.error("Update QR generation failed:", e);
      }
    }

    await logAction(req.user.id, 'UPDATE_PROFILE', 'Students', req.user.id, {}, req);
    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ success: false, message: 'Error updating profile' });
  }
});

// ─── RESUME UPLOAD ───────────────────────────────────────────
router.post('/resume/upload', upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  try {
    const resumePath = `/uploads/resumes/${req.file.filename}`;
    await pool.execute('UPDATE Students SET resume_path = ? WHERE user_id = ?', [resumePath, req.user.id]);
    await logAction(req.user.id, 'UPLOAD_RESUME', 'Students', req.user.id, { path: resumePath }, req);
    res.json({ success: true, message: 'Resume uploaded', resume_path: resumePath });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error saving resume path' });
  }
});

// ─── ELIGIBLE DRIVES ─────────────────────────────────────────
router.get('/drives', async (req, res) => {
  try {
    const [student] = await pool.execute('SELECT * FROM Students WHERE user_id = ?', [req.user.id]);
    if (student.length === 0) return res.status(404).json({ success: false, message: 'Student profile not found' });

    const s = student[0];
    const [drives] = await pool.execute(`
      SELECT rd.*, c.name as company_name, c.logo_url, c.industry,
             CASE WHEN a.id IS NOT NULL THEN TRUE ELSE FALSE END as applied,
             a.status as application_status
      FROM RecruitmentDrives rd
      JOIN Companies c ON rd.company_id = c.id
      LEFT JOIN Applications a ON rd.id = a.drive_id AND a.student_id = ?
      WHERE rd.status IN ('active','upcoming')
        AND rd.min_cgpa <= ?
        AND rd.max_backlogs >= ?
        AND (rd.eligible_branches IS NULL OR rd.eligible_branches = '[]'
             OR JSON_CONTAINS(rd.eligible_branches, JSON_QUOTE(?)))
      ORDER BY rd.application_deadline ASC
    `, [req.user.id, s.cgpa, s.backlogs, s.branch]);

    res.json({ success: true, data: drives });
  } catch (err) {
    console.error('Drives fetch error:', err);
    res.status(500).json({ success: false, message: 'Error fetching drives' });
  }
});

// ─── APPLICATIONS ────────────────────────────────────────────
router.post('/apply/:driveId', async (req, res) => {
  try {
    const [studentRows] = await pool.execute(
      'SELECT s.*, u.email FROM Students s JOIN Users u ON s.user_id = u.id WHERE s.user_id = ?',
      [req.user.id]
    );
    if (studentRows.length === 0) return res.status(404).json({ success: false, message: 'Student profile not found' });

    const [driveRows] = await pool.execute(
      'SELECT rd.*, c.name as company_name FROM RecruitmentDrives rd JOIN Companies c ON rd.company_id = c.id WHERE rd.id = ?',
      [req.params.driveId]
    );
    if (driveRows.length === 0) return res.status(404).json({ success: false, message: 'Drive not found' });

    const s = studentRows[0];
    const d = driveRows[0];

    // Allow applying to active and upcoming drives
    if (!['active', 'upcoming'].includes(d.status)) {
      return res.status(400).json({ success: false, message: 'This drive is no longer accepting applications' });
    }

    // Check application deadline
    if (new Date(d.application_deadline) < new Date()) {
      return res.status(400).json({ success: false, message: 'Application deadline has passed' });
    }

    // Robust branch parsing
    let branches = [];
    try {
      branches = typeof d.eligible_branches === 'string' 
        ? JSON.parse(d.eligible_branches || '[]') 
        : (d.eligible_branches || []);
    } catch (e) { branches = []; }

    if (s.cgpa < d.min_cgpa) return res.status(400).json({ success: false, message: `Minimum CGPA required: ${d.min_cgpa}` });
    if (s.backlogs > d.max_backlogs) return res.status(400).json({ success: false, message: `Maximum backlogs allowed: ${d.max_backlogs}` });
    if (branches.length > 0 && !branches.includes(s.branch)) {
      return res.status(400).json({ success: false, message: 'Your branch is not eligible for this drive' });
    }

    const [result] = await pool.execute(
      'INSERT INTO Applications (student_id, drive_id) VALUES (?, ?)',
      [req.user.id, req.params.driveId]
    );

    // Trigger Email Notification (Non-blocking)
    mailer.sendApplicationEmail(s.email, s.name, d).catch(err => console.error('Email send failed:', err));

    await logAction(req.user.id, 'APPLY_DRIVE', 'Applications', result.insertId, { drive_id: req.params.driveId }, req);
    res.status(201).json({ success: true, message: 'Applied successfully. Confirmation email sent!', id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Already applied to this drive' });
    console.error('Apply error:', err);
    res.status(500).json({ success: false, message: 'Error applying to drive' });
  }
});

router.get('/applications', async (req, res) => {
  try {
    const [applications] = await pool.execute(`
      SELECT a.*, rd.title as drive_title, rd.drive_date, rd.venue,
             c.name as company_name, c.logo_url, c.industry, rd.salary_package,
             i.interview_type, i.scheduled_time, i.mode as interview_mode
      FROM Applications a
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id
      JOIN Companies c ON rd.company_id = c.id
      LEFT JOIN Interviews i ON i.application_id = a.id
      WHERE a.student_id = ?
      ORDER BY a.applied_at DESC
    `, [req.user.id]);
    res.json({ success: true, data: applications });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching applications' });
  }
});

// ─── INTERVIEWS ──────────────────────────────────────────────
router.get('/interviews', async (req, res) => {
  try {
    const [interviews] = await pool.execute(`
      SELECT i.*, rd.title as drive_title, c.name as company_name
      FROM Interviews i
      JOIN Applications a ON i.application_id = a.id
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id
      JOIN Companies c ON rd.company_id = c.id
      WHERE a.student_id = ? AND i.status = 'scheduled'
      ORDER BY i.scheduled_time
    `, [req.user.id]);
    res.json({ success: true, data: interviews });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching interviews' });
  }
});

// ─── NOTIFICATIONS ───────────────────────────────────────────
router.get('/notifications', async (req, res) => {
  try {
    const [notifs] = await pool.execute(
      'SELECT * FROM Notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );
    res.json({ success: true, data: notifs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching notifications' });
  }
});

router.put('/notifications/:id/read', async (req, res) => {
  try {
    await pool.execute('UPDATE Notifications SET is_read=TRUE WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error marking notification as read' });
  }
});

router.put('/notifications/read-all', async (req, res) => {
  try {
    await pool.execute('UPDATE Notifications SET is_read=TRUE WHERE user_id=?', [req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error' });
  }
});

// ─── VÆLIQ-QR VERIFICATION ──────────────────────────────────
router.post('/verify', uploadCert.single('certificate'), VerificationController.uploadAndVerify);
router.get('/verification-status', VerificationController.getVerificationStatus);

// ─── ACHIEVEMENTS ───────────────────────────────────────────
router.get('/achievements', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM Achievements WHERE student_id = ? ORDER BY date DESC', [req.user.id]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error' });
  }
});

router.post('/achievements', async (req, res) => {
  const { title, description, category, date, link } = req.body;
  try {
    const [result] = await pool.execute(
      'INSERT INTO Achievements (student_id, title, description, category, date, link) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, title, description, category, date || null, link || null]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error saving achievement' });
  }
});

router.delete('/achievements/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM Achievements WHERE id=? AND student_id=?', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error delete' });
  }
});

module.exports = router;
