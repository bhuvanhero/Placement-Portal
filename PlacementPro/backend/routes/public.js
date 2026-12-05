// Public routes (no auth required)
const express = require('express');
const pool = require('../config/database');

const router = express.Router();

// GET /api/public/referrals - all active job referrals (visible to students)
router.get('/referrals', async (req, res) => {
  try {
    const [referrals] = await pool.execute(`
      SELECT jr.*, a.name as alumni_name, a.company as alumni_company, a.designation as alumni_designation
      FROM JobReferrals jr
      JOIN Alumni a ON jr.alumni_id = a.user_id
      WHERE jr.is_active = TRUE AND (jr.deadline IS NULL OR jr.deadline >= CURDATE())
      ORDER BY jr.created_at DESC
    `);
    res.json({ success: true, data: referrals });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching referrals' });
  }
});

// GET /api/public/mentors - available alumni mentors
router.get('/mentors', async (req, res) => {
  try {
    const [mentors] = await pool.execute(`
      SELECT a.user_id, a.name, a.company, a.designation, a.graduation_year, 
             a.branch, a.linkedin, a.bio, COUNT(ms.id) as available_slots
      FROM Alumni a
      LEFT JOIN MentorshipSlots ms ON a.user_id = ms.alumni_id 
        AND ms.is_booked = FALSE AND ms.start_time > NOW()
      WHERE a.mentorship_available = TRUE
      GROUP BY a.user_id
      ORDER BY available_slots DESC
    `);
    res.json({ success: true, data: mentors });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching mentors' });
  }
});

// GET /api/public/mentor/:id/slots - available slots for a mentor
router.get('/mentor/:id/slots', async (req, res) => {
  try {
    const [slots] = await pool.execute(
      'SELECT * FROM MentorshipSlots WHERE alumni_id=? AND is_booked=FALSE AND start_time>NOW() ORDER BY start_time',
      [req.params.id]
    );
    res.json({ success: true, data: slots });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching slots' });
  }
});

// POST /api/public/mentor/:slotId/book - book a mentorship slot (student auth)
router.post('/mentor/book/:slotId', require('../middleware/auth').authenticate, async (req, res) => {
  const { id: studentId, role } = req.user;
  if (role !== 'student') return res.status(403).json({ success: false, message: 'Only students can book slots' });
  try {
    const [slot] = await pool.execute('SELECT * FROM MentorshipSlots WHERE id=? AND is_booked=FALSE', [req.params.slotId]);
    if (slot.length === 0) return res.status(404).json({ success: false, message: 'Slot not available' });

    await pool.execute(
      'UPDATE MentorshipSlots SET is_booked=TRUE, booked_by=?, status="booked" WHERE id=?',
      [studentId, req.params.slotId]
    );

    const [alumniUser] = await pool.execute('SELECT user_id FROM MentorshipSlots WHERE id=?', [req.params.slotId]);
    if (alumniUser.length > 0) {
      await pool.execute(
        `INSERT INTO Notifications (user_id, title, message, type) VALUES (?, ?, ?, 'system')`,
        [alumniUser[0].alumni_id, 'Slot Booked!',
         `A student has booked your mentorship slot on ${new Date(slot[0].start_time).toLocaleString('en-IN')}`]
      );
    }
    res.json({ success: true, message: 'Slot booked successfully!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error booking slot' });
  }
});

// GET /api/public/profile/:studentId - Verified student profile for QR scan
router.get('/profile/:studentId', async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT s.user_id, s.name, s.roll_number, s.branch, s.linkedin, s.github, 
             s.portfolio_url, s.awards_count, s.qr_code_path, s.verification_score,
             u.email
      FROM Students s
      JOIN Users u ON s.user_id = u.id
      WHERE s.user_id = ?
    `, [req.params.studentId]);

    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Verified profile not found' });
    
    const [certs] = await pool.execute(
      'SELECT title, issuer, issue_date, verification_status FROM Certifications WHERE student_id = ? AND verification_status = "verified"',
      [req.params.studentId]
    );

    const [achievements] = await pool.execute(
      'SELECT title, description, category, date, link FROM Achievements WHERE student_id = ? ORDER BY date DESC',
      [req.params.studentId]
    );

    res.json({ 
      success: true, 
      student: rows[0],
      certifications: certs,
      achievements: achievements
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching public profile' });
  }
});

module.exports = router;
