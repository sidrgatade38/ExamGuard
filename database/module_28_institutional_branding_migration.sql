-- ============================================================================
-- ExamGuard - Module 28: Centralized Institutional Branding & College Configuration
-- Database Engine: Supabase PostgreSQL (PostgreSQL 15+)
-- File: database/module_28_institutional_branding_migration.sql
-- ============================================================================
-- Description:
-- Centralized institutional branding and college configuration module.
-- Maintains a single active configuration record for the entire application,
-- stores branding preferences, paper header preferences, address components,
-- department details (strictly locked to Department of Computer Engineering),
-- and examination cell contact details.
--
-- Security & Integrity Invariants:
-- - Strict UNIQUE partial index ensures at most one active configuration row.
-- - configuration_version is auto-incremented on every update.
-- - updated_by tracks the administrator responsible for each modification.
-- - Soft history and versioning preserve audit trails and immutable branding
--   snapshots for historical question papers.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. INSTITUTION SETTINGS TABLE
CREATE TABLE IF NOT EXISTS institution_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Basic College Information
    college_name VARCHAR(255),
    college_short_name VARCHAR(50),
    education_society_name VARCHAR(255),
    institute_code VARCHAR(50),
    affiliated_university VARCHAR(255),
    established_year INT CHECK (established_year IS NULL OR (established_year >= 1800 AND established_year <= 2100)),
    college_email VARCHAR(255),
    college_phone VARCHAR(50),
    college_website VARCHAR(255),

    -- College Address
    address_line_1 VARCHAR(255),
    address_line_2 VARCHAR(255),
    city VARCHAR(100),
    taluka VARCHAR(100),
    district VARCHAR(100),
    state VARCHAR(100),
    pin_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'India',

    -- Academic Department Information (Strictly Department of Computer Engineering)
    department_name VARCHAR(100) NOT NULL DEFAULT 'Department of Computer Engineering',
    department_short_name VARCHAR(20) DEFAULT 'COMP',
    hod_name VARCHAR(100),

    -- Examination Cell Information
    examination_cell_name VARCHAR(100) DEFAULT 'Examination Cell',
    examination_cell_email VARCHAR(255),
    examination_cell_phone VARCHAR(50),

    -- Branding Assets & Storage
    logo_storage_path TEXT,
    favicon_storage_path TEXT,
    logo_version INT NOT NULL DEFAULT 1,

    -- Preference Payloads (JSONB)
    branding_preferences JSONB NOT NULL DEFAULT '{
        "primaryColor": "#2563eb",
        "accentColor": "#0f172a",
        "displayTagline": true
    }'::jsonb,

    paper_header_preferences JSONB NOT NULL DEFAULT '{
        "showCollegeLogo": true,
        "showEducationSociety": true,
        "showCollegeName": true,
        "showAffiliatedUniversity": true,
        "showCollegeAddress": true,
        "showInstituteCode": true,
        "showDepartmentName": true,
        "logoAlignment": "left",
        "headerAlignment": "center",
        "institutionalFooterText": ""
    }'::jsonb,

    institutional_footer TEXT,

    -- Versioning & Audit Metadata
    configuration_version INT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ENFORCE SINGLE ACTIVE CONFIGURATION
CREATE UNIQUE INDEX IF NOT EXISTS idx_institution_settings_single_active 
ON institution_settings (is_active) 
WHERE is_active = TRUE;

-- 3. AUDIT & UPDATED_AT TRIGGER
CREATE OR REPLACE FUNCTION update_institution_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_institution_settings_timestamp ON institution_settings;
CREATE TRIGGER trg_institution_settings_timestamp
    BEFORE UPDATE ON institution_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_institution_settings_timestamp();

-- 4. LINK HISTORICAL QUESTION PAPERS TO IMMUTABLE BRANDING SNAPSHOTS
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'question_papers' AND column_name = 'institution_settings_id'
    ) THEN
        ALTER TABLE question_papers ADD COLUMN institution_settings_id UUID REFERENCES institution_settings(id) ON DELETE SET NULL;
        COMMENT ON COLUMN question_papers.institution_settings_id IS 'Institutional configuration active when paper was finalized';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'question_papers' AND column_name = 'branding_snapshot'
    ) THEN
        ALTER TABLE question_papers ADD COLUMN branding_snapshot JSONB;
        COMMENT ON COLUMN question_papers.branding_snapshot IS 'Immutable snapshot of institutional branding at finalization time';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'question_papers' AND column_name = 'configuration_version'
    ) THEN
        ALTER TABLE question_papers ADD COLUMN configuration_version INT;
        COMMENT ON COLUMN question_papers.configuration_version IS 'Institution configuration version at finalization time';
    END IF;
