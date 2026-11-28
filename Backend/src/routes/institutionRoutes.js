/**
 * ExamGuard - Public Institution Branding Routes (Module 28)
 *
 * Public unauthenticated access for login/register screens, public headers,
 * and browser tab dynamic favicon/title synchronization.
 */

const express = require('express');
const institutionController = require('../controllers/institutionController');

const router = express.Router();

// GET /api/institution/branding
router.get('/branding', institutionController.getPublicBranding);

module.exports = router;
