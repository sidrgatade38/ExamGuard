/**
 * ExamGuard - Centralized Institutional Branding & College Configuration Service (Module 28)
 *
 * Manages institutional settings, college metadata, and branding assets.
 * Guarantees:
 * - Single active configuration across the application.
 * - Department of Computer Engineering scope is strictly locked and immutable.
 * - Fast in-memory caching with immediate invalidation upon administrative updates.
 * - Graceful fallback to default ExamGuard branding if configuration is uninitialized.
 * - Dedicated storage isolation within 'examguard-branding' bucket.
 * - Comprehensive audit logging for all branding modifications.
 */

const crypto = require('crypto');
const path = require('path');
const config = require('../config');
const { supabase } = require('../config/supabase');
const auditLogService = require('./auditLogService');

// Default ExamGuard Institutional Configuration Fallback
const DEFAULT_INSTITUTION_SETTINGS = {
  id: null,
  college_name: '',
  college_short_name: '',
  education_society_name: '',
  institute_code: '',
  affiliated_university: '',
  established_year: null,
  college_email: '',
  college_phone: '',
  college_website: '',
  address_line_1: '',
  address_line_2: '',
  city: '',
  taluka: '',
  district: '',
  state: '',
  pin_code: '',
  country: 'India',
  department_name: 'Department of Computer Engineering',
  department_short_name: 'COMP',
  hod_name: '',
  examination_cell_name: 'Examination Cell',
  examination_cell_email: '',
  examination_cell_phone: '',
  // Legacy & Question Paper Branding Fields
  logo_storage_path: null,
  favicon_storage_path: null,
  logo_url: null,
  favicon_url: null,
  logo_version: 1,
  question_paper_logo_storage_path: null,
  question_paper_logo_version: 1,
  question_paper_logo_url: null,
  // Application Branding Fields (Independent software identity)
  application_logo_storage_path: null,
  application_logo_version: 1,
  application_favicon_storage_path: null,
  application_logo_url: null,
  application_favicon_url: null,
  application_branding_preferences: {
    primaryColor: '#2563eb',
    accentColor: '#0f172a',
    displayTagline: true,
  },
  configuration_version: 1,
  branding_preferences: {
    primaryColor: '#2563eb',
    accentColor: '#0f172a',
    displayTagline: true,
  },
  paper_header_preferences: {
    showCollegeLogo: true,
    showEducationSociety: true,
    showCollegeName: true,
    showAffiliatedUniversity: true,
    showCollegeAddress: true,
    showInstituteCode: true,
    showDepartmentName: true,
    logoAlignment: 'left',
    headerAlignment: 'center',
    institutionalFooterText: '',
  },
  institutional_footer: '',
  is_active: true,
};

// In-memory cache for ultra-fast response without redundant DB hits
let cachedSettings = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60000; // 1 minute auto-refresh or immediate invalidation

/**
 * Constructs a cleanly formatted institutional address from individual fields.
 * Excludes blank, null, or undefined segments.
 */
function formatInstitutionalAddress(settings = {}) {
  const parts = [];
  if (settings.address_line_1 && String(settings.address_line_1).trim()) {
    parts.push(String(settings.address_line_1).trim());
  }
  if (settings.address_line_2 && String(settings.address_line_2).trim()) {
    parts.push(String(settings.address_line_2).trim());
  }
  if (settings.city && String(settings.city).trim()) {
    parts.push(String(settings.city).trim());
  }
  if (settings.taluka && String(settings.taluka).trim()) {
    parts.push(`Tal: ${String(settings.taluka).trim()}`);
  }
  if (settings.district && String(settings.district).trim()) {
    parts.push(`Dist: ${String(settings.district).trim()}`);
  }

  let stateWithPin = '';
  const stateStr = settings.state && String(settings.state).trim();
  const pinStr = settings.pin_code && String(settings.pin_code).trim();
  if (stateStr && pinStr) {
    stateWithPin = `${stateStr} - ${pinStr}`;
  } else if (stateStr) {
    stateWithPin = stateStr;
  } else if (pinStr) {
    stateWithPin = pinStr;
  }
  if (stateWithPin) parts.push(stateWithPin);

  const countryStr = settings.country && String(settings.country).trim();
  if (countryStr && countryStr.toLowerCase() !== 'india') {
    parts.push(countryStr);
  }

  return parts.join(', ');
}

/**
 * Resolves a versioned public asset URL from a Supabase Storage path.
 */
function resolvePublicAssetUrl(storagePath, version = 1) {
  if (!storagePath) return null;
  if (storagePath.startsWith('http://') || storagePath.startsWith('https://') || storagePath.startsWith('data:')) {
    return storagePath;
  }
  try {
    const bucket = config.brandingBucket || 'examguard-branding';
    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    if (data?.publicUrl) {
      return `${data.publicUrl}?v=${version || 1}`;
    }
  } catch (err) {
    console.warn('[InstitutionService] Failed to generate public URL for asset:', err.message);
  }
  return null;
}

