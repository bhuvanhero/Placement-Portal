-- migration_v3.sql
-- Create TPOProfiles table

USE placementpro;

CREATE TABLE IF NOT EXISTS TPOProfiles (
  user_id     INT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  phone       VARCHAR(20),
  designation VARCHAR(150),
  department  VARCHAR(100),
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

-- Migrate existing TPO users
INSERT IGNORE INTO TPOProfiles (user_id, name, designation)
SELECT id, 'TPO Admin', 'Placement Officer' 
FROM Users 
WHERE role = 'tpo';
