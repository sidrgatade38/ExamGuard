/**
 * ExamGuard - Automated Chrome CDP Responsive Audit & Overflow Regression Suite
 *
 * Tests all public & role-protected routes, tabs, multi-step wizard flows,
 * dialogs/modals, standalone PWA emulation, and long-content edge cases across
 * all required viewports (320px to 2560px + mobile landscape).
 *
 * Usage:
 *   node Frontend/scripts/responsiveAudit.mjs --phase=before
 *   node Frontend/scripts/responsiveAudit.mjs --phase=after
 */

import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.resolve(__dirname, '../dist');

const args = process.argv.slice(2);
const phaseArg = args.find((a) => a.startsWith('--phase='));
const PHASE = phaseArg ? phaseArg.split('=')[1] : 'after';

const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR ||
  path.resolve('C:/Users/visha/.gemini/antigravity/brain/a9829ffb-e68e-44bd-adae-491bbd689aab/screenshots');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const ALL_VIEWPORTS = [
  { name: '320px-xs-mobile', width: 320, height: 640, isMobile: true },
  { name: '360px-sm-mobile', width: 360, height: 740, isMobile: true },
  { name: '375px-std-mobile', width: 375, height: 667, isMobile: true },
  { name: '390px-mod-mobile', width: 390, height: 844, isMobile: true },
  { name: '414px-lg-mobile', width: 414, height: 896, isMobile: true },
  { name: '430px-xl-mobile', width: 430, height: 932, isMobile: true },
  { name: '600px-sm-tablet', width: 600, height: 960, isMobile: true },
  { name: '768px-tablet-port', width: 768, height: 1024, isMobile: true },
  { name: '820px-tablet-land', width: 820, height: 1180, isMobile: true },
  { name: '1024px-tablet-wide', width: 1024, height: 768, isMobile: false },
  { name: '1280px-sm-laptop', width: 1280, height: 800, isMobile: false },
  { name: '1366px-laptop', width: 1366, height: 768, isMobile: false },
  { name: '1440px-desktop', width: 1440, height: 900, isMobile: false },
  { name: '1920px-fullhd', width: 1920, height: 1080, isMobile: false },
  { name: '2560px-large', width: 2560, height: 1440, isMobile: false },
  { name: '667x375-mobile-landscape', width: 667, height: 375, isMobile: true },
];

const BEFORE_VIEWPORTS = [
  { name: '320px-xs-mobile', width: 320, height: 640, isMobile: true },
  { name: '375px-std-mobile', width: 375, height: 667, isMobile: true },
  { name: '768px-tablet-port', width: 768, height: 1024, isMobile: true },
  { name: '1280px-sm-laptop', width: 1280, height: 800, isMobile: false },
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Tiny 1x1 transparent PNG data URI for fast local rendering with zero external network calls
const SAMPLE_LOGO_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAbUlEQVR4nO3QMQEAMAzAsPp/0zPwKRA6Z9Y9MzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzM7MHHzO9A0e4V81NAAAAAElFTkSuQmCC';

const MOCK_BRANDING = {
  applicationBranding: {
    logo_url: SAMPLE_LOGO_DATA_URL,
    favicon_url: SAMPLE_LOGO_DATA_URL,
    logo_version: 2,
    branding_preferences: { primaryColor: '#2563eb', accentColor: '#0f172a', displayTagline: true },
  },
  questionPaperBranding: {
    logo_url: SAMPLE_LOGO_DATA_URL,
    college_name: 'Saraswati Institute of Computer Engineering & Technology Research Center',
    college_short_name: 'SICETR',
    education_society_name: 'Saraswati Vidya Prasarak Mandal Education Society',
    institute_code: 'EN-6271',
    affiliated_university: 'Savitribai Phule Pune University (SPPU)',
    department_name: 'Department of Computer Engineering',
    department_short_name: 'COMP',
    examination_cell_name: 'Central Examination Cell',
    formatted_address: 'Survey No. 27, Near Trimurti Chowk, Dhankawadi, Pune, Dist: Pune, Maharashtra - 411043',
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
      institutionalFooterText: 'Strictly Confidential Examination Material',
    },
    institutional_footer: '',
  },
  college_name: 'Saraswati Institute of Computer Engineering & Technology Research Center',
  college_short_name: 'SICETR',
  education_society_name: 'Saraswati Vidya Prasarak Mandal Education Society',
  institute_code: 'EN-6271',
  affiliated_university: 'Savitribai Phule Pune University (SPPU)',
  established_year: 1999,
  college_email: 'principal@sicetr-computer.edu.in',
  college_phone: '+91 20 2437 1101',
  college_website: 'https://www.sicetr-computer.edu.in',
  address_line_1: 'Survey No. 27, Near Trimurti Chowk',
  address_line_2: 'Dhankawadi',
  city: 'Pune',
  taluka: 'Haveli',
  district: 'Pune',
  state: 'Maharashtra',
  pin_code: '411043',
  country: 'India',
  department_name: 'Department of Computer Engineering',
  department_short_name: 'COMP',
  hod_name: 'Dr. A. B. Deshmukh',
  examination_cell_name: 'Central Examination Cell',
  examination_cell_email: 'examcell@sicetr-computer.edu.in',
  examination_cell_phone: '+91 20 2437 1102',
  logo_url: SAMPLE_LOGO_DATA_URL,
  app_logo_url: SAMPLE_LOGO_DATA_URL,
  application_logo_url: SAMPLE_LOGO_DATA_URL,
  question_paper_logo_url: SAMPLE_LOGO_DATA_URL,
  favicon_url: SAMPLE_LOGO_DATA_URL,
  formatted_address: 'Survey No. 27, Near Trimurti Chowk, Dhankawadi, Pune, Dist: Pune, Maharashtra - 411043',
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
  configuration_version: 3,
  updated_at: new Date().toISOString(),
};

