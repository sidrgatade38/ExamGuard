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
   * Uploads college logo image file (Admin only).
   * @param {File} file - Image file (PNG, JPG, WEBP, <= 5MB)
   */
  async uploadLogo(file) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post('/admin/institution/logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Removes college logo and restores default ExamGuard emblem (Admin only).
   */
  async removeLogo() {
    const response = await api.delete('/admin/institution/logo');
    return response.data;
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
