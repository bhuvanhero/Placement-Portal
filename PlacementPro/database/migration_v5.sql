-- ============================================================
-- VÆLIQ-QR: Migration v5 - Resume Wizard Persistence
-- ============================================================

USE placementpro;

ALTER TABLE Students 
ADD COLUMN tenth_marks        VARCHAR(100),
ADD COLUMN twelfth_marks      VARCHAR(100),
ADD COLUMN resume_summary     TEXT,
ADD COLUMN resume_experience  TEXT,
ADD COLUMN resume_projects    TEXT,
ADD COLUMN resume_achievements TEXT;
