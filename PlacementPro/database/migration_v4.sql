-- ============================================================
-- VÆLIQ-QR: Migration v4 - Achievements & Projects System
-- ============================================================

USE placementpro;

-- ─── ACHIEVEMENTS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Achievements (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  student_id   INT NOT NULL,
  title        VARCHAR(255) NOT NULL,
  description  TEXT,
  category     ENUM('award', 'project', 'publication', 'hackathon', 'other') DEFAULT 'award',
  date         DATE,
  link         VARCHAR(500),
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES Students(user_id) ON DELETE CASCADE
);

-- Ensure Students table has social and portfolio columns (already in migration_v2 but ensuring safety)
-- ALTER TABLE Students ADD COLUMN github VARCHAR(255); -- Already partially exists
-- ALTER TABLE Students ADD COLUMN portfolio_url VARCHAR(255); -- Already partially exists
