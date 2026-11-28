const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleQuestionPaperUpload, handleAnswerKeyUpload, handleQuestionImageUpload } = require('../middleware/uploadMiddleware');
const {
  submitPaper,
  getMyPapers,
  getAssignedPapers,
  getPaperDetails,
  downloadPaper,
  getRecipients,
  verifyPaperSignature,
  deletePaper,
  uploadQuestionImage,
  getVerificationHistory,
} = require('../controllers/questionPaperController');
const {
  uploadAnswerKey,
  getTeacherAnswerKey,
  downloadTeacherAnswerKey,
  verifyTeacherAnswerKeySignature,
} = require('../controllers/answerKeyController');
const {
  listDrafts,
  saveDraft,
  getDraft,
  deleteDraft,
} = require('../controllers/blueprintController');

const router = express.Router();

// POST /api/question-papers/upload-image - Upload and validate question diagram/figure (TEACHER only)
router.post(
  '/upload-image',
  authenticateToken,
  authorizeRoles('TEACHER'),
  handleQuestionImageUpload,
  uploadQuestionImage
);

// POST /api/question-papers - Create and submit a question paper (TEACHER only)
router.post(
  '/',
  authenticateToken,
  authorizeRoles('TEACHER'),
  handleQuestionPaperUpload,
  submitPaper
);

// GET /api/question-papers/my - List authenticated teacher's question papers (TEACHER only)
router.get(
  '/my',
  authenticateToken,
  authorizeRoles('TEACHER'),
  getMyPapers
);

// GET /api/question-papers/assigned - List question papers assigned to authenticated faculty member (TEACHER or EXAM_COORDINATOR)
router.get(
  '/assigned',
  authenticateToken,
  authorizeRoles('TEACHER', 'EXAM_COORDINATOR'),
  getAssignedPapers
);

// GET /api/question-papers/recipients - List eligible faculty recipients for assignment dropdown
router.get(
  '/recipients',
  authenticateToken,
  authorizeRoles('TEACHER'),
  getRecipients
);

// Draft endpoints alias (Module 23 & Lifecycle - mounts before /:id to prevent routing collisions)
router.get(
  '/drafts',
  authenticateToken,
  authorizeRoles('TEACHER', 'ADMIN'),
  listDrafts
);

router.post(
  '/drafts',
  authenticateToken,
  authorizeRoles('TEACHER', 'ADMIN'),
  saveDraft
);

router.get(
  '/drafts/:id',
  authenticateToken,
  authorizeRoles('TEACHER', 'ADMIN'),
  getDraft
);

router.delete(
  '/drafts/:id',
  authenticateToken,
  authorizeRoles('TEACHER', 'ADMIN'),
  deleteDraft
);

// GET /api/question-papers/:id - View question paper metadata (Ownership verified in service)
router.get(
  '/:id',
  authenticateToken,
  authorizeRoles('TEACHER'),
  getPaperDetails
);

// GET /api/question-papers/:id/download - Secure private download & decrypt (Authorized EXAM_COORDINATOR only; TEACHER strictly blocked)
router.get(
  '/:id/download',
  authenticateToken,
  authorizeRoles('EXAM_COORDINATOR'),
  downloadPaper
);

// GET /api/question-papers/:id/verify-signature - Verify digital signature & integrity (Ownership verified in service)
router.get(
  '/:id/verify-signature',
  authenticateToken,
  authorizeRoles('TEACHER'),
  verifyPaperSignature
);

// GET /api/question-papers/:id/verification-history - Traceable verification history (Module 5)
router.get(
  '/:id/verification-history',
  authenticateToken,
  getVerificationHistory
);

// DELETE /api/question-papers/:id - Secure question paper deletion & archival (TEACHER only, ownership verified in service)
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('TEACHER'),
  deletePaper
);

// Answer Key Routes (TEACHER only, alias under /api/question-papers)
router.post(
  '/:id/answer-key',
  authenticateToken,
  authorizeRoles('TEACHER'),
  handleAnswerKeyUpload,
  uploadAnswerKey
);

router.get(
  '/:id/answer-key',
  authenticateToken,
  authorizeRoles('TEACHER'),
  getTeacherAnswerKey
);

router.get(
  '/:id/answer-key/download',
  authenticateToken,
  authorizeRoles('TEACHER'),
  downloadTeacherAnswerKey
);

router.get(
  '/:id/answer-key/verify-signature',
  authenticateToken,
  authorizeRoles('TEACHER'),
  verifyTeacherAnswerKeySignature
);

module.exports = router;