/**
 * Validates actual image binary buffer format via magic bytes inspection.
 * Supported: PNG, JPEG, WEBP.
 * Strictly rejects executables, scripts, and corrupted uploads.
 */
function validateImageBuffer(buffer, mimetype, originalname) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    throw new Error('Invalid image data. File buffer is truncated or corrupted.');
  }

  // Max 5 MB
  const MAX_SIZE = 5 * 1024 * 1024;
  if (buffer.length > MAX_SIZE) {
    throw new Error('Image file size exceeds the 5 MB maximum limit.');
  }

  // Check Magic Bytes
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  const isWebp =
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP';

  if (!isPng && !isJpeg && !isWebp) {
    throw new Error(
      'Unsupported file format. Only valid PNG, JPG/JPEG, and WEBP image files are allowed.'
    );
  }

  // File extension validation
  const ext = path.extname(originalname || '').toLowerCase();
  const allowedExts = ['.png', '.jpg', '.jpeg', '.webp'];
  if (ext && !allowedExts.includes(ext)) {
    throw new Error(`File extension ${ext} does not match supported image types (.png, .jpg, .jpeg, .webp).`);
  }

  let determinedMime = 'image/png';
  let determinedExt = '.png';
  if (isPng) {
    determinedMime = 'image/png';
    determinedExt = '.png';
  } else if (isJpeg) {
    determinedMime = 'image/jpeg';
    determinedExt = '.jpg';
  } else if (isWebp) {
    determinedMime = 'image/webp';
    determinedExt = '.webp';
  }

  return { determinedMime, determinedExt };
}

/**
 * Validates institutional configuration input fields before saving.
 */
function validateInstitutionSettingsInput(input = {}) {
  const errors = [];

  // Establishment year
  if (input.established_year !== undefined && input.established_year !== null && input.established_year !== '') {
    const year = parseInt(input.established_year, 10);
    const currentYear = new Date().getFullYear();
    if (isNaN(year) || year < 1800 || year > currentYear + 1) {
      errors.push(`Establishment year must be a valid 4-digit year between 1800 and ${currentYear + 1}.`);
    }
  }

  // Official College Email
  if (input.college_email && String(input.college_email).trim()) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(String(input.college_email).trim())) {
      errors.push('Official college email format is invalid.');
    }
  }

  // Examination Cell Email
  if (input.examination_cell_email && String(input.examination_cell_email).trim()) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(String(input.examination_cell_email).trim())) {
      errors.push('Examination Cell email format is invalid.');
    }
  }

  // Website URL
  if (input.college_website && String(input.college_website).trim()) {
    const urlRegex = /^https?:\/\/[^\s$.?#].[^\s]*$/i;
    if (!urlRegex.test(String(input.college_website).trim())) {
      errors.push('College website URL must be a valid URL starting with http:// or https://.');
    }
  }

  // PIN Code
  if (input.pin_code && String(input.pin_code).trim()) {
    const pinRegex = /^[0-9a-zA-Z -]{3,10}$/;
    if (!pinRegex.test(String(input.pin_code).trim())) {
      errors.push('PIN code format is invalid.');
    }
  }

  // Phone validation (digits, +, -, parentheses, spaces, 6-20 chars)
  const phoneRegex = /^[+]?[\d\s\-()]{6,25}$/;
  if (input.college_phone && String(input.college_phone).trim()) {
    if (!phoneRegex.test(String(input.college_phone).trim())) {
      errors.push('College contact number format is invalid.');
    }
  }
  if (input.examination_cell_phone && String(input.examination_cell_phone).trim()) {
    if (!phoneRegex.test(String(input.examination_cell_phone).trim())) {
      errors.push('Examination Cell contact number format is invalid.');
    }
  }

  if (errors.length > 0) {
    const err = new Error(errors.join(' '));
    err.statusCode = 400;
    throw err;
  }
}

/**
 * Retrieves the full active institutional settings from DB or in-memory cache.
 * Returns default ExamGuard branding if no database record exists.
 */
