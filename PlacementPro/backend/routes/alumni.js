const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { logAction } = require('../utils/audit');

const router = express.Router();
router.use(authenticate, authorize('alumni'));

// ─── ALUMNI PROFILE ──────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT a.*, u.email FROM Alumni a JOIN Users u ON a.user_id = u.id WHERE a.user_id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Profile not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching profile' });
  }
});

router.put('/profile', async (req, res) => {
  const { name, company, designation, graduation_year, branch, phone, linkedin, bio, mentorship_available, available_for_mentoring, skills } = req.body;
  try {
    await pool.execute(
      `UPDATE Alumni SET name=COALESCE(?,name), company=COALESCE(?,company), designation=COALESCE(?,designation),
       graduation_year=COALESCE(?,graduation_year), branch=COALESCE(?,branch), phone=COALESCE(?,phone),
       linkedin=COALESCE(?,linkedin), bio=COALESCE(?,bio), 
       mentorship_available=COALESCE(?,mentorship_available),
       skills=COALESCE(?,skills),
       updated_at=NOW() WHERE user_id=?`,
      [
        name || null,
        company || null,
        designation || null,
        graduation_year || null,
        branch || null,
        phone || null,
        linkedin || null,
        bio || null,
        (mentorship_available !== undefined ? mentorship_available : (available_for_mentoring !== undefined ? available_for_mentoring : null)),
        skills ? JSON.stringify(skills) : null,
        req.user.id
      ]
    );
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating profile' });
  }
});

// ─── JOB REFERRALS ───────────────────────────────────────────
router.get('/referrals', async (req, res) => {
  try {
    const [referrals] = await pool.execute(
      'SELECT * FROM JobReferrals WHERE alumni_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ success: true, data: referrals });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching referrals' });
  }
});

router.post('/referrals', [
  body('title').trim().notEmpty(),
  body('company').trim().notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { title, company, location, description, requirements, salary_range, job_type, apply_link, deadline } = req.body;
  try {
    const [result] = await pool.execute(
      `INSERT INTO JobReferrals (alumni_id, title, company, location, description, requirements, salary_range, job_type, apply_link, deadline)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, title, company, location, description, requirements, salary_range, job_type || 'full-time', apply_link, deadline || null]
    );
    await logAction(req.user.id, 'POST_REFERRAL', 'JobReferrals', result.insertId, { title, company }, req);
    res.status(201).json({ success: true, id: result.insertId, message: 'Referral posted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error posting referral' });
  }
});

router.put('/referrals/:id', async (req, res) => {
  const { is_active } = req.body;
  try {
    await pool.execute('UPDATE JobReferrals SET is_active=? WHERE id=? AND alumni_id=?', [is_active, req.params.id, req.user.id]);
    res.json({ success: true, message: 'Referral updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating referral' });
  }
});

router.delete('/referrals/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM JobReferrals WHERE id=? AND alumni_id=?', [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Referral deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting referral' });
  }
});

// ─── MENTORSHIP SLOTS ────────────────────────────────────────
router.get('/mentorship/slots', async (req, res) => {
  try {
    const [slots] = await pool.execute(`
      SELECT ms.*, s.name as booked_by_name, u.email as booked_by_email
      FROM MentorshipSlots ms
      LEFT JOIN Students s ON ms.booked_by = s.user_id
      LEFT JOIN Users u ON s.user_id = u.id
      WHERE ms.alumni_id = ? AND ms.start_time >= NOW()
      ORDER BY ms.start_time
    `, [req.user.id]);
    res.json({ success: true, data: slots });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching slots' });
  }
});

router.post('/mentorship/slots', [
  body('start_time').isISO8601(),
  body('end_time').isISO8601()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { start_time, end_time, topic, mode, meeting_link } = req.body;
  try {
    const [result] = await pool.execute(
      `INSERT INTO MentorshipSlots (alumni_id, start_time, end_time, topic, mode, meeting_link)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, start_time, end_time, topic, mode || 'video', meeting_link]
    );
    res.status(201).json({ success: true, id: result.insertId, message: 'Slot added' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error adding slot' });
  }
});

module.exports = router;
