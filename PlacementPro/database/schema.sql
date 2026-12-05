-- ============================================================
--  PlacementPro - Complete MySQL Database Schema
--  Host: localhost | User: root | DB: placementpro
-- ============================================================

CREATE DATABASE IF NOT EXISTS placementpro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE placementpro;

-- ─── USERS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Users (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(255) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  role        ENUM('tpo','student','alumni') NOT NULL DEFAULT 'student',
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role  (role)
);

-- ─── STUDENTS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Students (
  user_id           INT PRIMARY KEY,
  name              VARCHAR(150) NOT NULL,
  roll_number       VARCHAR(50)  UNIQUE,
  cgpa              DECIMAL(4,2) DEFAULT 0.00,
  backlogs          INT          DEFAULT 0,
  branch            VARCHAR(100),
  batch_year        YEAR,
  phone             VARCHAR(20),
  linkedin          VARCHAR(255),
  github            VARCHAR(255),
  skills            TEXT,
  resume_path       VARCHAR(500),
  profile_verified  BOOLEAN      DEFAULT FALSE,
  profile_complete  BOOLEAN      DEFAULT FALSE,
  created_at        DATETIME     DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
  INDEX idx_cgpa    (cgpa),
  INDEX idx_branch  (branch),
  INDEX idx_backlogs(backlogs)
);

-- ─── COMPANIES ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Companies (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(200) NOT NULL,
  logo_url        VARCHAR(500),
  description     TEXT,
  website         VARCHAR(255),
  industry        VARCHAR(100),
  requirements    TEXT,
  salary_package  DECIMAL(10,2),
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_name (name)
);

-- ─── RECRUITMENT DRIVES ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS RecruitmentDrives (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  company_id          INT NOT NULL,
  title               VARCHAR(255) NOT NULL,
  description         TEXT,
  min_cgpa            DECIMAL(4,2) DEFAULT 0.00,
  max_backlogs        INT          DEFAULT 0,
  eligible_branches   JSON,
  min_batch_year      YEAR,
  max_batch_year      YEAR,
  application_deadline DATETIME,
  drive_date          DATETIME,
  venue               VARCHAR(255),
  salary_package      DECIMAL(10,2),
  job_type            ENUM('full-time','internship','contract') DEFAULT 'full-time',
  status              ENUM('upcoming','active','completed','cancelled') DEFAULT 'upcoming',
  created_by          INT,
  created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id)  REFERENCES Companies(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by)  REFERENCES Users(id),
  INDEX idx_status   (status),
  INDEX idx_deadline (application_deadline)
);

-- ─── APPLICATIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Applications (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  student_id   INT NOT NULL,
  drive_id     INT NOT NULL,
  status       ENUM('applied','aptitude','technical','hr','selected','rejected') DEFAULT 'applied',
  applied_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  notes        TEXT,
  FOREIGN KEY (student_id) REFERENCES Students(user_id) ON DELETE CASCADE,
  FOREIGN KEY (drive_id)   REFERENCES RecruitmentDrives(id) ON DELETE CASCADE,
  UNIQUE KEY uq_student_drive (student_id, drive_id),
  INDEX idx_status     (status),
  INDEX idx_student_id (student_id),
  INDEX idx_drive_id   (drive_id)
);

-- ─── INTERVIEWS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Interviews (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  application_id  INT NOT NULL,
  interview_type  ENUM('aptitude','technical','hr','final') DEFAULT 'technical',
  scheduled_time  DATETIME NOT NULL,
  duration_mins   INT DEFAULT 60,
  venue           VARCHAR(255),
  mode            ENUM('online','offline') DEFAULT 'offline',
  interviewer     VARCHAR(150),
  status          ENUM('scheduled','completed','cancelled','rescheduled') DEFAULT 'scheduled',
  feedback        TEXT,
  score           DECIMAL(5,2),
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES Applications(id) ON DELETE CASCADE,
  INDEX idx_scheduled_time (scheduled_time),
  INDEX idx_status         (status)
);