async function getActiveSettings(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedSettings && now - lastCacheTime < CACHE_TTL_MS) {
    return cachedSettings;
  }

  try {
    const { data, error } = await supabase
      .from('institution_settings')
      .select('*')
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.warn('[InstitutionService] Database query warning (falling back to defaults):', error.message);
      return cachedSettings || DEFAULT_INSTITUTION_SETTINGS;
    }

    if (!data) {
      cachedSettings = { ...DEFAULT_INSTITUTION_SETTINGS };
      lastCacheTime = now;
      return cachedSettings;
    }

    // Merge with defaults to guarantee all expected keys are populated
    const merged = {
      ...DEFAULT_INSTITUTION_SETTINGS,
      ...data,
      department_name: 'Department of Computer Engineering', // Fixed constraint
      branding_preferences: {
        ...DEFAULT_INSTITUTION_SETTINGS.branding_preferences,
        ...(data.branding_preferences || {}),
      },
      application_branding_preferences: {
        ...DEFAULT_INSTITUTION_SETTINGS.application_branding_preferences,
        ...(data.application_branding_preferences || data.branding_preferences || {}),
      },
      paper_header_preferences: {
        ...DEFAULT_INSTITUTION_SETTINGS.paper_header_preferences,
        ...(data.paper_header_preferences || {}),
      },
    };

    // Backward compatibility: If question_paper_logo_storage_path is missing but legacy logo_storage_path exists
    if (!merged.question_paper_logo_storage_path && merged.logo_storage_path) {
      merged.question_paper_logo_storage_path = merged.logo_storage_path;
      merged.question_paper_logo_version = merged.logo_version || 1;
    }

    // Resolve versioned asset URLs
    merged.application_logo_url = resolvePublicAssetUrl(merged.application_logo_storage_path, merged.application_logo_version);
    merged.application_favicon_url = resolvePublicAssetUrl(
      merged.application_favicon_storage_path || merged.application_logo_storage_path,
      merged.application_logo_version
    );
    merged.question_paper_logo_url = resolvePublicAssetUrl(
      merged.question_paper_logo_storage_path || merged.logo_storage_path,
      merged.question_paper_logo_version || merged.logo_version
    );

    // Backward compatibility aliases
    merged.logo_url = merged.question_paper_logo_url;
    merged.app_logo_url = merged.application_logo_url;
    merged.favicon_url = merged.application_favicon_url || merged.application_logo_url || resolvePublicAssetUrl(merged.favicon_storage_path || merged.logo_storage_path, merged.logo_version) || null;
    merged.formatted_address = formatInstitutionalAddress(merged);

    cachedSettings = merged;
    lastCacheTime = now;
    return cachedSettings;
  } catch (err) {
    console.error('[InstitutionService] Error loading institutional settings:', err.message);
    return cachedSettings || DEFAULT_INSTITUTION_SETTINGS;
  }
}

/**
 * Public branding projector: Returns strictly public, non-sensitive branding info.
 * Designed for Login, Register, Public headers, and unauthenticated screens.
 * Provides both structured separation (applicationBranding, questionPaperBranding)
 * and backward-compatible top-level properties.
 */
async function getPublicBranding() {
  const full = await getActiveSettings();
  return {
    // Structured separation
    applicationBranding: {
      logo_url: full.application_logo_url || null,
      favicon_url: full.application_favicon_url || full.favicon_url || full.logo_url || null,
      logo_version: full.application_logo_version || 1,
      branding_preferences: full.application_branding_preferences || DEFAULT_INSTITUTION_SETTINGS.application_branding_preferences,
    },
    questionPaperBranding: {
      logo_url: full.question_paper_logo_url || null,
      college_name: full.college_name || '',
      college_short_name: full.college_short_name || '',
      education_society_name: full.education_society_name || '',
      institute_code: full.institute_code || '',
      affiliated_university: full.affiliated_university || '',
      department_name: 'Department of Computer Engineering',
      department_short_name: full.department_short_name || 'COMP',
      examination_cell_name: full.examination_cell_name || 'Examination Cell',
      formatted_address: full.formatted_address || '',
      paper_header_preferences: full.paper_header_preferences || DEFAULT_INSTITUTION_SETTINGS.paper_header_preferences,
      institutional_footer: full.institutional_footer || '',
    },
    // Top-level backwards compatibility fields
    college_name: full.college_name || '',
    college_short_name: full.college_short_name || '',
    education_society_name: full.education_society_name || '',
    institute_code: full.institute_code || '',
    affiliated_university: full.affiliated_university || '',
    department_name: 'Department of Computer Engineering',
    department_short_name: full.department_short_name || 'COMP',
    examination_cell_name: full.examination_cell_name || 'Examination Cell',
    logo_url: full.question_paper_logo_url || null,
    app_logo_url: full.application_logo_url || null,
    application_logo_url: full.application_logo_url || null,
    question_paper_logo_url: full.question_paper_logo_url || null,
    favicon_url: full.application_favicon_url || full.favicon_url || full.logo_url || null,
    formatted_address: full.formatted_address || '',
    branding_preferences: full.application_branding_preferences || full.branding_preferences || DEFAULT_INSTITUTION_SETTINGS.branding_preferences,
    application_branding_preferences: full.application_branding_preferences || DEFAULT_INSTITUTION_SETTINGS.application_branding_preferences,
    paper_header_preferences: full.paper_header_preferences || DEFAULT_INSTITUTION_SETTINGS.paper_header_preferences,
    institutional_footer: full.institutional_footer || '',
    configuration_version: full.configuration_version || 1,
    last_updated_at: full.updated_at || full.created_at || new Date().toISOString(),
  };
}

