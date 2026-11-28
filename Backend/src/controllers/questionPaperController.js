const questionPaperService = require('../services/questionPaperService');

/**
 * Handles question paper submission (POST /api/question-papers)
 */
async function submitPaper(req, res, next) {
  try {
    const teacherId = req.user?.userId;
    if (!teacherId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Reject any attempt by client to specify or spoof a different teacherId
    if (
      (req.body.teacher_id && req.body.teacher_id !== teacherId) ||
      (req.body.teacherId && req.body.teacherId !== teacherId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Client-supplied teacherId cannot override authenticated teacher identity.',
      });
    }

    // Reject any attempt by client to specify or manipulate storage path (Module 8)
    if (req.body.storage_path || req.body.storagePath) {
      return res.status(400).json({
        success: false,
        message: 'Client cannot specify storage path. Storage paths are strictly server-controlled.',
      });
    }

    // Client-supplied delivery date cannot override server value (Module 12)
    delete req.body.scheduled_delivery_date;
    delete req.body.scheduledDeliveryDate;

    const {
      title,
      subject,
      semester,
      academicYear,
      examType,
      examDate,
      assignedToUserId,
    } = req.body;

    const result = await questionPaperService.submitQuestionPaper({
      teacherId,
      title,
      subject,
      semester,
      academicYear,
      examType,
      examDate,
      assignedToUserId,
      file: req.file,
      sanitizedFileName: req.sanitizedFileName,
    });

    return res.status(201).json({
      success: true,
      message: 'Question paper submitted successfully',
      data: result,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles fetching question papers authored by the authenticated teacher (GET /api/question-papers/my)
 */
async function getMyPapers(req, res, next) {
  try {
    const teacherId = req.user?.userId;
    if (!teacherId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const papers = await questionPaperService.getMyQuestionPapers(teacherId);
    const safePapers = (papers || []).map((p) => {
      const copy = { ...p };
      delete copy.storage_path;
      return copy;
    });

    return res.status(200).json({
      success: true,
      data: safePapers,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles fetching specific question paper metadata with ownership validation (GET /api/question-papers/:id)
 */
async function getPaperDetails(req, res, next) {
  try {
    const requesterId = req.user?.userId;
    const requesterRole = req.userRole || req.user?.role;

    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const paper = await questionPaperService.getQuestionPaperById(
      req.params.id,
      requesterId,
      requesterRole
    );

    const safePaper = { ...paper };
    if (requesterRole === 'TEACHER') {
      delete safePaper.storage_path;
    }

    return res.status(200).json({
      success: true,
      data: safePaper,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles downloading and decrypting question paper (GET /api/question-papers/:id/download)
 * Streams authenticated decrypted PDF directly to client with attachment headers.
 */
async function downloadPaper(req, res, next) {
  try {
    const requesterId = req.user?.userId;
    const requesterRole = req.userRole || req.user?.role;

    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const { decryptedBuffer, fileName, mimeType } = await questionPaperService.downloadAndDecryptQuestionPaper(
      req.params.id,
      requesterId,
      requesterRole
    );

    res.setHeader('Content-Type', mimeType || 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', decryptedBuffer.length);

    return res.status(200).send(decryptedBuffer);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles retrieving eligible faculty recipients (GET /api/question-papers/recipients)
 */
async function getRecipients(req, res, next) {
  try {
    const requesterId = req.user?.userId;
    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const recipients = await questionPaperService.getEligibleRecipients(requesterId);

    return res.status(200).json({
      success: true,
      data: recipients,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles verifying question paper digital signature and integrity (GET /api/question-papers/:id/verify-signature)
 * Module 7: Evaluates RSA-PSS signature and SHA-256 hash over stored ciphertext without exposing secrets.
 */
async function verifyPaperSignature(req, res, next) {
  try {
    const requesterId = req.user?.userId;
    const requesterRole = req.userRole || req.user?.role;

    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const result = await questionPaperService.verifyQuestionPaperIntegrity(
      req.params.id,
      requesterId,
      requesterRole
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles fetching question papers assigned to the authenticated faculty member (GET /api/question-papers/assigned)
 */
async function getAssignedPapers(req, res, next) {
  try {
    const facultyId = req.user?.userId;
    if (!facultyId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const papers = await questionPaperService.getAssignedQuestionPapers(facultyId);

    return res.status(200).json({
      success: true,
      data: papers,
      questionPapers: papers,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles secure question paper deletion (DELETE /api/question-papers/:id)
 */
async function deletePaper(req, res, next) {
  try {
    const requesterId = req.user?.userId;
    const requesterRole = req.userRole || req.user?.role;
    const paperId = req.params.id;

    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Reject any client-supplied teacherId, storagePath, etc. in body
    if (req.body?.teacher_id || req.body?.teacherId || req.body?.storage_path || req.body?.storagePath) {
      return res.status(400).json({
        success: false,
        message: 'Client cannot supply teacherId or storagePath for deletion. Identity and storage references are strictly server-controlled.',
      });
    }

    const result = await questionPaperService.deleteQuestionPaper(
      paperId,
      requesterId,
      requesterRole,
      req.body?.reason
    );

    return res.status(200).json({
      success: true,
      message: result.message || 'Question paper deleted successfully.',
      data: result,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

const crypto = require('crypto');
const config = require('../config');
const { supabase } = require('../config/supabase');

/**
 * Handles uploading and validating an embedded question diagram/image (POST /api/question-papers/upload-image)
 * Module 4: Strictly validates image type, magic bytes, and size, providing dataUrl and metadata.
 */
async function uploadQuestionImage(req, res, next) {
  try {
    const teacherId = req.user?.userId;
    if (!teacherId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (!req.validatedImage) {
      return res.status(400).json({
        success: false,
        message: 'No validated image file found in request.',
      });
    }

    const { buffer, mimeType, originalName, size, dataUrl } = req.validatedImage;
    const imageId = crypto.randomUUID();

    let storagePath = null;
    try {
      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
      storagePath = `question-images/${teacherId}/${imageId}.${ext}`;
      const bucketName = config.storageBucket || 'examguard-storage';
      await supabase.storage
        .from(bucketName)
        .upload(storagePath, buffer, { contentType: mimeType, upsert: true });
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: 'Question diagram/image uploaded and validated successfully.',
      data: {
        imageId,
        originalName,
        mimeType,
        size,
        dataUrl,
        storagePath,
      },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

/**
 * Handles fetching traceable verification history (GET /api/question-papers/:id/verification-history)
 * Module 5: Returns immutable verification decisions, verifier identities, and comments.
 */
async function getVerificationHistory(req, res, next) {
  try {
    const history = await questionPaperService.getPaperVerificationHistory(req.params.id);
    return res.status(200).json({
      success: true,
      data: history,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

module.exports = {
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
};

