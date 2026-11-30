/**
 * ExamGuard - Institutional Branding & College Configuration Frontend Service (Module 28)
 */

import api from './api';

const institutionService = {
  /**
   * Retrieves non-sensitive public branding data (unauthenticated).
   */
  async getPublicBranding() {
    const response = await api.get('/institution/branding');
    return response.data.branding;
  },

  /**
   * Retrieves full institutional configuration settings (Admin only).
   */
  async getAdminSettings() {
    const response = await api.get('/admin/institution/settings');
    return response.data.settings;
  },

  /**
   * Updates institutional configuration settings (Admin only).
   */
  async updateAdminSettings(settings) {
    const response = await api.put('/admin/institution/settings', settings);
    return response.data;
  },

  /**
   * Uploads college logo image file for examination papers (Admin only).
   * @param {File} file - Image file (PNG, JPG, WEBP, <= 5MB)
   */
  async uploadQuestionPaperLogo(file) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post('/admin/institution/question-paper-logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Removes college logo from question papers (Admin only).
   */
  async removeQuestionPaperLogo() {
    const response = await api.delete('/admin/institution/question-paper-logo');
    return response.data;
  },

  /**
   * Uploads independent application software identity logo (Admin only).
   * Used for application navigation header, login screen, browser favicon, and PWA icons.
   * @param {File} file - Image file (PNG, JPG, WEBP, <= 5MB)
   */
  async uploadApplicationLogo(file) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post('/admin/institution/application-logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Removes application logo and restores default ExamGuard shield emblem (Admin only).
   */
  async removeApplicationLogo() {
    const response = await api.delete('/admin/institution/application-logo');
    return response.data;
  },

  /**
   * Downloads a real sample examination question paper PDF rendered server-side
   * using the active institutional branding configuration (Admin only).
   */
  async downloadSamplePdf() {
    const response = await api.get('/admin/institution/sample-pdf', {
      responseType: 'blob',
    });

    const blob = new Blob([response.data], { type: 'application/pdf' });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'Sample_Question_Paper_Preview.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  /**
   * Legacy upload logo (delegates to question paper logo).
   */
  async uploadLogo(file) {
    return this.uploadQuestionPaperLogo(file);
  },

  /**
   * Legacy remove logo (delegates to question paper logo).
   */
  async removeLogo() {
    return this.removeQuestionPaperLogo();
  },

  /**
   * Restores default ExamGuard institutional branding settings (Admin only).
   */
  async restoreDefaultBranding() {
    const response = await api.post('/admin/institution/reset-branding');
    return response.data;
  },
};

export default institutionService;