/**
 * Updates institutional settings (Admin only).
 * Increments configuration_version, records updated_by, invalidates cache, and logs audit event.
 */
async function updateSettings(adminUserId, updateData = {}, reqMeta = {}) {
  validateInstitutionSettingsInput(updateData);

  const current = await getActiveSettings(true);
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  // Strict invariant: department_name cannot be changed from Department of Computer Engineering
  const payload = {
    college_name: updateData.college_name !== undefined ? (updateData.college_name ? String(updateData.college_name).trim() : null) : current.college_name,
    college_short_name: updateData.college_short_name !== undefined ? (updateData.college_short_name ? String(updateData.college_short_name).trim() : null) : current.college_short_name,
    education_society_name: updateData.education_society_name !== undefined ? (updateData.education_society_name ? String(updateData.education_society_name).trim() : null) : current.education_society_name,
    institute_code: updateData.institute_code !== undefined ? (updateData.institute_code ? String(updateData.institute_code).trim() : null) : current.institute_code,
    affiliated_university: updateData.affiliated_university !== undefined ? (updateData.affiliated_university ? String(updateData.affiliated_university).trim() : null) : current.affiliated_university,
    established_year: updateData.established_year !== undefined && updateData.established_year !== '' ? parseInt(updateData.established_year, 10) || null : current.established_year,
    college_email: updateData.college_email !== undefined ? (updateData.college_email ? String(updateData.college_email).trim() : null) : current.college_email,
    college_phone: updateData.college_phone !== undefined ? (updateData.college_phone ? String(updateData.college_phone).trim() : null) : current.college_phone,
    college_website: updateData.college_website !== undefined ? (updateData.college_website ? String(updateData.college_website).trim() : null) : current.college_website,

    address_line_1: updateData.address_line_1 !== undefined ? (updateData.address_line_1 ? String(updateData.address_line_1).trim() : null) : current.address_line_1,
    address_line_2: updateData.address_line_2 !== undefined ? (updateData.address_line_2 ? String(updateData.address_line_2).trim() : null) : current.address_line_2,
    city: updateData.city !== undefined ? (updateData.city ? String(updateData.city).trim() : null) : current.city,
    taluka: updateData.taluka !== undefined ? (updateData.taluka ? String(updateData.taluka).trim() : null) : current.taluka,
    district: updateData.district !== undefined ? (updateData.district ? String(updateData.district).trim() : null) : current.district,
    state: updateData.state !== undefined ? (updateData.state ? String(updateData.state).trim() : null) : current.state,
    pin_code: updateData.pin_code !== undefined ? (updateData.pin_code ? String(updateData.pin_code).trim() : null) : current.pin_code,
    country: updateData.country !== undefined ? (updateData.country ? String(updateData.country).trim() : 'India') : (current.country || 'India'),

    // Department of Computer Engineering scope locked
    department_name: 'Department of Computer Engineering',
    department_short_name: updateData.department_short_name !== undefined ? (updateData.department_short_name ? String(updateData.department_short_name).trim() : 'COMP') : (current.department_short_name || 'COMP'),
    hod_name: updateData.hod_name !== undefined ? (updateData.hod_name ? String(updateData.hod_name).trim() : null) : current.hod_name,

    examination_cell_name: updateData.examination_cell_name !== undefined ? (updateData.examination_cell_name ? String(updateData.examination_cell_name).trim() : 'Examination Cell') : (current.examination_cell_name || 'Examination Cell'),
    examination_cell_email: updateData.examination_cell_email !== undefined ? (updateData.examination_cell_email ? String(updateData.examination_cell_email).trim() : null) : current.examination_cell_email,
    examination_cell_phone: updateData.examination_cell_phone !== undefined ? (updateData.examination_cell_phone ? String(updateData.examination_cell_phone).trim() : null) : current.examination_cell_phone,

    branding_preferences: {
      ...DEFAULT_INSTITUTION_SETTINGS.branding_preferences,
      ...(current.branding_preferences || {}),
      ...(updateData.branding_preferences || {}),
    },
    application_branding_preferences: {
      ...DEFAULT_INSTITUTION_SETTINGS.application_branding_preferences,
      ...(current.application_branding_preferences || current.branding_preferences || {}),
      ...(updateData.application_branding_preferences || updateData.branding_preferences || {}),
    },
    paper_header_preferences: {
      ...DEFAULT_INSTITUTION_SETTINGS.paper_header_preferences,
      ...(current.paper_header_preferences || {}),
      ...(updateData.paper_header_preferences || {}),
    },
    institutional_footer: updateData.institutional_footer !== undefined ? (updateData.institutional_footer ? String(updateData.institutional_footer).trim() : null) : current.institutional_footer,

    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
    is_active: true,
  };

  let savedRow = null;

  if (current.id) {
    const { data, error } = await supabase
      .from('institution_settings')
      .update(payload)
      .eq('id', current.id)
      .select('*')
      .single();

    if (error) {
      const hint = error.message && error.message.includes('relation "institution_settings" does not exist')
        ? ' (Table "institution_settings" not found. Please run database/module_28_institutional_branding_migration.sql in Supabase SQL Editor).'
        : '';
      throw new Error(`Failed to update institution settings: ${error.message}${hint}`);
    }
    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from('institution_settings')
      .insert([payload])
      .select('*')
      .single();

    if (error) {
      const hint = error.message && error.message.includes('relation "institution_settings" does not exist')
        ? ' (Table "institution_settings" not found. Please run database/module_28_institutional_branding_migration.sql in Supabase SQL Editor).'
        : '';
      throw new Error(`Failed to create initial institution settings: ${error.message}${hint}`);
    }
    savedRow = data;
  }

  // Invalidate cache immediately
  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  // Audit Logging
  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: 'INSTITUTION_SETTINGS_UPDATED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: savedRow?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: `Institution settings updated to configuration version ${nextConfigVersion}.`,
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      configuration_version: nextConfigVersion,
      college_name: payload.college_name,
      college_short_name: payload.college_short_name,
      updated_fields: Object.keys(updateData),
    },
  });

  return updatedSettings;
}

