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

module.exports = {
  getPublicBranding,
  getAdminSettings,
  updateAdminSettings,
  uploadLogo,
  removeLogo,
  restoreDefaultBranding,
};