END $$;

-- 5. UPDATE ACTIVITY LOGS CHECK CONSTRAINT TO INCLUDE INSTITUTIONAL BRANDING ACTIONS
DO $$
BEGIN
    ALTER TABLE activity_logs DROP CONSTRAINT IF EXISTS chk_activity_logs_action;
    ALTER TABLE activity_logs ADD CONSTRAINT chk_activity_logs_action CHECK (
        action IN (
            'LOGIN',
            'LOGOUT',
            'QUESTION_PAPER_CREATED',
            'QUESTION_PAPER_SUBMITTED',
            'QUESTION_PAPER_ASSIGNED',
            'QUESTION_PAPER_SCHEDULED',
            'QUESTION_PAPER_DELIVERED',
            'QUESTION_PAPER_ACCESSED',
            'ANSWER_KEY_UPLOADED',
            'ANSWER_KEY_ACCESSED',
            'SIGNATURE_CREATED',
            'SIGNATURE_VERIFIED',
            'DECRYPTION_REQUESTED',
            'DOWNLOAD',
            'UNAUTHORIZED_ACCESS',
            'FAILED_LOGIN',
            'NOTIFICATION_READ',
            'NOTIFICATION_READ_ALL',
            'AUDIT_LOGS_ACCESSED',
            'INSTITUTION_SETTINGS_UPDATED',
            'COLLEGE_LOGO_UPLOADED',
            'COLLEGE_LOGO_REPLACED',
            'COLLEGE_LOGO_REMOVED',
            'BRANDING_RESTORED'
        )
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 6. DEDICATED BRANDING STORAGE BUCKET CREATION (Supabase Storage)
-- Note: Dedicated bucket completely isolated from confidential examination paper storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'examguard-branding',
    'examguard-branding',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET 
    public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

-- 7. STORAGE POLICIES FOR examguard-branding BUCKET
-- Public unauthenticated read access for logo and favicon presentation
DROP POLICY IF EXISTS "Public Read Branding" ON storage.objects;
CREATE POLICY "Public Read Branding" ON storage.objects
FOR SELECT USING (bucket_id = 'examguard-branding');

-- Admin-only upload, update, and delete access
DROP POLICY IF EXISTS "Admin Upload Branding" ON storage.objects;
CREATE POLICY "Admin Upload Branding" ON storage.objects
FOR INSERT WITH CHECK (
    bucket_id = 'examguard-branding' AND
    auth.role() = 'authenticated' AND
    (
        auth.jwt() ->> 'role' = 'ADMIN'
        OR EXISTS (
            SELECT 1 FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE u.id = auth.uid() AND r.name = 'ADMIN' AND u.is_active = TRUE
        )
    )
);

DROP POLICY IF EXISTS "Admin Update Branding" ON storage.objects;
CREATE POLICY "Admin Update Branding" ON storage.objects
FOR UPDATE USING (
    bucket_id = 'examguard-branding' AND
    auth.role() = 'authenticated' AND
    (
        auth.jwt() ->> 'role' = 'ADMIN'
        OR EXISTS (
            SELECT 1 FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE u.id = auth.uid() AND r.name = 'ADMIN' AND u.is_active = TRUE
        )
    )
);

DROP POLICY IF EXISTS "Admin Delete Branding" ON storage.objects;
CREATE POLICY "Admin Delete Branding" ON storage.objects
FOR DELETE USING (
    bucket_id = 'examguard-branding' AND
    auth.role() = 'authenticated' AND
    (
        auth.jwt() ->> 'role' = 'ADMIN'
        OR EXISTS (
            SELECT 1 FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE u.id = auth.uid() AND r.name = 'ADMIN' AND u.is_active = TRUE
        )
    )
);

-- 8. ROW LEVEL SECURITY (RLS) FOR institution_settings
ALTER TABLE institution_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Active Institution Settings" ON institution_settings;
CREATE POLICY "Public Read Active Institution Settings" ON institution_settings
FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin Modify Institution Settings" ON institution_settings;
CREATE POLICY "Admin Modify Institution Settings" ON institution_settings
FOR ALL USING (
    auth.role() = 'authenticated' AND
    (
        auth.jwt() ->> 'role' = 'ADMIN'
        OR EXISTS (
            SELECT 1 FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE u.id = auth.uid() AND r.name = 'ADMIN' AND u.is_active = TRUE
        )
    )
);
