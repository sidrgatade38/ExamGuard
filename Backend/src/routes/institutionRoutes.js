/**
 * ExamGuard - Public Institution Branding Routes (Module 28 & 29)
 *
 * Public unauthenticated access for login/register screens, public headers,
 * browser tab dynamic favicon/title synchronization, and dynamic PWA manifest.
 */

const express = require('express');
const institutionController = require('../controllers/institutionController');

const router = express.Router();

// GET /api/institution/branding
router.get('/branding', institutionController.getPublicBranding);

// GET /api/institution/manifest.webmanifest (and alias .json)
router.get('/manifest.webmanifest', institutionController.getDynamicManifest);
router.get('/manifest.json', institutionController.getDynamicManifest);

module.exports = router;
