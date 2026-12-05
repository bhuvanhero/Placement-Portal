-- ============================================================
-- VÆLIQ-QR: Migration v2 - Verification & Criteria System
-- ============================================================

USE placementpro;

-- ─── CERTIFICATIONS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Certifications (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  title             VARCHAR(255) NOT NULL,
  issuer            VARCHAR(150) NOT NULL,
  issue_date        DATE,
  certificate_path  VARCHAR(500) NOT NULL,
  verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
  verification_hash VARCHAR(128), -- For integrity check simulation
  created_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES Students(user_id) ON DELETE CASCADE
);

-- ─── COMPANY CRITERIA DATASET (MOCK) ─────────────────────────
CREATE TABLE IF NOT EXISTS CompanyCriteria (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  company_name      VARCHAR(200) NOT NULL,
  min_cgpa          DECIMAL(4,2) NOT NULL,
  required_skills   JSON, -- Array of strings
  preferred_branch  VARCHAR(100),
  special_awards    BOOLEAN DEFAULT FALSE
);

-- ─── EXTEND STUDENTS FOR QR & METADATA ───────────────────────
ALTER TABLE Students 
ADD COLUMN portfolio_url   VARCHAR(255),
ADD COLUMN awards_count    INT DEFAULT 0,
ADD COLUMN qr_code_path    VARCHAR(500),
ADD COLUMN verification_score INT DEFAULT 0;

-- ─── SAMPLE DATASETS FOR CRITERIA CHECKER ───────────────────
INSERT INTO CompanyCriteria (company_name, min_cgpa, required_skills, preferred_branch) VALUES
('Google India', 8.50, '["Python", "Machine Learning", "Algorithms"]', 'Computer Science'),
('Microsoft', 8.00, '["C#", "Azure", "Cloud Computing"]', 'Information Technology'),
('Amazon SDE', 8.20, '["Java", "System Design", "Distributed Systems"]', 'Computer Science');
