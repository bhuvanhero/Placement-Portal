const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { logAction } = require('../utils/audit');
const { sendDriveNotification } = require('../utils/mailer');

const router = express.Router();
router.use(authenticate, authorize('tpo'));

// ─── DASHBOARD ANALYTICS ─────────────────────────────────────
router.get('/analytics', async (req, res) => {
  try {
    const [[{ total_students }]] = await pool.execute('SELECT COUNT(*) as total_students FROM Students');
    const [[{ placed_students }]] = await pool.execute("SELECT COUNT(DISTINCT student_id) as placed_students FROM Applications WHERE status = 'selected'");
    const [[{ total_drives }]] = await pool.execute('SELECT COUNT(*) as total_drives FROM RecruitmentDrives');
    const [[{ active_drives }]] = await pool.execute("SELECT COUNT(*) as active_drives FROM RecruitmentDrives WHERE status = 'active'");
    const [[{ total_companies }]] = await pool.execute('SELECT COUNT(*) as total_companies FROM Companies');
    const [[{ avg_package }]] = await pool.execute(`
      SELECT AVG(rd.salary_package) as avg_package 
      FROM Applications a 
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id 
      WHERE a.status = 'selected'
    `);

    const [branch_stats] = await pool.execute(`
      SELECT s.branch, COUNT(*) as total, 
             SUM(CASE WHEN a.status = 'selected' THEN 1 ELSE 0 END) as placed
      FROM Students s
      LEFT JOIN Applications a ON s.user_id = a.student_id
      GROUP BY s.branch
    `);

    const [monthly_placements] = await pool.execute(`
      SELECT DATE_FORMAT(applied_at, '%Y-%m') as month, COUNT(*) as applications,
             SUM(CASE WHEN status = 'selected' THEN 1 ELSE 0 END) as placements
      FROM Applications
      GROUP BY DATE_FORMAT(applied_at, '%Y-%m')
      ORDER BY month DESC LIMIT 12
    `);

    const [top_companies] = await pool.execute(`
      SELECT c.name, COUNT(*) as hires, rd.salary_package
      FROM Applications a
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id
      JOIN Companies c ON rd.company_id = c.id
      WHERE a.status = 'selected'
      GROUP BY c.id, c.name, rd.salary_package
      ORDER BY hires DESC LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        summary: { total_students, placed_students, total_drives, active_drives, total_companies, avg_package },
        branch_stats, monthly_placements, top_companies
      }
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ success: false, message: 'Error fetching analytics' });
  }
});

// ─── STUDENT MANAGEMENT ──────────────────────────────────────
router.get('/students', async (req, res) => {
  try {
    const [students] = await pool.execute(`
      SELECT s.*, u.email FROM Students s 
      JOIN Users u ON s.user_id = u.id 
      ORDER BY s.name
    `);
    res.json({ success: true, data: students });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching students' });
  }
});

// Eligibility Engine: filter students by drive criteria
router.get('/students/eligible/:driveId', async (req, res) => {
  try {
    const [drives] = await pool.execute('SELECT * FROM RecruitmentDrives WHERE id = ?', [req.params.driveId]);
    if (drives.length === 0) return res.status(404).json({ success: false, message: 'Drive not found' });

    const drive = drives[0];
    const branches = JSON.parse(drive.eligible_branches || '[]');
    const branchPlaceholders = branches.map(() => '?').join(',');

    let query = `
      SELECT s.*, u.email, 
        CASE WHEN a.id IS NOT NULL THEN TRUE ELSE FALSE END as already_applied
      FROM Students s 
      JOIN Users u ON s.user_id = u.id
      LEFT JOIN Applications a ON s.user_id = a.student_id AND a.drive_id = ?
      WHERE s.cgpa >= ? AND s.backlogs <= ?
    `;
    const params = [drive.id, drive.min_cgpa, drive.max_backlogs];

    if (branches.length > 0) {
      query += ` AND s.branch IN (${branchPlaceholders})`;
      params.push(...branches);
    }
    query += ' ORDER BY s.cgpa DESC';

    const [students] = await pool.execute(query, params);
    res.json({ success: true, data: students, count: students.length, drive });
  } catch (err) {
    console.error('Eligible students error:', err);
    res.status(500).json({ success: false, message: 'Error fetching eligible students' });
  }
});

// Real-time eligibility count (for criteria engine)
router.post('/students/filter', async (req, res) => {
  const { min_cgpa = 0, max_backlogs = 10, branches = [], batch_year } = req.body;
  try {
    let query = 'SELECT COUNT(*) as count FROM Students WHERE cgpa >= ? AND backlogs <= ?';
    const params = [min_cgpa, max_backlogs];
    if (branches.length > 0) {
      query += ` AND branch IN (${branches.map(() => '?').join(',')})`;
      params.push(...branches);
    }
    if (batch_year) { query += ' AND batch_year = ?'; params.push(batch_year); }

    const [[{ count }]] = await pool.execute(query, params);
    
    const [studentList] = await pool.execute(
      query.replace('COUNT(*) as count', 's.user_id, s.name, s.cgpa, s.branch, u.email FROM Students s JOIN Users u ON s.user_id = u.id WHERE s.cgpa >= ? AND s.backlogs <= ?').replace('FROM Students', ''),
      params
    );
    res.json({ success: true, count, students: studentList });
  } catch (err) {
    console.error('Filter error:', err);
    // Fallback simple query
    try {
      const [[{ count }]] = await pool.execute(
        'SELECT COUNT(*) as count FROM Students WHERE cgpa >= ? AND backlogs <= ?',
        [min_cgpa, max_backlogs]
      );
      res.json({ success: true, count });
    } catch (e) {
      res.status(500).json({ success: false, message: 'Filter error' });
    }
  }
});

// Verify student profile
router.put('/students/:id/verify', async (req, res) => {
  try {
    await pool.execute('UPDATE Students SET profile_verified = TRUE WHERE user_id = ?', [req.params.id]);
    await logAction(req.user.id, 'VERIFY_PROFILE', 'Students', req.params.id, {}, req);
    res.json({ success: true, message: 'Student profile verified' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Verification error' });
  }
});

// ─── TPO PROFILE ─────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT tp.*, u.email FROM TPOProfiles tp JOIN Users u ON tp.user_id = u.id WHERE tp.user_id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Profile not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching profile' });
  }
});

router.put('/profile', async (req, res) => {
  const { name, phone, designation, department } = req.body;
  try {
    await pool.execute(
      `UPDATE TPOProfiles SET 
       name=COALESCE(?,name), phone=COALESCE(?,phone), 
       designation=COALESCE(?,designation), department=COALESCE(?,department),
       updated_at=NOW() WHERE user_id=?`,
      [name || null, phone || null, designation || null, department || null, req.user.id]
    );
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating profile' });
  }
});

// ─── COMPANY MANAGEMENT ──────────────────────────────────────
router.get('/companies', async (req, res) => {
  try {
    const [companies] = await pool.execute('SELECT * FROM Companies ORDER BY name');
    res.json({ success: true, data: companies });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching companies' });
  }
});

router.post('/companies', [
  body('name').trim().notEmpty(),
  body('salary_package').optional().isNumeric()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { name, description, website, industry, requirements, salary_package } = req.body;
  try {
    const [result] = await pool.execute(
      'INSERT INTO Companies (name, description, website, industry, requirements, salary_package) VALUES (?, ?, ?, ?, ?, ?)',
      [name, description, website, industry, requirements, salary_package || null]
    );
    await logAction(req.user.id, 'CREATE_COMPANY', 'Companies', result.insertId, { name }, req);
    res.status(201).json({ success: true, id: result.insertId, message: 'Company added' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error creating company' });
  }
});

// ─── RECRUITMENT DRIVES ──────────────────────────────────────
router.get('/drives', async (req, res) => {
  try {
    const [drives] = await pool.execute(`
      SELECT rd.*, c.name as company_name, c.logo_url,
             COUNT(DISTINCT a.id) as application_count
      FROM RecruitmentDrives rd
      JOIN Companies c ON rd.company_id = c.id
      LEFT JOIN Applications a ON rd.id = a.drive_id
      GROUP BY rd.id
      ORDER BY rd.created_at DESC
    `);
    res.json({ success: true, data: drives });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching drives' });
  }
});

router.post('/drives', [
  body('title').trim().notEmpty(),
  body('company_id').isInt(),
  body('min_cgpa').isFloat({ min: 0, max: 10 }),
  body('max_backlogs').isInt({ min: 0 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { company_id, title, description, min_cgpa, max_backlogs, eligible_branches,
          application_deadline, drive_date, venue, salary_package, job_type } = req.body;
  try {
    const [result] = await pool.execute(
      `INSERT INTO RecruitmentDrives 
       (company_id, title, description, min_cgpa, max_backlogs, eligible_branches, 
        application_deadline, drive_date, venue, salary_package, job_type, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [company_id, title, description, min_cgpa, max_backlogs,
       JSON.stringify(eligible_branches || []), application_deadline, drive_date,
       venue, salary_package, job_type || 'full-time', req.user.id]
    );
    await logAction(req.user.id, 'CREATE_DRIVE', 'RecruitmentDrives', result.insertId, { title }, req);
    res.status(201).json({ success: true, id: result.insertId, message: 'Drive created successfully' });
  } catch (err) {
    console.error('Create drive error:', err);
    res.status(500).json({ success: false, message: 'Error creating drive' });
  }
});

router.put('/drives/:id', async (req, res) => {
  const { status, title, description, min_cgpa, max_backlogs, eligible_branches, application_deadline, salary_package } = req.body;
  try {
    await pool.execute(
      `UPDATE RecruitmentDrives SET status=COALESCE(?,status), title=COALESCE(?,title), 
       min_cgpa=COALESCE(?,min_cgpa), max_backlogs=COALESCE(?,max_backlogs),
       salary_package=COALESCE(?,salary_package), updated_at=NOW() WHERE id=?`,
      [status, title, min_cgpa, max_backlogs, salary_package, req.params.id]
    );
    res.json({ success: true, message: 'Drive updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating drive' });
  }
});

// Notify eligible students for a drive
router.post('/drives/:id/notify', async (req, res) => {
  try {
    const [drives] = await pool.execute(`
      SELECT rd.*, c.name as company_name FROM RecruitmentDrives rd
      JOIN Companies c ON rd.company_id = c.id WHERE rd.id = ?
    `, [req.params.id]);
    if (drives.length === 0) return res.status(404).json({ success: false, message: 'Drive not found' });
    const drive = drives[0];

    const branches = JSON.parse(drive.eligible_branches || '[]');
    let query = `SELECT s.user_id, s.name, u.email FROM Students s 
                 JOIN Users u ON s.user_id = u.id 
                 WHERE s.cgpa >= ? AND s.backlogs <= ?`;
    const params = [drive.min_cgpa, drive.max_backlogs];
    if (branches.length > 0) {
      query += ` AND s.branch IN (${branches.map(() => '?').join(',')})`;
      params.push(...branches);
    }

    const [students] = await pool.execute(query, params);
    let notified = 0;

    for (const student of students) {
      await pool.execute(
        `INSERT IGNORE INTO Notifications (user_id, title, message, type) VALUES (?, ?, ?, 'drive')`,
        [student.user_id, `New Drive: ${drive.title}`,
         `You are eligible for ${drive.company_name} - ${drive.title}. Apply before ${new Date(drive.application_deadline).toLocaleDateString()}!`]
      );
      // sendDriveNotification(student.email, student.name, drive); // Uncomment when SMTP configured
      notified++;
    }

    await logAction(req.user.id, 'NOTIFY_STUDENTS', 'RecruitmentDrives', drive.id, { notified }, req);
    res.json({ success: true, message: `Notified ${notified} eligible students`, notified });
  } catch (err) {
    console.error('Notify error:', err);
    res.status(500).json({ success: false, message: 'Notification error' });
  }
});

// ─── INTERVIEW SCHEDULING ────────────────────────────────────
router.get('/interviews', async (req, res) => {
  try {
    const [interviews] = await pool.execute(`
      SELECT i.*, s.name as student_name, u.email as student_email,
             rd.title as drive_title, c.name as company_name
      FROM Interviews i
      JOIN Applications a ON i.application_id = a.id
      JOIN Students s ON a.student_id = s.user_id
      JOIN Users u ON s.user_id = u.id
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id
      JOIN Companies c ON rd.company_id = c.id
      ORDER BY i.scheduled_time
    `);
    res.json({ success: true, data: interviews });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching interviews' });
  }
});

router.post('/interviews', [
  body('application_id').isInt(),
  body('scheduled_time').isISO8601(),
  body('interview_type').isIn(['aptitude','technical','hr','final'])
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  const { application_id, interview_type, scheduled_time, duration_mins, venue, mode, interviewer } = req.body;
  try {
    // Conflict check: same venue & overlapping time
    const endTime = new Date(new Date(scheduled_time).getTime() + (duration_mins || 60) * 60000);
    const [conflicts] = await pool.execute(
      `SELECT id FROM Interviews 
       WHERE venue = ? AND status != 'cancelled'
       AND scheduled_time < ? AND DATE_ADD(scheduled_time, INTERVAL duration_mins MINUTE) > ?`,
      [venue, endTime.toISOString(), scheduled_time]
    );
    if (conflicts.length > 0) {
      return res.status(409).json({ success: false, message: 'Time slot conflict at this venue. Please choose another time.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO Interviews (application_id, interview_type, scheduled_time, duration_mins, venue, mode, interviewer)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [application_id, interview_type, scheduled_time, duration_mins || 60, venue, mode || 'offline', interviewer]
    );

    // Notify student
    const [apps] = await pool.execute('SELECT student_id FROM Applications WHERE id = ?', [application_id]);
    if (apps.length > 0) {
      await pool.execute(
        `INSERT INTO Notifications (user_id, title, message, type) VALUES (?, ?, ?, 'interview')`,
        [apps[0].student_id, 'Interview Scheduled!',
         `Your ${interview_type} interview is scheduled for ${new Date(scheduled_time).toLocaleString('en-IN')} at ${venue || 'TBD'}`]
      );
    }
    await logAction(req.user.id, 'SCHEDULE_INTERVIEW', 'Interviews', result.insertId, { application_id, scheduled_time }, req);
    res.status(201).json({ success: true, id: result.insertId, message: 'Interview scheduled' });
  } catch (err) {
    console.error('Interview schedule error:', err);
    res.status(500).json({ success: false, message: 'Error scheduling interview' });
  }
});

router.put('/interviews/:id', async (req, res) => {
  const { status, feedback, score, scheduled_time, venue } = req.body;
  try {
    await pool.execute(
      `UPDATE Interviews SET status=COALESCE(?,status), feedback=COALESCE(?,feedback), 
       score=COALESCE(?,score), scheduled_time=COALESCE(?,scheduled_time),
       venue=COALESCE(?,venue), updated_at=NOW() WHERE id=?`,
      [status, feedback, score, scheduled_time, venue, req.params.id]
    );
    res.json({ success: true, message: 'Interview updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating interview' });
  }
});

// ─── APPLICATION MANAGEMENT ──────────────────────────────────
router.get('/applications', async (req, res) => {
  try {
    const { drive_id } = req.query;
    let query = `
      SELECT a.*, s.name as student_name, s.cgpa, s.branch, u.email,
             rd.title as drive_title, c.name as company_name
      FROM Applications a
      JOIN Students s ON a.student_id = s.user_id
      JOIN Users u ON s.user_id = u.id
      JOIN RecruitmentDrives rd ON a.drive_id = rd.id
      JOIN Companies c ON rd.company_id = c.id
    `;
    const params = [];
    if (drive_id) { query += ' WHERE a.drive_id = ?'; params.push(drive_id); }
    query += ' ORDER BY a.applied_at DESC';

    const [applications] = await pool.execute(query, params);
    res.json({ success: true, data: applications });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching applications' });
  }
});

router.put('/applications/:id/status', async (req, res) => {
  const { status, notes } = req.body;
  const validStatuses = ['applied','aptitude','technical','hr','selected','rejected'];
  if (!validStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });

  try {
    await pool.execute('UPDATE Applications SET status=?, notes=?, updated_at=NOW() WHERE id=?', [status, notes, req.params.id]);
    const [apps] = await pool.execute('SELECT student_id, drive_id FROM Applications WHERE id = ?', [req.params.id]);
    if (apps.length > 0) {
      await pool.execute(
        `INSERT INTO Notifications (user_id, title, message, type) VALUES (?, ?, ?, 'drive')`,
        [apps[0].student_id, 'Application Update', `Your application status has been updated to: ${status.toUpperCase()}`]
      );
    }
    res.json({ success: true, message: 'Application status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating status' });
  }
});

module.exports = router;