/**
 * Uploads a validated college logo for question papers to the dedicated branding storage bucket.
 * Preserves historical assets; updates active configuration and increments versions.
 */
async function uploadQuestionPaperLogo(adminUserId, fileBuffer, originalFilename, mimeType, reqMeta = {}) {
  const { determinedMime, determinedExt } = validateImageBuffer(fileBuffer, mimeType, originalFilename);

  const current = await getActiveSettings(true);
  const nextLogoVersion = ((current.question_paper_logo_version || current.logo_version || 1)) + 1;
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  const sanitizedBase = path.basename(originalFilename || 'college_logo', path.extname(originalFilename || '')).replace(/[^a-zA-Z0-9_-]/g, '_');
  const uniqueStoragePath = `question-papers/logos/college_logo_v${nextLogoVersion}_${Date.now()}_${sanitizedBase}${determinedExt}`;
  const bucketName = config.brandingBucket || 'examguard-branding';

  let uploadRes = await supabase.storage
    .from(bucketName)
    .upload(uniqueStoragePath, fileBuffer, {
      contentType: determinedMime,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadRes.error && (uploadRes.error.message?.includes('not found') || uploadRes.error.statusCode === '404' || uploadRes.error.status === 404)) {
    try {
      console.log(`[InstitutionService] Storage bucket '${bucketName}' not found. Attempting auto-creation...`);
      await supabase.storage.createBucket(bucketName, {
        public: true,
        fileSizeLimit: 5242880,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
      });
      uploadRes = await supabase.storage
        .from(bucketName)
        .upload(uniqueStoragePath, fileBuffer, {
          contentType: determinedMime,
          upsert: true,
          cacheControl: '3600',
        });
    } catch (bucketCreateErr) {
      console.warn('[InstitutionService] Auto bucket creation note:', bucketCreateErr.message);
    }
  }

  if (uploadRes.error) {
    throw new Error(`Failed to upload question paper logo asset to storage (${bucketName}): ${uploadRes.error.message}`);
  }

  const updatePayload = {
    question_paper_logo_storage_path: uniqueStoragePath,
    question_paper_logo_version: nextLogoVersion,
    // Keep legacy column synced for full backwards compatibility
    logo_storage_path: uniqueStoragePath,
    logo_version: nextLogoVersion,
    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
    is_active: true,
  };

  let savedRow = null;
  if (current.id) {
    const { data, error } = await supabase
      .from('institution_settings')
      .update(updatePayload)
      .eq('id', current.id)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Database error associating uploaded college logo: ${error.message}`);
    }
    savedRow = data;
  } else {
    const fullPayload = {
      ...DEFAULT_INSTITUTION_SETTINGS,
      ...updatePayload,
    };
    delete fullPayload.id;
    delete fullPayload.logo_url;
    delete fullPayload.favicon_url;
    delete fullPayload.app_logo_url;
    delete fullPayload.application_logo_url;
    delete fullPayload.question_paper_logo_url;
    delete fullPayload.formatted_address;

    const { data, error } = await supabase
      .from('institution_settings')
      .insert([fullPayload])
      .select('*')
      .single();

    if (error) {
      throw new Error(`Database error creating record with uploaded college logo: ${error.message}`);
    }
    savedRow = data;
  }

  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: current.question_paper_logo_storage_path || current.logo_storage_path ? 'COLLEGE_LOGO_REPLACED' : 'COLLEGE_LOGO_UPLOADED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: savedRow?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: `Question paper college logo uploaded successfully (Version ${nextLogoVersion}).`,
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      storage_path_sanitized: uniqueStoragePath,
      question_paper_logo_version: nextLogoVersion,
      configuration_version: nextConfigVersion,
      file_size_bytes: fileBuffer.length,
      mime_type: determinedMime,
    },
  });

  return {
    success: true,
    message: 'College logo uploaded and applied to examination documents successfully.',
    logo_url: updatedSettings.question_paper_logo_url,
    logo_version: updatedSettings.question_paper_logo_version || updatedSettings.logo_version,
    question_paper_logo_url: updatedSettings.question_paper_logo_url,
    question_paper_logo_version: updatedSettings.question_paper_logo_version,
    configuration_version: updatedSettings.configuration_version,
    settings: updatedSettings,
  };
}

/**
 * Removes question paper college logo.
 */
async function removeQuestionPaperLogo(adminUserId, reqMeta = {}) {
  const current = await getActiveSettings(true);
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  const updatePayload = {
    question_paper_logo_storage_path: null,
    logo_storage_path: null,
    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
  };

  if (current.id) {
    const { error } = await supabase
      .from('institution_settings')
      .update(updatePayload)
      .eq('id', current.id);

    if (error) {
      throw new Error(`Failed to remove question paper college logo: ${error.message}`);
    }
  }

  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: 'COLLEGE_LOGO_REMOVED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: current?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: 'College logo removed from examination papers.',
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      configuration_version: nextConfigVersion,
      previous_logo_path: current.question_paper_logo_storage_path || current.logo_storage_path,
    },
  });

  return {
    success: true,
    message: 'College logo removed from question papers.',
    settings: updatedSettings,
  };
}

/**
 * Uploads ExamGuard Application Logo (software identity, favicon, PWA icons, navigation headers).
 */
async function uploadApplicationLogo(adminUserId, fileBuffer, originalFilename, mimeType, reqMeta = {}) {
  const { determinedMime, determinedExt } = validateImageBuffer(fileBuffer, mimeType, originalFilename);

  const current = await getActiveSettings(true);
  const nextAppLogoVersion = (current.application_logo_version || 1) + 1;
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  const sanitizedBase = path.basename(originalFilename || 'app_logo', path.extname(originalFilename || '')).replace(/[^a-zA-Z0-9_-]/g, '_');
  const uniqueStoragePath = `application/logos/app_logo_v${nextAppLogoVersion}_${Date.now()}_${sanitizedBase}${determinedExt}`;
  const bucketName = config.brandingBucket || 'examguard-branding';

  let uploadRes = await supabase.storage
    .from(bucketName)
    .upload(uniqueStoragePath, fileBuffer, {
      contentType: determinedMime,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadRes.error && (uploadRes.error.message?.includes('not found') || uploadRes.error.statusCode === '404' || uploadRes.error.status === 404)) {
    try {
      await supabase.storage.createBucket(bucketName, {
        public: true,
        fileSizeLimit: 5242880,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
      });
      uploadRes = await supabase.storage
        .from(bucketName)
        .upload(uniqueStoragePath, fileBuffer, {
          contentType: determinedMime,
          upsert: true,
          cacheControl: '3600',
        });
    } catch (e) {
      console.warn('[InstitutionService] Bucket creation note:', e.message);
    }
  }

  if (uploadRes.error) {
    throw new Error(`Failed to upload application logo asset to storage (${bucketName}): ${uploadRes.error.message}`);
  }

  const updatePayload = {
    application_logo_storage_path: uniqueStoragePath,
    application_logo_version: nextAppLogoVersion,
    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
    is_active: true,
  };

  let savedRow = null;
  if (current.id) {
    const { data, error } = await supabase
      .from('institution_settings')
      .update(updatePayload)
      .eq('id', current.id)
      .select('*')
      .single();

    if (error) throw new Error(`Database error associating application logo: ${error.message}`);
    savedRow = data;
  } else {
    const fullPayload = {
      ...DEFAULT_INSTITUTION_SETTINGS,
      ...updatePayload,
    };
    delete fullPayload.id;
    delete fullPayload.logo_url;
    delete fullPayload.favicon_url;
    delete fullPayload.app_logo_url;
    delete fullPayload.application_logo_url;
    delete fullPayload.question_paper_logo_url;
    delete fullPayload.formatted_address;

    const { data, error } = await supabase
      .from('institution_settings')
      .insert([fullPayload])
      .select('*')
      .single();

    if (error) throw new Error(`Database error creating record with application logo: ${error.message}`);
    savedRow = data;
  }

  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: current.application_logo_storage_path ? 'APPLICATION_LOGO_REPLACED' : 'APPLICATION_LOGO_UPLOADED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: savedRow?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: `Application software identity logo uploaded successfully (Version ${nextAppLogoVersion}).`,
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      storage_path_sanitized: uniqueStoragePath,
      application_logo_version: nextAppLogoVersion,
      configuration_version: nextConfigVersion,
      file_size_bytes: fileBuffer.length,
      mime_type: determinedMime,
    },
  });

  return {
    success: true,
    message: 'Application logo uploaded and applied successfully.',
    application_logo_url: updatedSettings.application_logo_url,
    application_logo_version: updatedSettings.application_logo_version,
    configuration_version: updatedSettings.configuration_version,
    settings: updatedSettings,
  };
}

/**
 * Removes application logo and restores default ExamGuard shield emblem.
 */
async function removeApplicationLogo(adminUserId, reqMeta = {}) {
  const current = await getActiveSettings(true);
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  const updatePayload = {
    application_logo_storage_path: null,
    application_favicon_storage_path: null,
    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
  };

  if (current.id) {
    const { error } = await supabase
      .from('institution_settings')
      .update(updatePayload)
      .eq('id', current.id);

    if (error) throw new Error(`Failed to remove application logo: ${error.message}`);
  }

  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: 'APPLICATION_LOGO_REMOVED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: current?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: 'Application logo removed. Default ExamGuard logo restored.',
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      configuration_version: nextConfigVersion,
      previous_application_logo_path: current.application_logo_storage_path,
    },
  });

  return {
    success: true,
    message: 'Application logo removed. Default ExamGuard logo restored.',
    settings: updatedSettings,
  };
}

// Backwards compatibility aliases for existing tests and routes
async function uploadLogo(adminUserId, fileBuffer, originalFilename, mimeType, reqMeta = {}) {
  return uploadQuestionPaperLogo(adminUserId, fileBuffer, originalFilename, mimeType, reqMeta);
}

async function removeLogo(adminUserId, reqMeta = {}) {
  return removeQuestionPaperLogo(adminUserId, reqMeta);
}

/**
 * Generates a real sample question paper PDF for administrator verification.
 * Uses realistic Computer Engineering curriculum content and active branding settings.
 */
async function generateSamplePdf() {
  const pdfRendererService = require('./pdfRendererService');
  const activeSettings = await getActiveSettings();

  const sampleMetadata = {
    title: 'END SEMESTER EXAMINATION',
    subject: 'DESIGN AND ANALYSIS OF ALGORITHMS',
    course: 'T.E. (Computer Engineering)',
    subjectCode: '310241',
    semester: 'Semester - I',
    academicPattern: '2019 Pattern',
    durationHours: 2.5,
    totalMarks: 70,
    setCode: 'Set A',
    instructions: [
      'Answer Q1 or Q2, Q3 or Q4, Q5 or Q6, Q7 or Q8.',
      'Neat diagrams must be drawn wherever necessary.',
      'Figures to the right indicate full marks.',
      'Assume suitable data if necessary.',
    ],
  };

  const sampleSections = [
    {
      primaryQuestion: {
        number: 1,
        text: 'Explain the Divide and Conquer algorithmic paradigm. Solve the recurrence relation T(n) = 2T(n/2) + n using Master Theorem.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Define Big-O, Omega, and Theta asymptotic notations with formal mathematical equations.', marks: 5 },
          { label: 'b', text: 'Analyze the worst-case and average-case time complexity of Quick Sort algorithm.', marks: 4 },
        ],
      },
      alternativeQuestion: {
        number: 2,
        text: 'State and prove the Master Theorem for divide and conquer recurrences. Illustrate all three cases with suitable examples.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Write Strassen matrix multiplication algorithm and compare its complexity with standard multiplication.', marks: 5 },
          { label: 'b', text: 'Explain Amortized Analysis with an aggregate analysis example on a dynamic array.', marks: 4 },
        ],
      },
    },
    {
      primaryQuestion: {
        number: 3,
        text: 'Explain Dynamic Programming strategy. Solve the 0/1 Knapsack problem for n=4 items with weights [2, 3, 4, 5] and values [3, 4, 5, 6] with Knapsack capacity W=5.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Compare Greedy approach and Dynamic Programming with suitable engineering examples.', marks: 5 },
          { label: 'b', text: 'Formulate the recurrence relation for Longest Common Subsequence (LCS) problem.', marks: 4 },
        ],
      },
      alternativeQuestion: {
        number: 4,
        text: 'Explain Bellman-Ford single source shortest path algorithm. Does it work with negative edge weights? Justify.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Solve Matrix Chain Multiplication problem for sequence <10, 20, 30, 40, 30>. Find optimal parenthesization.', marks: 5 },
          { label: 'b', text: 'Explain optimal substructure and overlapping subproblems properties in Dynamic Programming.', marks: 4 },
        ],
      },
    },
    {
      primaryQuestion: {
        number: 5,
        text: 'Explain Backtracking technique. Solve the 8-Queens problem using state space tree representation and bounding functions.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Write an algorithm for Graph Coloring problem using Backtracking. State its state space size.', marks: 5 },
          { label: 'b', text: 'Explain the Hamiltonian Cycles problem and how Backtracking prevents exhaustive state enumeration.', marks: 4 },
        ],
      },
      alternativeQuestion: {
        number: 6,
        text: 'Explain Branch and Bound technique. Solve Traveling Salesperson Problem (TSP) using LC Branch and Bound with reduced matrix technique.',
        marks: 9,
        subquestions: [
          { label: 'a', text: 'Compare FIFO Branch and Bound with Least Cost (LC) Branch and Bound strategies.', marks: 5 },
          { label: 'b', text: 'Discuss the 15-Puzzle problem formulation using Branch and Bound with Manhattan distance heuristic.', marks: 4 },
        ],
      },
    },
  ];

  const pdfBuffer = await pdfRendererService.renderQuestionPaperPDF({
    metadata: sampleMetadata,
    sections: sampleSections,
    institution: activeSettings,
  });

  const sanitizedCollege = (activeSettings.college_short_name || 'ExamGuard').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Sample_Question_Paper_${sanitizedCollege}.pdf`;

  return {
    buffer: pdfBuffer,
    filename,
    contentType: 'application/pdf',
  };
}

/**
 * Restores the complete default ExamGuard institutional branding.
 */
async function restoreDefaultBranding(adminUserId, reqMeta = {}) {
  const current = await getActiveSettings(true);
  const nextConfigVersion = (current.configuration_version || 1) + 1;

  const defaultPayload = {
    college_name: null,
    college_short_name: null,
    education_society_name: null,
    institute_code: null,
    affiliated_university: null,
    established_year: null,
    college_email: null,
    college_phone: null,
    college_website: null,
    address_line_1: null,
    address_line_2: null,
    city: null,
    taluka: null,
    district: null,
    state: null,
    pin_code: null,
    country: 'India',
    department_name: 'Department of Computer Engineering',
    department_short_name: 'COMP',
    hod_name: null,
    examination_cell_name: 'Examination Cell',
    examination_cell_email: null,
    examination_cell_phone: null,
    logo_storage_path: null,
    favicon_storage_path: null,
    question_paper_logo_storage_path: null,
    application_logo_storage_path: null,
    application_favicon_storage_path: null,
    application_branding_preferences: DEFAULT_INSTITUTION_SETTINGS.application_branding_preferences,
    branding_preferences: DEFAULT_INSTITUTION_SETTINGS.branding_preferences,
    paper_header_preferences: DEFAULT_INSTITUTION_SETTINGS.paper_header_preferences,
    institutional_footer: null,
    configuration_version: nextConfigVersion,
    updated_by: adminUserId || null,
    is_active: true,
  };

  if (current.id) {
    const { error } = await supabase
      .from('institution_settings')
      .update(defaultPayload)
      .eq('id', current.id);

    if (error) {
      throw new Error(`Failed to restore default branding: ${error.message}`);
    }
  }

  cachedSettings = null;
  const updatedSettings = await getActiveSettings(true);

  await auditLogService.logAuditEvent({
    userId: adminUserId,
    role: 'ADMIN',
    action: 'BRANDING_RESTORED',
    resourceType: 'INSTITUTION_SETTINGS',
    resourceId: current?.id || 'ACTIVE',
    outcome: 'SUCCESS',
    summary: 'Default ExamGuard institutional branding restored globally.',
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: {
      configuration_version: nextConfigVersion,
    },
  });

  return {
    success: true,
    message: 'Default ExamGuard branding restored globally.',
    settings: updatedSettings,
  };
}

module.exports = {
  DEFAULT_INSTITUTION_SETTINGS,
  getActiveSettings,
  getPublicBranding,
  updateSettings,
  uploadLogo,
  removeLogo,
  uploadApplicationLogo,
  removeApplicationLogo,
  uploadQuestionPaperLogo,
  removeQuestionPaperLogo,
  generateSamplePdf,
  restoreDefaultBranding,
  formatInstitutionalAddress,
  validateImageBuffer,
  validateInstitutionSettingsInput,
  resolvePublicAssetUrl,
};
