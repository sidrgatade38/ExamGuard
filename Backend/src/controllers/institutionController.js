/**
 * ExamGuard - Institutional Branding & College Configuration Controller (Module 28)
 */

const institutionService = require('../services/institutionService');

/**
 * GET /api/institution/branding
 * Public endpoint: Retrieves non-sensitive active institutional branding for
 * login page, registration page, browser favicon, and public views.
 */
async function getPublicBranding(req, res, next) {
  try {
    const branding = await institutionService.getPublicBranding();
    return res.status(200).json({
      success: true,
      branding,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/institution/settings
 * Admin only: Retrieves full institutional configuration settings.
 */
async function getAdminSettings(req, res, next) {
  try {
    const settings = await institutionService.getActiveSettings();
    return res.status(200).json({
      success: true,
      settings,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/admin/institution/settings
 * Admin only: Updates institutional configuration settings.
 */
async function updateAdminSettings(req, res, next) {
  try {
    const adminUserId = req.user?.id;
    const reqMeta = {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    };

    const updated = await institutionService.updateSettings(adminUserId, req.body, reqMeta);

    return res.status(200).json({
      success: true,
      message: 'Institutional configuration updated successfully.',
      settings: updated,
    });
  } catch (err) {
    console.error('[InstitutionController] updateAdminSettings error:', err.message);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update institutional settings.',
    });
  }
}

/**
 * POST /api/admin/institution/logo
 * Admin only: Uploads a college logo image file (PNG, JPG/JPEG, WEBP, max 5 MB).
 */
async function uploadLogo(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded. Please provide a valid PNG, JPG/JPEG, or WEBP logo.',
      });
    }

    const adminUserId = req.user?.id;
    const reqMeta = {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    };

    const result = await institutionService.uploadLogo(
      adminUserId,
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      reqMeta
    );

    return res.status(200).json(result);
  } catch (err) {
    console.error('[InstitutionController] uploadLogo error:', err.message);
    const statusCode = err.statusCode || 
      (err.message && (err.message.includes('file size') || err.message.includes('format') || err.message.includes('Invalid')) ? 400 : 500);

    return res.status(statusCode).json({
      success: false,
      message: err.message || 'Failed to upload college logo.',
    });
  }
}

/**
 * DELETE /api/admin/institution/logo
 * Admin only: Removes the college logo and restores default ExamGuard branding emblem.
 */
async function removeLogo(req, res, next) {
  try {
    const adminUserId = req.user?.id;
    const reqMeta = {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    };

    const result = await institutionService.removeLogo(adminUserId, reqMeta);
    return res.status(200).json(result);
  } catch (err) {
    console.error('[InstitutionController] removeLogo error:', err.message);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to remove college logo.',
    });
  }
}

/**
 * POST /api/admin/institution/reset-branding
 * Admin only: Restores default ExamGuard institutional branding settings.
 */
async function restoreDefaultBranding(req, res, next) {
  try {
    const adminUserId = req.user?.id;
    const reqMeta = {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    };

    const result = await institutionService.restoreDefaultBranding(adminUserId, reqMeta);
    return res.status(200).json(result);
  } catch (err) {
    console.error('[InstitutionController] restoreDefaultBranding error:', err.message);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to restore default branding.',
    });
  }
}

/**
 * GET /api/institution/manifest.webmanifest
 * Public endpoint: Serves a dynamically branded Web App Manifest reflecting configured
 * institutional details and logo, with versioned cache control.
 */
async function getDynamicManifest(req, res, next) {
  try {
    const settings = await institutionService.getActiveSettings();
    const collegeName = settings.college_name?.trim() || 'ExamGuard';
    const shortName = settings.college_short_name?.trim() || 'ExamGuard';
    const logoUrl = settings.logo_url || null;

    const manifest = {
      id: 'examguard-secure-pwa',
      name: `${collegeName} – Secure Question Paper Management System`,
      short_name: shortName,
      description: `Secure Examination Question Paper Management System for the Department of Computer Engineering • ${collegeName}`,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      dir: 'ltr',
      lang: 'en-IN',
      theme_color: '#0f172a',
      background_color: '#0f172a',
      categories: ['education', 'productivity', 'utilities'],
      icons: logoUrl
        ? [
            {
              src: logoUrl,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: logoUrl,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
          ]
        : [
            { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: '/icons/icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
      shortcuts: [
        {
          name: 'Open ExamGuard',
          short_name: 'ExamGuard',
          description: 'Launch the ExamGuard workspace',
          url: '/',
          icons: [{ src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' }],
        },
        {
          name: 'My Dashboard',
          short_name: 'Dashboard',
          description: 'Access examination management workspace',
          url: '/teacher',
          icons: [{ src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' }],
        },
      ],
    };

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    return res.status(200).json(manifest);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicBranding,
  getAdminSettings,
  updateAdminSettings,
  uploadLogo,
  removeLogo,
  restoreDefaultBranding,
  getDynamicManifest,
};