-- ─── ALUMNI ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Alumni (
  user_id         INT PRIMARY KEY,
  name            VARCHAR(150) NOT NULL,
  company         VARCHAR(200),
  designation     VARCHAR(200),
  graduation_year YEAR,
  branch          VARCHAR(100),
  phone           VARCHAR(20),
  linkedin        VARCHAR(255),
  bio             TEXT,
  mentorship_available BOOLEAN DEFAULT FALSE,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

-- ─── JOB REFERRALS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS JobReferrals (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  alumni_id    INT NOT NULL,
  title        VARCHAR(255) NOT NULL,
  company      VARCHAR(200) NOT NULL,
  location     VARCHAR(150),
  description  TEXT,
  requirements TEXT,
  salary_range VARCHAR(100),
  job_type     ENUM('full-time','internship','contract') DEFAULT 'full-time',
  apply_link   VARCHAR(500),
  deadline     DATE,
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (alumni_id) REFERENCES Alumni(user_id) ON DELETE CASCADE,
  INDEX idx_active    (is_active),
  INDEX idx_created   (created_at)
);

-- ─── MENTORSHIP SLOTS ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS MentorshipSlots (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  alumni_id    INT NOT NULL,
  start_time   DATETIME NOT NULL,
  end_time     DATETIME NOT NULL,
  topic        VARCHAR(255),
  is_booked    BOOLEAN DEFAULT FALSE,
  booked_by    INT,
  mode         ENUM('video','in-person','phone') DEFAULT 'video',
  meeting_link VARCHAR(500),
  status       ENUM('available','booked','completed','cancelled') DEFAULT 'available',
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (alumni_id)  REFERENCES Alumni(user_id) ON DELETE CASCADE,
  FOREIGN KEY (booked_by)  REFERENCES Students(user_id),
  INDEX idx_alumni_id   (alumni_id),
  INDEX idx_start_time  (start_time),
  INDEX idx_is_booked   (is_booked)
);

-- ─── NOTIFICATIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  title      VARCHAR(255) NOT NULL,
  message    TEXT,
  type       ENUM('drive','interview','referral','system','reminder') DEFAULT 'system',
  is_read    BOOLEAN DEFAULT FALSE,
  link       VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
  INDEX idx_user_id  (user_id),
  INDEX idx_is_read  (is_read)
);

-- ─── AUDIT LOGS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS AuditLogs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT,
  action     VARCHAR(100) NOT NULL,
  entity     VARCHAR(100),
  entity_id  INT,
  details    JSON,
  ip_address VARCHAR(45),
  user_agent TEXT,
  timestamp  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE SET NULL,
  INDEX idx_user_id  (user_id),
  INDEX idx_action   (action),
  INDEX idx_timestamp(timestamp)
);

-- ====================================================
--  SAMPLE SEED DATA
-- ====================================================

