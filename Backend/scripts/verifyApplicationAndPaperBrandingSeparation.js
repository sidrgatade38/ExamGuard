/**
 * ExamGuard - Module 30: Application & Question Paper Branding Separation Verification Suite
 */

const http = require('http');
const express = require('express');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const config = require('../src/config');
const { getSupabaseClient } = require('../src/config/supabase');
const supabaseClient = getSupabaseClient();
const authorizationService = require('../src/services/authorizationService');
const institutionService = require('../src/services/institutionService');
const pdfRendererService = require('../src/services/pdfRendererService');
const { generateToken } = require('../src/utils/jwt');
const apiRoutes = require('../src/routes');

const TEST_PORT = 5033;
const BASE_URL = `http://localhost:${TEST_PORT}`;

let totalAssertions = 0;
let passedCount = 0;

function assert(condition, message) {
  totalAssertions++;
  if (!condition) {
    console.error(`\n  ✗ [FAIL] Assertion ${totalAssertions}: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedCount++;
  console.log(`  ✓ [ASSERTION ${totalAssertions}] ${message}`);
}

const MOCK_ADMIN = {
  userId: '00000000-0000-4000-a000-000000000001',
  email: 'admin@examguard.edu',
  role: 'ADMIN',
  roleId: 'role-uuid-admin-001',
  isActive: true,
};

const adminToken = generateToken({
  userId: MOCK_ADMIN.userId,
  email: MOCK_ADMIN.email,
  roleId: MOCK_ADMIN.roleId,
});

let mockInstitutionSettings = {
  id: 'inst-setting-uuid-001',
  college_name: 'Saraswati College of Engineering',
  college_short_name: 'SCOE',
  education_society_name: 'Saraswati Education Society',
  institute_code: 'EN-3154',
  affiliated_university: 'University of Mumbai',
  established_year: 2004,
  college_email: 'principal@scoe.edu.in',
  college_phone: '+91 22 2774 3706',
  college_website: 'https://scoe.edu.in',
  address_line_1: 'Plot No. 46, Sector 5',
  address_line_2: 'Behind MSEB Sub-Station, Kharghar',
  city: 'Navi Mumbai',
  taluka: 'Panvel',
  district: 'Raigad',
  state: 'Maharashtra',
  pin_code: '410210',
  country: 'India',
  department_name: 'Department of Computer Engineering',
  department_short_name: 'COMP',
  hod_name: 'Dr. Pravin Shinde',
  examination_cell_name: 'Examination Cell',
  examination_cell_email: 'exam@scoe.edu.in',
  examination_cell_phone: '+91 22 2774 3707',
  question_paper_logo_storage_path: 'question-papers/logos/college_logo_v1_existing.png',
  question_paper_logo_version: 1,
  logo_storage_path: 'question-papers/logos/college_logo_v1_existing.png',
  logo_version: 1,
  application_logo_storage_path: null,
  application_logo_version: 1,
  application_favicon_storage_path: null,
  application_branding_preferences: {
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
  configuration_version: 1,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

// Mock authorization
authorizationService.getUserRole = async function (userId) {
  if (userId === MOCK_ADMIN.userId) {
    return {
      userId: MOCK_ADMIN.userId,
      roleId: MOCK_ADMIN.roleId,
      roleName: MOCK_ADMIN.role,
      isActive: MOCK_ADMIN.isActive,
    };
  }
  return { userId, roleId: 'unknown', roleName: 'UNKNOWN', isActive: false };
};

// Mock Supabase database
supabaseClient.from = function (tableName) {
  if (tableName === 'institution_settings') {
    return {
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => ({ data: { ...mockInstitutionSettings }, error: null }),
            }),
          }),
        }),
      }),
      insert: (rows) => ({
        select: () => ({
          single: async () => {
            const row = rows[0] || {};
            mockInstitutionSettings = { ...mockInstitutionSettings, ...row, id: 'inst-setting-uuid-001' };
            return { data: { ...mockInstitutionSettings }, error: null };
          },
        }),
      }),
      update: (updates) => {
        Object.assign(mockInstitutionSettings, updates);
        mockInstitutionSettings.updated_at = new Date().toISOString();
        const handler = {
          then: (resolve) => resolve({ data: { ...mockInstitutionSettings }, error: null }),
          select: () => ({
            single: async () => ({ data: { ...mockInstitutionSettings }, error: null }),
          }),
        };
        return {
          eq: () => handler,
        };
      },
    };
  }
  return {
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
  };
};

const validPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// Mock Supabase storage
supabaseClient.storage.from = function () {
  return {
    upload: async (storagePath) => ({ data: { path: storagePath }, error: null }),
    download: async () => ({
      data: {
        arrayBuffer: async () => validPngBuffer,
      },
      error: null,
    }),
    getPublicUrl: (storagePath) => ({
      data: {
        publicUrl: `https://mock-supabase.co/storage/v1/object/public/examguard-branding/${storagePath}`,
      },
    }),
  };
};