const MOCK_USERS = [
  {
    id: 'user-admin-01',
    name: 'Dr. Vikramaditya Kulkarni',
    email: 'admin.kulkarni@sicetr-computer.edu.in',
    role: 'ADMIN',
    isActive: true,
    isDeleted: false,
    status: 'ACTIVE',
    createdAt: '2026-01-15T10:00:00Z',
  },
  {
    id: 'user-teacher-01',
    name: 'Prof. Sneha Patwardhan',
    email: 'sneha.patwardhan@sicetr-computer.edu.in',
    role: 'TEACHER',
    isActive: true,
    isDeleted: false,
    status: 'ACTIVE',
    createdAt: '2026-02-01T09:30:00Z',
  },
  {
    id: 'user-coord-01',
    name: 'Prof. Rajeshwar Joshi',
    email: 'coordinator.joshi@sicetr-computer.edu.in',
    role: 'EXAM_COORDINATOR',
    isActive: true,
    isDeleted: false,
    status: 'PENDING',
    createdAt: '2026-02-12T14:20:00Z',
  },
];

const MOCK_PAPERS = [
  {
    id: 'paper-uuid-001',
    title: 'End Semester Examination - May 2026',
    subject: 'Design and Analysis of Algorithms',
    semester: 'Semester 5',
    academic_year: '2025-2026',
    academicYear: '2025-2026',
    exam_type: 'End Semester Examination',
    examType: 'End Semester Examination',
    exam_date: '2026-05-18',
    examDate: '2026-05-18',
    scheduled_delivery_date: '2026-05-17',
    scheduledDeliveryDate: '2026-05-17',
    status: 'SCHEDULED',
    review_status: 'RECOMMENDED',
    reviewStatus: 'RECOMMENDED',
    verificationStatus: 'VERIFIED',
    isDeliverable: true,
    file_name: 'DAA_EndSem_SetA_Encrypted.pdf',
    fileName: 'DAA_EndSem_SetA_Encrypted.pdf',
    file_size: 245760,
    fileSize: 245760,
    submitted_at: '2026-05-10T11:20:00Z',
    submittedAt: '2026-05-10T11:20:00Z',
    department: 'Department of Computer Engineering',
    pattern: '2019 Pattern',
    teacher: { name: 'Prof. Sneha Patwardhan', email: 'sneha.patwardhan@sicetr-computer.edu.in' },
    reviewer: { name: 'Prof. Rajeshwar Joshi' },
    reviewed_at: '2026-05-11T16:45:00Z',
    review_comments: 'Verified all CO/PO mappings and balanced difficulty across Set A and Set B.',
    digital_signatures: [{ algorithm: 'RSA-PSS-SHA256', fileHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' }],
    digitalSignature: { algorithm: 'RSA-PSS-SHA256', fileHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
    question_paper_assignments: [{ recipient: { name: 'Prof. Rajeshwar Joshi', email: 'coordinator.joshi@sicetr-computer.edu.in' }, delivery_status: 'PENDING', scheduled_delivery_date: '2026-05-17' }],
    assignment: { deliveryStatus: 'PENDING', scheduledDeliveryDate: '2026-05-17' },
  },
  {
    id: 'paper-uuid-002',
    title: 'In-Semester Examination - Unit 1 & 2',
    subject: 'Computer Networks & Security',
    semester: 'Semester 6',
    academic_year: '2025-2026',
    academicYear: '2025-2026',
    exam_type: 'In-Semester Examination',
    examType: 'In-Semester Examination',
    exam_date: '2026-05-24',
    examDate: '2026-05-24',
    scheduled_delivery_date: '2026-05-23',
    scheduledDeliveryDate: '2026-05-23',
    status: 'SUBMITTED',
    review_status: 'PENDING_REVIEW',
    reviewStatus: 'PENDING_REVIEW',
    verificationStatus: 'PENDING',
    isDeliverable: false,
    file_name: 'CNS_InSem_SetB_Encrypted.pdf',
    fileName: 'CNS_InSem_SetB_Encrypted.pdf',
    file_size: 184320,
    fileSize: 184320,
    submitted_at: '2026-05-12T08:15:00Z',
    submittedAt: '2026-05-12T08:15:00Z',
    department: 'Department of Computer Engineering',
    pattern: '2024 Pattern',
    teacher: { name: 'Prof. Sneha Patwardhan', email: 'sneha.patwardhan@sicetr-computer.edu.in' },
    digitalSignature: { algorithm: 'RSA-PSS-SHA256', fileHash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4' },
    assignment: { deliveryStatus: 'PENDING', scheduledDeliveryDate: '2026-05-23' },
  },
];

const MOCK_DRAFTS = [
  {
    id: 'draft-001',
    title: 'End Sem Exam — System Programming & Operating System (70M)',
    subject: 'System Programming & Operating System',
    step: 4,
    updated_at: '2026-05-11T15:00:00Z',
    blueprint: {
      title: 'End Sem Exam',
      subject: 'System Programming & Operating System',
      course: 'B.E. (Computer Engineering)',
      classYear: 'TE',
      semester: 'Semester 5',
      academicPattern: '2019',
      subjectCode: '310243',
      durationHours: 2.5,
      totalMarks: 70,
      sections: [
        {
          groupOrder: 1,
          groupLabel: 'Group 1 (Unit 1: Assemblers)',
          primaryQuestionNumber: 1,
          alternativeQuestionNumber: 2,
          targetMarks: 17,
          targetUnit: 1,
          subquestionsConfig: [
            { subPart: 'a', marks: 8, difficulty: 'MEDIUM', questionType: 'DESCRIPTIVE', unit: 1 },
            { subPart: 'b', marks: 9, difficulty: 'HARD', questionType: 'ANALYTICAL', unit: 1 },
          ],
        },
        {
          groupOrder: 2,
          groupLabel: 'Group 2 (Unit 2: Macro Processors)',
          primaryQuestionNumber: 3,
          alternativeQuestionNumber: 4,
          targetMarks: 18,
          targetUnit: 2,
          subquestionsConfig: [
            { subPart: 'a', marks: 9, difficulty: 'MEDIUM', questionType: 'DESCRIPTIVE', unit: 2 },
            { subPart: 'b', marks: 9, difficulty: 'HARD', questionType: 'DESCRIPTIVE', unit: 2 },
          ],
        },
      ],
    },
    generatedPaperData: {
      paperId: 'gen-paper-001',
      sets: [
        {
          id: 'set-a-001',
          setCode: 'Set A',
          setOrder: 1,
          totalMarks: 35,
          paperStructureSnapshot: {
            sections: [
              {
                groupOrder: 1,
                groupLabel: 'Group 1 (Unit 1: Assemblers)',
                targetUnit: 1,
                targetMarks: 17,
                primaryQuestionNumber: 1,
                alternativeQuestionNumber: 2,
                primaryQuestion: {
                  id: 'q1',
                  questionText: 'Explain Two-Pass Assembler architecture with neat flowchart and data structures (SYMTAB, LITTAB, OPTAB).',
                  marks: 17,
                  difficulty: 'MEDIUM',
                  sourceSet: 'Set A',
                  authorName: 'Prof. Sneha Patwardhan',
                  subquestions: [
                    { subPart: 'a', questionText: 'Explain Pass-I and Pass-II of Two-Pass Assembler with neat data structures.', marks: 8 },
                    { subPart: 'b', questionText: 'Trace intermediate code generation for a given assembly language snippet.', marks: 9 },
                  ],
                },
                alternativeQuestion: {
                  id: 'q2',
                  questionText: 'Compare Single-Pass vs Two-Pass Assembler handling of forward references.',
                  marks: 17,
                  difficulty: 'HARD',
                  sourceSet: 'Set A',
                  authorName: 'Prof. Sneha Patwardhan',
                  subquestions: [
                    { subPart: 'a', questionText: 'Explain forward reference problem and backpatching table.', marks: 8 },
                    { subPart: 'b', questionText: 'Differentiate Variant-I and Variant-II intermediate code formats.', marks: 9 },
                  ],
                },
              },
            ],
          },
        },
        {
          id: 'set-b-001',
          setCode: 'Set B',
          setOrder: 2,
          totalMarks: 35,
          paperStructureSnapshot: {
            sections: [],
          },
        },
      ],
    },
  },
];

const MOCK_QUESTIONS = [
  {
    id: 'qb-1',
    unitNumber: 1,
    topic: 'Two-Pass Assembler',
    questionText: 'Explain Pass-I and Pass-II of Two-Pass Assembler with neat data structures (SYMTAB, OPTAB, LITTAB, POOLTAB) and forward reference handling.',
    questionType: 'DESCRIPTIVE',
    marks: 8,
    difficulty: 'MEDIUM',
    courseOutcome: 'CO1',
    programOutcome: 'PO1',
    bloomTaxonomy: 'L2 - Understand',
  },
  {
    id: 'qb-2',
    unitNumber: 2,
    topic: 'Macro Processors',
    questionText: 'Design and explain the data structures MNT, MDT, ALA, KPDTAB used in a Macro Preprocessor with an illustrative nested macro example.',
    questionType: 'ANALYTICAL',
    marks: 9,
    difficulty: 'HARD',
    courseOutcome: 'CO2',
    programOutcome: 'PO2',
    bloomTaxonomy: 'L4 - Analyze',
  },
];

function createMockApiServer() {
  return http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const urlObj = new URL(req.url, 'http://127.0.0.1:5000');
    const p = urlObj.pathname;
    const authHeader = req.headers['authorization'] || '';

    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };

    if (p === '/api/health') return json(200, { success: true });
    if (p === '/api/institution/branding') return json(200, { success: true, branding: MOCK_BRANDING });
    if (p === '/api/institution/manifest.webmanifest') return json(200, { name: 'ExamGuard', short_name: 'ExamGuard' });

    if (p === '/api/auth/me') {
      let role = 'ADMIN';
      if (authHeader.includes('token-teacher')) role = 'TEACHER';
      else if (authHeader.includes('token-coord')) role = 'EXAM_COORDINATOR';
      const u = MOCK_USERS.find((x) => x.role === role) || MOCK_USERS[0];
      return json(200, { success: true, user: u });
    }
    if (p === '/api/auth/profile') {
      return json(200, {
        success: true,
        data: {
          name: 'Prof. Sneha Patwardhan',
          email: 'sneha.patwardhan@sicetr-computer.edu.in',
          facultyId: 'COMP-FAC-2041',
          designation: 'Associate Professor',
          qualification: 'Ph.D. (Computer Engineering)',
          specialization: 'Applied Cryptography & Distributed Systems',
          experienceYears: 9,
          phone: '+91 98765 43210',
          department: 'Department of Computer Engineering',
        },
      });
    }

    // Admin endpoints
    if (p === '/api/admin/users') {
      return json(200, {
        success: true,
        users: MOCK_USERS,
        pagination: { total: 3, page: 1, limit: 10, totalPages: 2 },
      });
    }
    if (p === '/api/admin/institution/settings') {
      return json(200, { success: true, settings: MOCK_BRANDING });
    }
    if (p === '/api/audit-logs') {
      return json(200, { success: true, logs: [], pagination: { total: 0, page: 1, limit: 15, totalPages: 1 } });
    }
    if (p === '/api/audit-logs/summary') {
      return json(200, { totalEvents: 142, successCount: 138, failureCount: 1, deniedCount: 3 });
    }

    // Academic endpoints
    if (p === '/api/academic/departments') return json(200, { data: [{ code: 'COMP', name: 'Department of Computer Engineering' }] });
    if (p === '/api/academic/courses') return json(200, { data: [{ id: 'c1', name: 'B.E. (Computer Engineering)', code: 'BE_COMP', degree: 'B.E.' }] });
    if (p === '/api/academic/patterns') return json(200, { data: [{ id: 'p1', name: '2019', code: 'PAT_2019', revisionYear: 2019 }, { id: 'p2', name: '2024', code: 'PAT_2024', revisionYear: 2024 }] });
    if (p === '/api/academic/semesters') return json(200, { data: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ number: n, label: `Semester ${n}` })) });
    if (p === '/api/academic/subjects') {
      return json(200, {
        data: [
          { id: 's1', title: 'System Programming & Operating System', code: '310243', shortName: 'SPOS', semester: 'Semester 5', totalMarks: 70, durationHours: 2.5 },
          { id: 's2', title: 'Design and Analysis of Algorithms', code: '310241', shortName: 'DAA', semester: 'Semester 5', totalMarks: 70, durationHours: 2.5 },
        ],
      });
    }
    if (p.includes('/units')) {
      return json(200, {
        data: [
          { unitNumber: 1, unitTitle: 'Unit 1: Assemblers & Compilers' },
          { unitNumber: 2, unitTitle: 'Unit 2: Macro Processors' },
          { unitNumber: 3, unitTitle: 'Unit 3: Linkers & Loaders' },
          { unitNumber: 4, unitTitle: 'Unit 4: OS Process Scheduling' },
        ],
      });
    }
    if (p === '/api/academic/paper-titles') return json(200, { data: [{ id: 't1', title: 'End Sem Exam', code: 'END_SEM' }, { id: 't2', title: 'In-Sem Exam', code: 'IN_SEM' }] });
    if (p === '/api/academic/designations') return json(200, { data: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer'] });
    if (p === '/api/academic/outcomes') return json(200, { data: null });
    if (p === '/api/academic/teacher-profile') return json(200, { data: { name: 'Prof. Sneha Patwardhan' } });

    // Teacher & Coordinator papers, drafts, QB, blueprints
    if (p === '/api/question-papers/my' || p === '/api/question-papers/assigned') {
      return json(200, { success: true, data: MOCK_PAPERS, questionPapers: MOCK_PAPERS, papers: MOCK_PAPERS });
    }
    if (p === '/api/question-papers/recipients') {
      return json(200, { success: true, data: [MOCK_USERS[2]], recipients: [MOCK_USERS[2]] });
    }
    if (p === '/api/exam-blueprints/drafts' || p === '/api/question-papers/drafts') {
      return json(200, { success: true, data: MOCK_DRAFTS });
    }
    if (p === '/api/exam-blueprints' && req.method === 'POST') {
      return json(200, { success: true, data: { id: 'bp-001' } });
    }
    if (p.includes('/feasibility')) {
      return json(200, {
        success: true,
        data: {
          feasible: true,
          totalBankQuestionsAvailable: 24,
          numSets: 2,
          maxOverlapPercentage: 40,
          poolAnalysis: [
            { unit: 1, marks: 8, availableCount: 6, requiredCount: 4, sufficient: true },
            { unit: 2, marks: 9, availableCount: 6, requiredCount: 4, sufficient: true },
          ],
        },
      });
    }
    if (p === '/api/question-paper-generator/generate') {
      return json(200, { success: true, data: MOCK_DRAFTS[0].generatedPaperData });
    }
    if (p === '/api/question-bank') {
      return json(200, { success: true, data: MOCK_QUESTIONS });
    }
    if (p === '/api/exam-coordinator/dashboard-stats') {
      const statsData = {
        totalAssigned: 2,
        readyForAccess: 1,
        awaitingDelivery: 1,
        upcomingDeliveriesCount: 1,
        nextDelivery: { deliveryDate: '2026-05-17' },
        integrityStats: { verified: 1, pending: 1, failed: 0, total: 2, verifiedRatePercent: 50 },
        statusCounts: { submitted: 1, scheduled: 1, available: 1, archived: 0 },
      };
      return json(200, {
        success: true,
        data: statsData,
        stats: statsData,
      });
    }
    if (p === '/api/exam-coordinator/recent-activity') {
      return json(200, { success: true, data: [], activity: [] });
    }
    if (p === '/api/exam-coordinator/question-papers') {
      return json(200, {
        success: true,
        data: MOCK_PAPERS,
        papers: MOCK_PAPERS,
        pagination: { total: 2, page: 1, limit: 50, totalPages: 1 },
      });
    }
    if (p.includes('/answer-key')) {
      return json(200, {
        success: true,
        submitted: true,
        fileName: 'DAA_EndSem_AnswerKey.pdf',
        fileSize: 132040,
        uploadedAt: '2026-05-19T09:00:00Z',
        status: 'ENCRYPTED_SEALED',
        submissionWindow: {
          canUpload: true,
          daysSinceExam: 1,
          status: 'OPEN',
          message: 'Answer key submission window is open.',
          examDate: '2026-05-18',
          preferredDeadline: '2026-05-20',
          maxDeadline: '2026-05-22',
        },
        digitalSignature: {
          algorithm: 'RSA-PSS-SHA256',
          fileHash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        },
      });
    }
    if (p.includes('/notifications')) {
      return json(200, { success: true, notifications: [], unreadCount: 0 });
    }

    return json(200, { success: true, data: {} });
  });
}