-- TPO Admin (password: Admin@1234)
INSERT INTO Users (email, password, role) VALUES
('tpo@placementpro.edu', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'tpo'),
('student1@college.edu', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'),
('student2@college.edu', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'),
('student3@college.edu', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'),
('alumni1@gmail.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'alumni');

-- Students
INSERT INTO Students (user_id, name, roll_number, cgpa, backlogs, branch, batch_year, phone, skills) VALUES
(2, 'Arjun Sharma',  'CS2021001', 8.75, 0, 'Computer Science',      2025, '9876543210', '["Python","JavaScript","React","SQL","Machine Learning"]'),
(3, 'Priya Patel',   'EC2021002', 7.90, 1, 'Electronics',           2025, '9876543211', '["C++","VLSI","Embedded Systems","MATLAB"]'),
(4, 'Rahul Singh',   'ME2021003', 6.50, 2, 'Mechanical Engineering', 2025, '9876543212', '["AutoCAD","SolidWorks","ANSYS","Six Sigma"]');

-- Alumni
INSERT INTO Alumni (user_id, name, company, designation, graduation_year, branch, linkedin, mentorship_available) VALUES
(5, 'Neha Gupta', 'Google', 'Senior Software Engineer', 2022, 'Computer Science', 'linkedin.com/in/nehagupta', TRUE);

-- Companies
INSERT INTO Companies (name, description, website, industry, requirements, salary_package) VALUES
('Google India',      'Global tech giant',              'google.com',      'Technology',    'Strong DSA, System Design',       1800000.00),
('Microsoft',         'Cloud & productivity leader',    'microsoft.com',   'Technology',    'Full-stack development, Azure',   1600000.00),
('Infosys',           'IT services & consulting',       'infosys.com',     'IT Services',   'Java, Communication skills',      600000.00),
('Tata Motors',       'Automobile manufacturer',        'tatamotors.com',  'Automotive',    'Mechanical design, CAD',          700000.00),
('Goldman Sachs',     'Investment banking & finance',   'gs.com',          'Finance',       'Quantitative skills, C++, Python', 1400000.00);

-- Recruitment Drives
INSERT INTO RecruitmentDrives (company_id, title, description, min_cgpa, max_backlogs, eligible_branches, application_deadline, drive_date, venue, salary_package, job_type, status, created_by) VALUES
(1, 'Google SWE 2025',       'Software Engineering role at Google India HQ', 8.00, 0, '["Computer Science","Information Technology"]',             '2026-03-10 23:59:59', '2026-03-20 09:00:00', 'Campus Auditorium', 1800000, 'full-time', 'active',    1),
(2, 'Microsoft FTE Drive',   'Full-time SDE role across Azure teams',         7.50, 0, '["Computer Science","Electronics","Information Technology"]','2026-03-15 23:59:59', '2026-03-25 09:00:00', 'Admin Block', 1600000, 'full-time', 'active',    1),
(3, 'Infosys Mass Hiring',   'Systems Engineer mass recruitment',              6.00, 2, '["Computer Science","Electronics","Mechanical Engineering"]','2026-03-05 23:59:59', '2026-03-12 09:00:00', 'Main Hall',   600000,  'full-time', 'upcoming',  1),
(5, 'Goldman Sachs Analyst', 'Technology Analyst program',                    8.50, 0, '["Computer Science","Mathematics"]',                        '2026-03-08 23:59:59', '2026-03-18 09:00:00', 'Virtual',     1400000, 'full-time', 'upcoming',  1);

-- Applications
INSERT INTO Applications (student_id, drive_id, status) VALUES
(2, 2, 'technical'),
(2, 3, 'applied'),
(3, 3, 'applied'),
(4, 3, 'applied');

-- Interviews
INSERT INTO Interviews (application_id, interview_type, scheduled_time, duration_mins, venue, mode, status) VALUES
(1, 'technical', '2026-03-25 10:00:00', 60, 'Admin Block Room 101', 'offline', 'scheduled'),
(1, 'hr',        '2026-03-25 14:00:00', 45, 'Admin Block Room 203', 'offline', 'scheduled');

-- Job Referrals
INSERT INTO JobReferrals (alumni_id, title, company, location, description, requirements, salary_range, job_type, apply_link, deadline) VALUES
(5, 'SWE Intern - Google', 'Google', 'Bangalore', 'Summer internship at Google for CS students.', 'DSA, Problem solving, Python/Java preferred', '80,000/month', 'internship', 'careers.google.com', '2026-04-01');

-- Notifications
INSERT INTO Notifications (user_id, title, message, type) VALUES
(2, 'New Drive: Google SWE 2025',    'You are eligible for Google SWE 2025 recruitment drive. Apply before March 10th!', 'drive'),
(2, 'New Drive: Microsoft FTE Drive','You are eligible for Microsoft FTE Drive. Apply before March 15th!',                'drive'),
(3, 'New Drive: Infosys Mass Hiring','You are eligible for Infosys Mass Hiring drive.',                                  'drive'),
(4, 'New Drive: Infosys Mass Hiring','You are eligible for Infosys Mass Hiring drive.',                                  'drive');
