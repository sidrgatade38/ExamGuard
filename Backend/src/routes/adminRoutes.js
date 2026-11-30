/**
 * ExamGuard - Admin Management Routes (Module 14)
 *
 * All routes mounted at /api/admin
 * Protected strictly by authenticateToken and authorizeRoles('ADMIN').
 */

const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const adminController = require('../controllers/adminController');
const institutionController = require('../controllers/institutionController');
const { handleLogoUpload } = require('../middleware/logoUploadMiddleware');

const router = express.Router();

// Enforce authentication and ADMIN role on all admin routes
router.use(authenticateToken);
router.use(authorizeRoles('ADMIN'));

// User listing, search, and pagination
router.get('/users', adminController.getUsers);

// Retrieve single user safe profile
router.get('/users/:id', adminController.getUser);

// Administrative user creation
router.post('/users', adminController.postUser);

// Update user details
router.put('/users/:id', adminController.updateUser);

// Account deletion & safe access revocation
router.delete('/users/:id', adminController.deleteUser);

// Account activation / deactivation
router.patch('/users/:id/status', adminController.updateStatus);

// Role change / assignment
router.patch('/users/:id/role', adminController.updateRole);

// Administrator-assisted password reset
router.post('/users/:id/reset-password', adminController.resetPassword);

// System roles listing
router.get('/roles', adminController.getRoles);

// Question Paper review & approval workflow
router.get('/question-papers', adminController.getQuestionPapers);
router.post('/question-papers/:id/approval', adminController.approveQuestionPaper);

// ============================================================================
// Institutional Branding & College Configuration Routes (Module 28 & 30)
// ============================================================================
router.get('/institution/settings', institutionController.getAdminSettings);
router.put('/institution/settings', institutionController.updateAdminSettings);

// Legacy Question Paper Logo endpoints (backwards compatibility)
router.post('/institution/logo', handleLogoUpload, institutionController.uploadLogo);
router.delete('/institution/logo', institutionController.removeLogo);

// Dedicated Question Paper College Logo endpoints
router.post('/institution/question-paper-logo', handleLogoUpload, institutionController.uploadQuestionPaperLogo);
router.delete('/institution/question-paper-logo', institutionController.removeQuestionPaperLogo);

// Dedicated Application Logo endpoints (independent software identity)
router.post('/institution/application-logo', handleLogoUpload, institutionController.uploadApplicationLogo);
router.delete('/institution/application-logo', institutionController.removeApplicationLogo);

// Sample Question Paper PDF Generator (for administrator visual verification)
router.get('/institution/sample-pdf', institutionController.generateSamplePdf);

router.post('/institution/reset-branding', institutionController.restoreDefaultBranding);

module.exports = router;