function createStaticServer() {
  return http.createServer((req, res) => {
    const urlPath = new URL(req.url, 'http://127.0.0.1').pathname;
    if (urlPath === '/sw.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end('self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));');
      return;
    }
    let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    if (path.basename(filePath) === 'index.html') {
      let html = fs.readFileSync(filePath, 'utf8');
      html = html.replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/gi, '');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = msg.params.args?.map((a) => a.value || a.description || '').join(' ');
        if (text && !text.includes('fonts.gstatic') && !text.includes('fonts.googleapis')) {
          this.consoleErrors.push(text);
        }
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.consoleErrors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception');
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('DOM.enable');
  }

  send(method, params = {}, timeoutMs = 15000) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout after ${timeoutMs}ms on ${method}`));
        }
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval exception');
    }
    return res.result?.value;
  }

  async screenshot(filePath) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' }, 35000);
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  }

  close() {
    try {
      this.ws.close();
    } catch (_) {}
  }
}

async function waitForMs(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function detectOverflow(cdp, label) {
  return cdp.eval(`(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docScrollW = document.documentElement.scrollWidth;
    const bodyScrollW = document.body.scrollWidth;

    function isInsideHorizontalScrollable(el) {
      let cur = el.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && cur.scrollWidth > cur.clientWidth) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    }

    const overflowing = [];
    const allEls = document.querySelectorAll('body *');
    for (const el of allEls) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      // Check if element itself is scrollable container exceeding viewport
      if (rect.right > vw + 2 || rect.left < -2) {
        if (!isInsideHorizontalScrollable(el)) {
          const tag = el.tagName.toLowerCase();
          const text = (el.innerText || '').trim().slice(0, 45).replace(/\\s+/g, ' ');
          overflowing.push({
            tag,
            className: typeof el.className === 'string' ? el.className : '',
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            vw,
            text,
          });
        }
      }
    }

    // Deduplicate child noise by keeping top 8 widest overflows
    overflowing.sort((a, b) => (b.right - a.right));
    return {
      label: ${JSON.stringify(label)},
      vw,
      vh,
      docScrollW,
      bodyScrollW,
      pageOverflow: docScrollW > vw + 1,
      overflowCount: overflowing.length,
      samples: overflowing.slice(0, 8),
    };
  })()`);
}

async function clickByText(cdp, selector, textMatch) {
  return cdp.eval(`(() => {
    const els = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
    const target = els.find(el => (el.innerText || el.textContent || '').includes(${JSON.stringify(textMatch)}));
    if (!target) return false;
    target.click();
    return true;
  })()`);
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
    srv.on('error', reject);
  });
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('Frontend/dist missing. Run npm run build first.');
    process.exit(1);
  }

  const apiServer = createMockApiServer();
  const staticServer = createStaticServer();

  await new Promise((r) => apiServer.listen(5000, '127.0.0.1', r));
  await new Promise((r) => staticServer.listen(0, '127.0.0.1', r));
  const staticPort = staticServer.address().port;
  const BASE_URL = `http://127.0.0.1:${staticPort}`;

  const browserPath = fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')
    ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

  const viewports = PHASE === 'before' ? BEFORE_VIEWPORTS : ALL_VIEWPORTS;
  const allResults = [];
  const allConsoleErrors = [];
  let cdp = null;

  const scenarios = [
      {
        id: 'login',
        role: null,
        route: '/login',
        setup: async () => {},
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '1280px-sm-laptop'],
      },
      {
        id: 'login-register',
        role: null,
        route: '/login',
        setup: async () => {
          await clickByText(cdp, 'button', 'Teacher Registration');
        },
        screenshotViewports: ['375px-std-mobile'],
      },
      {
        id: 'unauthorized',
        role: 'token-teacher',
        route: '/unauthorized',
        setup: async () => {},
        screenshotViewports: ['320px-xs-mobile'],
      },
      {
        id: 'admin-users',
        role: 'token-admin',
        route: '/admin',
        setup: async () => {},
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '768px-tablet-port', '1280px-sm-laptop'],
      },
      {
        id: 'admin-create-modal',
        role: 'token-admin',
        route: '/admin',
        setup: async () => {
          await clickByText(cdp, 'button', 'Create User');
        },
        screenshotViewports: ['375px-std-mobile'],
      },
      {
        id: 'admin-academic',
        role: 'token-admin',
        route: '/admin',
        setup: async () => {
          const clickedDesktop = await clickByText(cdp, 'header nav button', 'Academic & Paper Config');
          if (!clickedDesktop) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'Academic & Paper Config');
          }
          await waitForMs(250);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '768px-tablet-port'],
      },
      {
        id: 'admin-institution',
        role: 'token-admin',
        route: '/admin',
        setup: async () => {
          const clickedDesktop = await clickByText(cdp, 'header nav button', 'Institution Settings');
          if (!clickedDesktop) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'Institution Settings');
          }
          await waitForMs(250);
        },
        screenshotViewports: ['375px-std-mobile', '768px-tablet-port'],
      },
      {
        id: 'admin-institution-paper-format',
        role: 'token-admin',
        route: '/admin',
        setup: async () => {
          const clickedDesktop = await clickByText(cdp, 'header nav button', 'Institution Settings');
          if (!clickedDesktop) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'Institution Settings');
          }
          await waitForMs(250);
          await clickByText(cdp, 'button', '3. Paper Format & Live Preview');
          await waitForMs(200);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
      {
        id: 'teacher-dashboard',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {},
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '768px-tablet-port', '1280px-sm-laptop'],
      },
      {
        id: 'teacher-profile',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {
          const ok = await clickByText(cdp, 'header nav button', 'My Profile');
          if (!ok) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'My Profile');
          }
          await waitForMs(200);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
      {
        id: 'teacher-papers',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {
          const ok = await clickByText(cdp, 'header nav button', 'My Papers');
          if (!ok) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'My Papers');
          }
          await waitForMs(200);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
      {
        id: 'teacher-wizard-step1',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {
          const ok = await clickByText(cdp, 'header nav button', '+ Create Paper');
          if (!ok) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', '+ Create Paper');
          }
          await waitForMs(250);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '768px-tablet-port'],
      },
      {
        id: 'teacher-wizard-step4-preview',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {
          const ok = await clickByText(cdp, 'header nav button', 'Drafts');
          if (!ok) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'Drafts');
          }
          await waitForMs(200);
          await clickByText(cdp, 'button', 'Resume Draft');
          await waitForMs(250);
          await clickByText(cdp, 'button', 'Permitted Preview');
          await waitForMs(200);
        },
        screenshotViewports: ['375px-std-mobile'],
      },
      {
        id: 'teacher-wizard-step5',
        role: 'token-teacher',
        route: '/teacher',
        setup: async () => {
          const ok = await clickByText(cdp, 'header nav button', 'Drafts');
          if (!ok) {
            await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
            await waitForMs(150);
            await clickByText(cdp, 'button', 'Drafts');
          }
          await waitForMs(200);
          await clickByText(cdp, 'button', 'Resume Draft');
          await waitForMs(250);
          await clickByText(cdp, 'button', 'Proceed to Final Submission');
          await waitForMs(200);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
      {
        id: 'coordinator-overview',
        role: 'token-coord',
        route: '/exam-coordinator',
        setup: async () => {},
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile', '768px-tablet-port', '1280px-sm-laptop'],
      },
      {
        id: 'coordinator-drawer-open',
        role: 'token-coord',
        route: '/exam-coordinator',
        setup: async () => {
          await cdp.eval(`document.querySelector('button[aria-label="Toggle navigation drawer"]')?.click()`);
          await waitForMs(220);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
      {
        id: 'algorithm-flow-modal',
        role: 'token-coord',
        route: '/exam-coordinator',
        setup: async () => {
          const ok = await clickByText(cdp, 'header button', 'Algorithm Flow');
          if (!ok) {
            await clickByText(cdp, 'header button', 'Flow');
          }
          await waitForMs(200);
        },
        screenshotViewports: ['320px-xs-mobile', '375px-std-mobile'],
      },
    ];

  try {
    const BATCH_SIZE = 2;
    for (let bStart = 0; bStart < viewports.length; bStart += BATCH_SIZE) {
      const batch = viewports.slice(bStart, bStart + BATCH_SIZE);
      let batchDone = false;
      for (let attempt = 1; attempt <= 2 && !batchDone; attempt++) {
        const batchResults = [];
        const debugPort = await getFreePort();
        const userDataDir = path.join(os.tmpdir(), `examguard-audit-profile-${Date.now()}-${bStart}-${attempt}`);
        fs.mkdirSync(userDataDir, { recursive: true });
        console.log(`[AUDIT] Starting browser batch (${bStart + 1}-${bStart + batch.length}/${viewports.length}, attempt ${attempt}) on ${BASE_URL} (CDP port ${debugPort})`);

        const chromeProc = spawn(
          browserPath,
          [
            '--headless',
            `--remote-debugging-port=${debugPort}`,
            `--user-data-dir=${userDataDir}`,
            '--no-first-run',
            '--no-default-browser-check',
            '--disable-gpu',
            '--no-sandbox',
            '--ignore-certificate-errors',
            '--disable-extensions',
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-default-apps',
            '--disable-sync',
            'about:blank',
          ],
          { stdio: ['ignore', 'ignore', 'pipe'] }
        );

        let browserStderr = '';
        chromeProc.stderr.on('data', (chunk) => {
          browserStderr += chunk.toString();
        });

        cdp = null;
        try {
          let wsUrl = null;
          for (let i = 0; i < 40; i++) {
            try {
              const res = await fetch(`http://127.0.0.1:${debugPort}/json`);
              const pages = await res.json();
              const page = pages.find((p) => p.type === 'page');
              if (page?.webSocketDebuggerUrl) {
                wsUrl = page.webSocketDebuggerUrl;
                break;
              }
            } catch (_) {}
            await waitForMs(250);
          }
          if (!wsUrl) throw new Error(`Could not connect to Browser DevTools Protocol. stderr=${browserStderr}`);

          cdp = new CDPClient(wsUrl);
          await cdp.connect();
          await waitForMs(400);
          await cdp.eval('1');

          await cdp.send('Page.navigate', { url: `${BASE_URL}/login` }, 25000);
          await waitForMs(350);

          for (let bIdx = 0; bIdx < batch.length; bIdx++) {
            const vp = batch[bIdx];
            const vIdx = bStart + bIdx;
            console.log(`[AUDIT] (${vIdx + 1}/${viewports.length}) Testing viewport ${vp.name} (${vp.width}x${vp.height})...`);
            await cdp.send('Emulation.setDeviceMetricsOverride', {
              width: vp.width,
              height: vp.height,
              deviceScaleFactor: vp.isMobile ? 2 : 1,
              mobile: vp.isMobile,
            });

            if (vp.name === '390px-mod-mobile') {
              try {
                await cdp.send('Emulation.setEmulatedMedia', {
                  features: [{ name: 'display-mode', value: 'standalone' }],
                }, 5000);
              } catch (err) {
                console.log('  [WARN] setEmulatedMedia skipped:', err.message);
              }
            } else if (vIdx > 0 && viewports[vIdx - 1].name === '390px-mod-mobile') {
              try {
                await cdp.send('Emulation.setEmulatedMedia', {
                  features: [{ name: 'display-mode', value: 'browser' }],
                }, 5000);
              } catch (_) {}
            }

            for (const sc of scenarios) {
              console.log(`  [${vp.name}] -> ${sc.id}`);
              if (sc.role) {
                await cdp.eval(`localStorage.setItem('token', ${JSON.stringify(sc.role)});`);
              } else {
                await cdp.eval(`localStorage.removeItem('token');`);
              }
              await cdp.send('Page.navigate', { url: `${BASE_URL}${sc.route}` }, 25000);
              await waitForMs(280);
              await sc.setup();
              await waitForMs(150);

              const metrics = await detectOverflow(cdp, `${vp.name} :: ${sc.id}`);
              batchResults.push(metrics);

              if (sc.screenshotViewports.includes(vp.name)) {
                const fname = `${PHASE}_${sc.id}_${vp.name}.png`;
                await cdp.screenshot(path.join(SCREENSHOT_DIR, fname));
              }
            }
          }
          allResults.push(...batchResults);
          allConsoleErrors.push(...cdp.consoleErrors);
          batchDone = true;
        } catch (err) {
          if (attempt >= 2) throw err;
          console.log(`  [WARN] Batch (${bStart + 1}-${bStart + batch.length}) transient error: ${err.message}. Retrying batch...`);
        } finally {
          if (cdp) cdp.close();
          try {
            if (process.platform === 'win32' && chromeProc.pid) {
              spawnSync('taskkill', ['/F', '/T', '/PID', String(chromeProc.pid)], { stdio: 'ignore' });
            } else {
              chromeProc.kill();
            }
          } catch (_) {}
        }
      }
    }

    const failures = allResults.filter((r) => r.pageOverflow || r.overflowCount > 0);
    console.log(`\n=== RESPONSIVE AUDIT SUMMARY (PHASE: ${PHASE.toUpperCase()}) ===`);
    console.log(`Total checks: ${allResults.length}`);
    console.log(`Overflow issues detected: ${failures.length}`);
    console.log(`Console errors captured: ${allConsoleErrors.length}`);

    if (failures.length > 0) {
      console.log('\n--- Detected Overflows ---');
      for (const f of failures) {
        console.log(`FAIL [${f.label}] vw=${f.vw} docScrollW=${f.docScrollW} elements=${f.overflowCount}`);
        for (const s of f.samples.slice(0, 3)) {
          console.log(`   -> <${s.tag}> left=${s.left} right=${s.right} (vw=${s.vw}) "${s.text}"`);
        }
      }
    }

    if (allConsoleErrors.length > 0) {
      console.log('\n--- Console Errors ---');
      console.log(allConsoleErrors.slice(0, 10));
    }

    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, `audit_report_${PHASE}.json`),
      JSON.stringify({ phase: PHASE, total: allResults.length, failures, consoleErrors: allConsoleErrors }, null, 2)
    );

    if (PHASE === 'after' && (failures.length > 0 || allConsoleErrors.length > 0)) {
      process.exitCode = 1;
    }
  } finally {
    apiServer.close();
    staticServer.close();
  }
}

main().catch((err) => {
  console.error('Audit failed:', err);
  process.exit(1);
});