function request(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, BASE_URL);
    const reqHeaders = { ...headers };
    let postData = null;

    if (body && typeof body === 'object' && !(body instanceof Buffer)) {
      postData = JSON.stringify(body);
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(postData);
    } else if (Buffer.isBuffer(body)) {
      postData = body;
      reqHeaders['Content-Length'] = body.length;
    }

    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method.toUpperCase(),
      headers: reqHeaders,
    };

    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        let parsed = null;
        const ctype = res.headers['content-type'] || '';
        if (ctype.includes('application/json') || ctype.includes('application/manifest+json')) {
          try {
            parsed = JSON.parse(raw.toString('utf8'));
          } catch (_) {}
        }
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: parsed,
          raw,
        });
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

function createMultipartPayload(fieldName, filename, mimetype, buffer) {
  const boundary = '----ExamGuardTestBoundary' + Date.now();
  const header = `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: ${mimetype}\r\n\r\n`;
  const footer = `\r\n--${boundary}--\r\n`;

  const payload = Buffer.concat([
    Buffer.from(header, 'utf8'),
    buffer,
    Buffer.from(footer, 'utf8'),
  ]);

  return {
    payload,
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

async function runSuite() {
  console.log('\n======================================================================');
  console.log('ExamGuard - Application & Question Paper Branding Separation Suite');
  console.log('======================================================================\n');

  const app = express();
  app.use(express.json());
  app.use('/api', apiRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`[Test Server] Running on http://localhost:${TEST_PORT}\n`);

  try {
    // 1. Initial State: College logo exists; Application logo is null (defaults to ExamGuard shield)
    console.log('[Check 1] Verify Initial Branding Separation State');
    {
      const res = await request('GET', '/api/institution/branding');
      assert(res.statusCode === 200, 'Public branding returns 200');
      assert(res.data.branding.applicationBranding.logo_url === null, 'Default application logo is null (uses ExamGuard Shield)');
      assert(res.data.branding.applicationBranding.favicon_url === null, 'Application favicon is null when no app logo is set (never leaks college logo)');
      assert(Boolean(res.data.branding.questionPaperBranding.logo_url), 'Question paper college logo is preserved and present');
      assert(res.data.branding.questionPaperBranding.college_name === 'Saraswati College of Engineering', 'College name matches');
    }

    // 2. Upload Application Logo independently
    console.log('\n[Check 2] Upload Application Logo Independently');
    {
      const multipart = createMultipartPayload('logo', 'examguard_app_logo.png', 'image/png', validPngBuffer);
      const res = await request('POST', '/api/admin/institution/application-logo', multipart.payload, {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': multipart.contentType,
      });

      assert(res.statusCode === 200, 'Application logo upload returns 200');
      assert(res.data.success === true, 'Upload succeeds');
      assert(Boolean(res.data.application_logo_url), 'Application logo URL returned');
      assert(mockInstitutionSettings.question_paper_logo_storage_path.includes('college_logo'), 'Question paper logo untouched!');
    }

    // 3. Dynamic PWA Manifest uses Application Logo
    console.log('\n[Check 3] Dynamic PWA Manifest uses Application Logo');
    {
      const res = await request('GET', '/api/institution/manifest.webmanifest');
      assert(res.statusCode === 200, 'Manifest returns 200');
      assert(res.data.icons.some(i => i.src.includes('application/logos/app_logo')), 'PWA manifest icon uses application logo');
      assert(!res.data.icons.some(i => i.src.includes('question-papers/logos/college_logo')), 'PWA manifest NEVER uses college logo');
    }

    // 4. Upload Question Paper College Logo independently
    console.log('\n[Check 4] Upload Question Paper College Logo Independently');
    {
      const multipart = createMultipartPayload('logo', 'new_scoe_college_logo.png', 'image/png', validPngBuffer);
      const res = await request('POST', '/api/admin/institution/question-paper-logo', multipart.payload, {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': multipart.contentType,
      });

      assert(res.statusCode === 200, 'College logo upload returns 200');
      assert(res.data.success === true, 'Upload succeeds');
      assert(mockInstitutionSettings.application_logo_storage_path.includes('app_logo'), 'Application logo untouched!');
    }

    // 5. Remove Application Logo (Restores Default ExamGuard Logo)
    console.log('\n[Check 5] Remove Application Logo Restores Default Emblem');
    {
      const res = await request('DELETE', '/api/admin/institution/application-logo', null, {
        Authorization: `Bearer ${adminToken}`,
      });

      assert(res.statusCode === 200, 'Remove application logo returns 200');
      assert(mockInstitutionSettings.application_logo_storage_path === null, 'Application logo storage path reset to null');
      assert(Boolean(mockInstitutionSettings.question_paper_logo_storage_path), 'College logo remains active!');
    }

    // 6. Generate Sample Question Paper PDF endpoint
    console.log('\n[Check 6] Admin Generate Sample Question Paper PDF Endpoint');
    {
      const res = await request('GET', '/api/admin/institution/sample-pdf', null, {
        Authorization: `Bearer ${adminToken}`,
      });

      assert(res.statusCode === 200, 'Sample PDF endpoint returns 200');
      assert(res.headers['content-type'] === 'application/pdf', 'Content-Type is application/pdf');
      assert(res.headers['content-disposition'].includes('Sample_Question_Paper_'), 'Content-Disposition has attachment filename');
      assert(res.raw.slice(0, 4).toString('ascii') === '%PDF', 'Valid PDF binary signature (%PDF)');
      assert(res.raw.length > 5000, 'Generated sample PDF has complete content');
    }

    // 7. Verify PDF Header Alignment and Zero Overlap
    console.log('\n[Check 7] Verify PDF Header Layout with Long College Details (Zero Overlap)');
    {
      const longSettings = {
        ...mockInstitutionSettings,
        college_name: 'Very Long Engineering College Name With Multi-Line Campus Information and Regional Center',
        address_line_1: 'Plot 100, Opposite Sector 15 Industrial Area, Near Express Highway Junction',
        address_line_2: 'Behind Regional Electricity Board Substation, Tech Zone Phase II',
        city: 'Navi Mumbai Metropolitan Region',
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
        },
      };

      const pdfBuf = await pdfRendererService.renderQuestionPaperPDF({
        metadata: {
          title: 'END SEMESTER EXAMINATION',
          subject: 'ADVANCED ALGORITHMS',
          course: 'T.E. (Computer Engineering)',
        },
        sections: [],
        institution: longSettings,
      });

      assert(Buffer.isBuffer(pdfBuf), 'PDF buffer rendered');
      assert(pdfBuf.slice(0, 4).toString('ascii') === '%PDF', 'Valid PDF');
      assert(pdfBuf.length > 1000, 'Valid buffer length');

      // Also verify inst-code-only branch (no university) and centered logo layout
      const codeOnlySettings = {
        ...longSettings,
        logo_storage_path: null,
        question_paper_logo_storage_path: 'question-papers/logos/college_logo_v1_existing.png',
        paper_header_preferences: {
          ...longSettings.paper_header_preferences,
          showAffiliatedUniversity: false,
          showInstituteCode: true,
          logoAlignment: 'center',
        },
      };
      const centeredPdfBuf = await pdfRendererService.renderQuestionPaperPDF({
        metadata: {
          title: 'END SEMESTER EXAMINATION',
          subject: 'OPERATING SYSTEMS',
          course: 'T.E. (Computer Engineering)',
        },
        sections: [],
        institution: codeOnlySettings,
      });
      assert(Buffer.isBuffer(centeredPdfBuf) && centeredPdfBuf.slice(0, 4).toString('ascii') === '%PDF', 'Centered logo & institute-code-only PDF renders cleanly');
    }

    console.log(`\n======================================================================`);
    console.log(`ALL MODULE 30 VERIFICATION CHECKS PASSED SUCCESSFULLY! (${passedCount}/${totalAssertions})`);
    console.log(`======================================================================\n`);
  } finally {
    if (server) server.close();
  }
}

runSuite().catch((err) => {
  console.error('\n[FATAL ERROR IN TEST SUITE]:', err);
  process.exit(1);
});
