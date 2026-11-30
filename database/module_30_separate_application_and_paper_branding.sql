-- ============================================================================
-- ExamGuard - Module 30: Separate Application Branding & Question Paper Branding
-- Database Engine: Supabase PostgreSQL (PostgreSQL 15+)
-- File: database/module_30_separate_application_and_paper_branding.sql
-- ============================================================================
-- Description:
-- Separates Application Branding (ExamGuard software product identity, app logo,
-- browser favicon, PWA icons, navigation headers, login screens) from
-- Question Paper Branding (College logo, college name, educational society,
-- university affiliation, address, department, examination cell, and PDF headers).
--
-- Preserves existing college logo assets exclusively for examination documents.
-- Introduces dedicated storage and configuration columns for Application Logo.
-- ============================================================================

-- 1. EXTEND INSTITUTION_SETTINGS TABLE
ALTER TABLE institution_settings
ADD COLUMN IF NOT EXISTS application_logo_storage_path TEXT,
ADD COLUMN IF NOT EXISTS application_logo_version INT NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS application_favicon_storage_path TEXT,
ADD COLUMN IF NOT EXISTS application_branding_preferences JSONB NOT NULL DEFAULT '{
    "primaryColor": "#2563eb",
    "accentColor": "#0f172a",
    "displayTagline": true
}'::jsonb,
ADD COLUMN IF NOT EXISTS question_paper_logo_storage_path TEXT,
ADD COLUMN IF NOT EXISTS question_paper_logo_version INT NOT NULL DEFAULT 1;

-- 2. MIGRATE EXISTING COLLEGE LOGO TO QUESTION_PAPER_LOGO (Backwards Compatibility)
UPDATE institution_settings
SET question_paper_logo_storage_path = logo_storage_path,
    question_paper_logo_version = COALESCE(logo_version, 1)
WHERE question_paper_logo_storage_path IS NULL AND logo_storage_path IS NOT NULL;

-- 3. ENSURE AUDIT EVENT TYPES EXIST OR ARE COMPATIBLE
COMMENT ON COLUMN institution_settings.application_logo_storage_path IS 'Storage path in examguard-branding bucket for ExamGuard application software identity logo';
COMMENT ON COLUMN institution_settings.question_paper_logo_storage_path IS 'Storage path in examguard-branding bucket for Official College examination paper logo';
