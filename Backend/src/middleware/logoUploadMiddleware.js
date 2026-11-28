/**
 * ExamGuard - Logo Upload Middleware (Module 28)
 *
 * Dedicated multer memory storage middleware for uploading institutional logos.
 * Enforces:
 * - 5 MB maximum file size.
 * - Allowed image MIME types and extensions: PNG, JPG/JPEG, WEBP.
 * - In-memory processing (never touches unencrypted temporary local disk).
 */

const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

function imageFileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = ['.png', '.jpg', '.jpeg', '.webp'];
  const allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

  const isMimeValid = allowedMimes.includes(file.mimetype);
  const isExtValid = allowedExts.includes(ext);

  if (!isMimeValid || !isExtValid) {
    const error = new Error('Invalid file type. Only PNG, JPG/JPEG, and WEBP image files are allowed.');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error, false);
  }

  cb(null, true);
}

const logoUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
  fileFilter: imageFileFilter,
});

/**
 * Express middleware for single logo upload (accepts either 'logo' or 'file' field).
 */
function handleLogoUpload(req, res, next) {
  // Support both 'logo' and 'file' field names for versatility
  const uploadSingle = logoUpload.single('logo');

  uploadSingle(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Logo file size exceeds the allowed limit of 5 MB.',
        });
      }
      if (err.code === 'INVALID_FILE_TYPE') {
        return res.status(400).json({
          success: false,
          message: err.message,
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Logo upload processing failed.',
      });
    }

    if (!req.file) {
      // Fallback try with 'file' field if 'logo' field wasn't provided
      const uploadFallback = logoUpload.single('file');
      return uploadFallback(req, res, (fallbackErr) => {
        if (fallbackErr) {
          return res.status(400).json({
            success: false,
            message: fallbackErr.message || 'Logo upload processing failed.',
          });
        }
        if (!req.file) {
          return res.status(400).json({
            success: false,
            message: 'Logo image file is required.',
          });
        }
        next();
      });
    }

    next();
  });
}

module.exports = {
  handleLogoUpload,
};
