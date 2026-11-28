import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Building2,
  Upload,
  Trash2,
  RotateCcw,
  Save,
  Eye,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  FileText,
  Mail,
  Compass,
  Info,
  Lock,
  ExternalLink,
  ShieldCheck,
  Check,
  Sparkles,
  HelpCircle,
  Laptop,
} from 'lucide-react';
import institutionService from '../services/institutionService';
import { useInstitutionBranding } from '../context/InstitutionBrandingContext';
import QuestionPaperHeaderPreview from './QuestionPaperHeaderPreview';
import InstitutionLogo from './InstitutionLogo';

// Safe client-side image optimizer to prevent multi-megabyte transfers over HTTP/2
async function optimizeLogoFile(file) {
  if (!file || file.size <= 250 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const MAX_DIM = 900;
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIM || height > MAX_DIM || file.size > 350 * 1024) {
          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(file);

          ctx.drawImage(img, 0, 0, width, height);

          const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/png';
          canvas.toBlob(
            (blob) => {
              if (blob && blob.size < file.size) {
                const optimizedFile = new File([blob], file.name, {
                  type: outputMime,
                  lastModified: Date.now(),
                });
                resolve(optimizedFile);
              } else {
                resolve(file);
              }
            },
            outputMime,
            0.92
          );
        } else {
          resolve(file);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };

      img.src = objectUrl;
    } catch (_) {
      resolve(file);
    }
  });
}

export default function InstitutionSettings() {
  const { branding: globalBranding, refreshBranding, applyUpdatedBranding } = useInstitutionBranding();

  // Loading & Form States
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Active sub-view or tab: 'settings' or 'previews'
  const [activeSubTab, setActiveSubTab] = useState('settings');
  const [previewDevice, setPreviewDevice] = useState('paper'); // 'paper' | 'appHeader' | 'login' | 'email' | 'browser'

  // Server persisted state snapshot
  const [persistedSettings, setPersistedSettings] = useState(null);

  // Editable Form State
  const [formData, setFormData] = useState({
    // Basic College Information
    college_name: '',
    college_short_name: '',
    education_society_name: '',
    institute_code: '',
    affiliated_university: '',
    established_year: '',
    college_email: '',
    college_phone: '',
    college_website: '',

    // College Address
    address_line_1: '',
    address_line_2: '',
    city: '',
    taluka: '',
    district: '',
    state: '',
    pin_code: '',
    country: 'India',

    // Department & Exam Cell (Locked department)
    department_name: 'Department of Computer Engineering',
    department_short_name: 'COMP',
    hod_name: '',
    examination_cell_name: 'Examination Cell',
    examination_cell_email: '',
    examination_cell_phone: '',

    // Preferences
    branding_preferences: {
      primaryColor: '#2563eb',
      accentColor: '#0f172a',
      displayTagline: true,
    },
    paper_header_preferences: {
      showCollegeLogo: true,
      showEducationSociety: true,
      showCollegeName: true,
      showAffiliatedUniversity: true,
      showCollegeAddress: true,
      showInstituteCode: true,
      showDepartmentName: true,
      logoAlignment: 'left',
      headerAlignment: 'center',
      institutionalFooterText: '',
    },
    institutional_footer: '',
  });

  // Local Logo file selection & preview before upload/save
  const [selectedLogoFile, setSelectedLogoFile] = useState(null);
  const [localLogoPreview, setLocalLogoPreview] = useState(null);
  const fileInputRef = useRef(null);

  // Modals & Feedback
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    actionType: null, // 'REMOVE_LOGO' | 'RESTORE_DEFAULT' | 'CANCEL_CHANGES'
  });

  const [notification, setNotification] = useState({
    show: false,
    type: 'success', // 'success' | 'error' | 'warning'
    message: '',
  });
  const notificationTimerRef = useRef(null);

  const showNotification = (type, message) => {
    if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    setNotification({ show: true, type, message });
    notificationTimerRef.current = setTimeout(() => {
      setNotification({ show: false, type: 'success', message: '' });
    }, 4500);
  };

  // Load institutional settings on mount
  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await institutionService.getAdminSettings();
      if (data) {
        setPersistedSettings(data);
        populateFormFromData(data);
      }
    } catch (err) {
      console.error('[InstitutionSettings] Failed to fetch settings:', err.message);
      showNotification('error', 'Failed to load institutional settings from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    return () => {
      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    };
  }, []);

  const populateFormFromData = (data) => {
    setFormData({
      college_name: data.college_name || '',
      college_short_name: data.college_short_name || '',
      education_society_name: data.education_society_name || '',
      institute_code: data.institute_code || '',
      affiliated_university: data.affiliated_university || '',
      established_year: data.established_year ? String(data.established_year) : '',
      college_email: data.college_email || '',
      college_phone: data.college_phone || '',
      college_website: data.college_website || '',

      address_line_1: data.address_line_1 || '',
      address_line_2: data.address_line_2 || '',
      city: data.city || '',
      taluka: data.taluka || '',
      district: data.district || '',
      state: data.state || '',
      pin_code: data.pin_code || '',
      country: data.country || 'India',

      department_name: 'Department of Computer Engineering', // Strictly fixed
      department_short_name: data.department_short_name || 'COMP',
      hod_name: data.hod_name || '',
      examination_cell_name: data.examination_cell_name || 'Examination Cell',
      examination_cell_email: data.examination_cell_email || '',
      examination_cell_phone: data.examination_cell_phone || '',

      branding_preferences: {
        primaryColor: data.branding_preferences?.primaryColor || '#2563eb',
        accentColor: data.branding_preferences?.accentColor || '#0f172a',
        displayTagline: data.branding_preferences?.displayTagline !== false,
      },
      paper_header_preferences: {
        showCollegeLogo: data.paper_header_preferences?.showCollegeLogo !== false,
        showEducationSociety: data.paper_header_preferences?.showEducationSociety !== false,
        showCollegeName: data.paper_header_preferences?.showCollegeName !== false,
        showAffiliatedUniversity: data.paper_header_preferences?.showAffiliatedUniversity !== false,
        showCollegeAddress: data.paper_header_preferences?.showCollegeAddress !== false,
        showInstituteCode: data.paper_header_preferences?.showInstituteCode !== false,
        showDepartmentName: data.paper_header_preferences?.showDepartmentName !== false,
        logoAlignment: data.paper_header_preferences?.logoAlignment || 'left',
        headerAlignment: data.paper_header_preferences?.headerAlignment || 'center',
        institutionalFooterText: data.paper_header_preferences?.institutionalFooterText || '',
      },
      institutional_footer: data.institutional_footer || '',
    });

    setSelectedLogoFile(null);
    setLocalLogoPreview(null);
  };

  // Compute live formatted address from current form fields
  const formattedLiveAddress = useMemo(() => {
    const parts = [];
    if (formData.address_line_1.trim()) parts.push(formData.address_line_1.trim());
    if (formData.address_line_2.trim()) parts.push(formData.address_line_2.trim());
    if (formData.city.trim()) parts.push(formData.city.trim());
    if (formData.taluka.trim()) parts.push(`Tal: ${formData.taluka.trim()}`);
    if (formData.district.trim()) parts.push(`Dist: ${formData.district.trim()}`);

    let statePin = '';
    const stateStr = formData.state.trim();
    const pinStr = formData.pin_code.trim();
    if (stateStr && pinStr) {
      statePin = `${stateStr} - ${pinStr}`;
    } else if (stateStr) {
      statePin = stateStr;
    } else if (pinStr) {
      statePin = pinStr;
    }
    if (statePin) parts.push(statePin);

    const countryStr = formData.country.trim();
    if (countryStr && countryStr.toLowerCase() !== 'india') {
      parts.push(countryStr);
    }
    return parts.join(', ');
  }, [
    formData.address_line_1,
    formData.address_line_2,
    formData.city,
    formData.taluka,
    formData.district,
    formData.state,
    formData.pin_code,
    formData.country,
  ]);

  // Track whether form has unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    if (!persistedSettings) return false;
    if (selectedLogoFile) return true;

    // Check basic fields
    const keysToCheck = [
      'college_name',
      'college_short_name',
      'education_society_name',
      'institute_code',
      'affiliated_university',
      'college_email',
      'college_phone',
      'college_website',
      'address_line_1',
      'address_line_2',
      'city',
      'taluka',
      'district',
      'state',
      'pin_code',
      'country',
      'department_short_name',
      'hod_name',
      'examination_cell_name',
      'examination_cell_email',
      'examination_cell_phone',
      'institutional_footer',
    ];

    for (const key of keysToCheck) {
      const orig = (persistedSettings[key] || '').toString().trim();
      const curr = (formData[key] || '').toString().trim();
      if (orig !== curr) return true;
    }

    const origYear = persistedSettings.established_year ? String(persistedSettings.established_year) : '';
    if (origYear !== formData.established_year.trim()) return true;

    // Header prefs
    const p1 = JSON.stringify(formData.paper_header_preferences);
    const p2 = JSON.stringify(persistedSettings.paper_header_preferences || {});
    if (p1 !== p2) return true;

    return false;
  }, [formData, persistedSettings, selectedLogoFile]);

  // Handle Input Changes
  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleHeaderPrefChange = (prefKey, value) => {
    setFormData((prev) => ({
      ...prev,
      paper_header_preferences: {
        ...prev.paper_header_preferences,
        [prefKey]: value,
      },
    }));
  };

  // Handle Logo File Selection & Validation with safe client-side optimization
  const handleLogoFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. Validate file size (max 5 MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      showNotification('error', `Selected file size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 5 MB limit.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // 2. Validate file type
    const validMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validMimes.includes(file.type)) {
      showNotification('error', 'Unsupported file format. Please upload a PNG, JPG, or WEBP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // 3. Optimize high-resolution photo/image if large
    const processedFile = await optimizeLogoFile(file);
    setSelectedLogoFile(processedFile);

    // Create local preview URL
    const reader = new FileReader();
    reader.onload = (event) => {
      setLocalLogoPreview(event.target.result);
      const optNotice = processedFile.size < file.size
        ? ` (Optimized for web: ${(file.size / 1024).toFixed(0)}KB → ${(processedFile.size / 1024).toFixed(0)}KB)`
        : '';
      showNotification('success', `Logo preview ready: ${file.name}${optNotice}. Save to apply globally.`);
    };
    reader.readAsDataURL(processedFile);
  };

  // Upload the selected logo immediately or as part of save
  const handleUploadLogoOnly = async () => {
    if (!selectedLogoFile) return;
    setUploadingLogo(true);
    try {
      const result = await institutionService.uploadLogo(selectedLogoFile);
      setPersistedSettings(result.settings);
      populateFormFromData(result.settings);
      applyUpdatedBranding(result.settings);
      showNotification('success', 'College logo uploaded and applied globally!');
    } catch (err) {
      showNotification('error', err.response?.data?.message || err.message || 'Failed to upload college logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  // Save full settings & logo if selected
  const handleSaveGlobal = async () => {
    setSubmitting(true);
    try {
      // 1. If a new logo file was selected, upload it first
      let latestSettings = persistedSettings;
      if (selectedLogoFile) {
        const logoRes = await institutionService.uploadLogo(selectedLogoFile);
        latestSettings = logoRes.settings;
      }

      // 2. Prepare payload
      const payload = {
        ...formData,
        established_year: formData.established_year ? parseInt(formData.established_year, 10) : null,
      };

      const result = await institutionService.updateAdminSettings(payload);
      setPersistedSettings(result.settings);
      populateFormFromData(result.settings);
      applyUpdatedBranding(result.settings);
      showNotification('success', 'Institutional configuration saved and applied globally across ExamGuard!');
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save institutional configuration.';
      showNotification('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle destructive confirmations
  const handleConfirmAction = async () => {
    const action = confirmModal.actionType;
    setConfirmModal({ open: false, title: '', message: '', actionType: null });

    if (action === 'REMOVE_LOGO') {
      try {
        setSubmitting(true);
        const result = await institutionService.removeLogo();
        setPersistedSettings(result.settings);
        populateFormFromData(result.settings);
        applyUpdatedBranding(result.settings);
        showNotification('success', 'College logo removed. Default ExamGuard emblem restored.');
      } catch (err) {
        showNotification('error', err.message || 'Failed to remove college logo.');
      } finally {
        setSubmitting(false);
      }
    } else if (action === 'RESTORE_DEFAULT') {
      try {
        setSubmitting(true);
        const result = await institutionService.restoreDefaultBranding();
        setPersistedSettings(result.settings);
        populateFormFromData(result.settings);
        applyUpdatedBranding(result.settings);
        showNotification('success', 'Default ExamGuard institutional branding restored globally.');
      } catch (err) {
        showNotification('error', err.message || 'Failed to restore default branding.');
      } finally {
        setSubmitting(false);
      }
    } else if (action === 'CANCEL_CHANGES') {
      if (persistedSettings) {
        populateFormFromData(persistedSettings);
        showNotification('info', 'Unsaved changes discarded. Restored previous configuration.');
      }
    }
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: '#2563eb' }} />
        <span style={{ marginTop: '12px', fontSize: '14px', color: '#64748b', fontWeight: 600 }}>
          Loading institutional branding & configuration...
        </span>
      </div>
    );
  }

  // Current active logo URL: prefer unsaved local preview, then persisted server logo
  const currentLogoDisplayUrl = localLogoPreview || persistedSettings?.logo_url || null;

  return (
    <div style={styles.container}>
      {/* Toast Notification Banner */}
      {notification.show && (
        <div
          style={{
            ...styles.toast,
            backgroundColor:
              notification.type === 'error'
                ? '#fef2f2'
                : notification.type === 'warning'
                ? '#fffbeb'
                : '#f0fdf4',
            borderColor:
              notification.type === 'error'
                ? '#fecaca'
                : notification.type === 'warning'
                ? '#fde68a'
                : '#bbf7d0',
            color:
              notification.type === 'error'
                ? '#991b1b'
                : notification.type === 'warning'
                ? '#92400e'
                : '#166534',
          }}
        >
          {notification.type === 'error' ? (
            <XCircle size={18} />
          ) : notification.type === 'warning' ? (
            <AlertTriangle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.iconSquircle}>
            <Building2 size={24} color="#2563eb" />
          </div>
          <div>
            <h1 style={styles.title}>Institution Settings</h1>
            <p style={styles.subtitle}>
              Configure official college identity, branding assets, address, and examination paper headers.
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() => {
              if (hasUnsavedChanges) {
                setConfirmModal({
                  open: true,
                  title: 'Discard Unsaved Changes?',
                  message: 'You have unsaved changes in this form. Are you sure you want to discard them and revert to the saved configuration?',
                  actionType: 'CANCEL_CHANGES',
                });
              }
            }}
            disabled={!hasUnsavedChanges || submitting}
            style={{
              ...styles.secondaryBtn,
              opacity: !hasUnsavedChanges || submitting ? 0.5 : 1,
              cursor: !hasUnsavedChanges || submitting ? 'not-allowed' : 'pointer',
            }}
          >
            Cancel Changes
          </button>

          <button
            type="button"
            onClick={handleSaveGlobal}
            disabled={submitting}
            style={styles.primarySaveBtn}
          >
            {submitting ? (
              <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Save size={16} />
            )}
            <span>Save & Apply Globally</span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes Banner */}
      {hasUnsavedChanges && (
        <div style={styles.unsavedWarningBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} color="#d97706" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#92400e' }}>
              You have unsaved branding changes. Click &quot;Save & Apply Globally&quot; to propagate them across the application.
            </span>
          </div>
          <button
            type="button"
            onClick={handleSaveGlobal}
            disabled={submitting}
            style={styles.bannerSaveBtn}
          >
            Save Changes
          </button>
        </div>
      )}

      {/* Sub-Tabs: Configuration vs Live Branding Previews */}
      <div style={styles.tabBar}>
        <button
          type="button"
          onClick={() => setActiveSubTab('settings')}
          style={activeSubTab === 'settings' ? { ...styles.tabBtn, ...styles.tabBtnActive } : styles.tabBtn}
        >
          <Building2 size={16} />
          <span>Configuration Settings</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('previews')}
          style={activeSubTab === 'previews' ? { ...styles.tabBtn, ...styles.tabBtnActive } : styles.tabBtn}
        >
          <Eye size={16} />
          <span>Live Branding Previews</span>
          {hasUnsavedChanges && <span style={styles.previewTag}>Live Unsaved</span>}
        </button>
      </div>

      {/* ============================================================== */}
      {/* VIEW 1: CONFIGURATION SETTINGS                                */}
      {/* ============================================================== */}
      {activeSubTab === 'settings' && (
        <div style={styles.formGrid}>
          {/* SECTION A: Institutional Branding & Logo */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.cardHeaderTitleRow}>
                <Building2 size={18} color="#2563eb" />
                <h2 style={styles.cardTitle}>A. Institutional Branding & College Logo</h2>
              </div>
              {persistedSettings?.updated_at && (
                <span style={styles.timestampBadge}>
                  Last updated: {new Date(persistedSettings.updated_at).toLocaleString()}
                </span>
              )}
            </div>

            <div style={styles.brandingBody}>
              {/* Left: Logo Preview Box */}
              <div style={styles.logoPreviewCard}>
                <div style={styles.logoPreviewContainer}>
                  {currentLogoDisplayUrl ? (
                    <img
                      src={currentLogoDisplayUrl}
                      alt="College Logo Preview"
                      style={styles.logoImagePreview}
                    />
                  ) : (
                    <div style={styles.defaultEmblemBox}>
                      <ShieldCheck size={48} color="#2563eb" />
                      <span style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                        Default ExamGuard Emblem
                      </span>
                    </div>
                  )}
                </div>

                <div style={styles.logoActionBtnGroup}>
                  {currentLogoDisplayUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmModal({
                          open: true,
                          title: 'Remove College Logo?',
                          message: 'Are you sure you want to remove the college logo? The application will immediately revert to the default ExamGuard emblem.',
                          actionType: 'REMOVE_LOGO',
                        })
                      }
                      style={styles.removeLogoBtn}
                      title="Remove college logo"
                    >
                      <Trash2 size={14} />
                      <span>Remove Logo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        open: true,
                        title: 'Restore Default ExamGuard Branding?',
                        message: 'This will reset all college names, addresses, and logo settings to the default ExamGuard institutional branding. Are you sure?',
                        actionType: 'RESTORE_DEFAULT',
                      })
                    }
                    style={styles.restoreDefaultBtn}
                    title="Restore default branding"
                  >
                    <RotateCcw size={14} />
                    <span>Restore Defaults</span>
                  </button>
                </div>
              </div>

              {/* Right: Upload Dropzone & Guidelines */}
              <div style={styles.uploadControlsWrap}>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  onChange={handleLogoFileSelect}
                  style={{ display: 'none' }}
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={styles.dropzone}
                >
                  <Upload size={28} color="#2563eb" style={{ marginBottom: '8px' }} />
                  <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>
                    Click to browse or drop official college logo
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    Supported formats: <strong>PNG, JPG/JPEG, WEBP</strong> (Max 5 MB)
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#0369a1', fontStyle: 'italic' }}>
                    Transparent PNG recommended for best appearance on headers and question papers.
                  </p>
                </div>

                {selectedLogoFile && (
                  <div style={styles.selectedFileNotice}>
                    <CheckCircle2 size={16} color="#10b981" />
                    <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: 600 }}>
                      Selected: {selectedLogoFile.name} ({(selectedLogoFile.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={handleUploadLogoOnly}
                      disabled={uploadingLogo}
                      style={styles.uploadImmediateBtn}
                    >
                      {uploadingLogo ? (
                        <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                      ) : (
                        <Upload size={13} />
                      )}
                      <span>Upload & Apply Now</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION B: Basic College Information */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.cardHeaderTitleRow}>
                <Info size={18} color="#2563eb" />
                <h2 style={styles.cardTitle}>B. Basic College Information</h2>
              </div>
            </div>

            <div style={styles.fieldGrid}>
              <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }}>
                <label style={styles.label}>Official Full College Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Pune Institute of Computer Technology"
                  value={formData.college_name}
                  onChange={(e) => handleInputChange('college_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>College Short Name / Abbreviation</label>
                <input
                  type="text"
                  placeholder="e.g. PICT"
                  value={formData.college_short_name}
                  onChange={(e) => handleInputChange('college_short_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Managing Society / Trust Name</label>
                <input
                  type="text"
                  placeholder="e.g. Society for Computer Technology and Research"
                  value={formData.education_society_name}
                  onChange={(e) => handleInputChange('education_society_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Institute / College Code</label>
                <input
                  type="text"
                  placeholder="e.g. EN-6271"
                  value={formData.institute_code}
                  onChange={(e) => handleInputChange('institute_code', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Affiliated University</label>
                <input
                  type="text"
                  placeholder="e.g. Savitribai Phule Pune University"
                  value={formData.affiliated_university}
                  onChange={(e) => handleInputChange('affiliated_university', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Establishment Year</label>
                <input
                  type="number"
                  placeholder="e.g. 1983"
                  min="1800"
                  max="2100"
                  value={formData.established_year}
                  onChange={(e) => handleInputChange('established_year', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Official College Email</label>
                <input
                  type="email"
                  placeholder="e.g. principal@college.edu"
                  value={formData.college_email}
                  onChange={(e) => handleInputChange('college_email', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Official College Phone Number</label>
                <input
                  type="tel"
                  placeholder="e.g. +91 20 2437 1101"
                  value={formData.college_phone}
                  onChange={(e) => handleInputChange('college_phone', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>College Website URL</label>
                <input
                  type="url"
                  placeholder="e.g. https://www.college.edu"
                  value={formData.college_website}
                  onChange={(e) => handleInputChange('college_website', e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>
          </section>

          {/* SECTION C: College Address */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.cardHeaderTitleRow}>
                <Compass size={18} color="#2563eb" />
                <h2 style={styles.cardTitle}>C. College Address</h2>
              </div>
            </div>

            <div style={styles.fieldGrid}>
              <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }}>
                <label style={styles.label}>Address Line 1</label>
                <input
                  type="text"
                  placeholder="e.g. Survey No. 27, Near Trimurti Chowk"
                  value={formData.address_line_1}
                  onChange={(e) => handleInputChange('address_line_1', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }}>
                <label style={styles.label}>Address Line 2 (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Dhankawadi"
                  value={formData.address_line_2}
                  onChange={(e) => handleInputChange('address_line_2', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Village / City</label>
                <input
                  type="text"
                  placeholder="e.g. Pune"
                  value={formData.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Taluka</label>
                <input
                  type="text"
                  placeholder="e.g. Haveli"
                  value={formData.taluka}
                  onChange={(e) => handleInputChange('taluka', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>District</label>
                <input
                  type="text"
                  placeholder="e.g. Pune"
                  value={formData.district}
                  onChange={(e) => handleInputChange('district', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>State</label>
                <input
                  type="text"
                  placeholder="e.g. Maharashtra"
                  value={formData.state}
                  onChange={(e) => handleInputChange('state', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>PIN Code</label>
                <input
                  type="text"
                  placeholder="e.g. 411043"
                  value={formData.pin_code}
                  onChange={(e) => handleInputChange('pin_code', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Country</label>
                <input
                  type="text"
                  placeholder="India"
                  value={formData.country}
                  onChange={(e) => handleInputChange('country', e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            {/* Live Formatted Address Output Preview */}
            <div style={styles.formattedAddressBox}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Constructed Institutional Address:
              </span>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: formattedLiveAddress ? '#0f172a' : '#94a3b8', fontStyle: formattedLiveAddress ? 'normal' : 'italic' }}>
                {formattedLiveAddress || 'No address fields filled yet.'}
              </p>
            </div>
          </section>

          {/* SECTION D: Academic Department & Examination Cell */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.cardHeaderTitleRow}>
                <Lock size={18} color="#2563eb" />
                <h2 style={styles.cardTitle}>D. Academic Department & Examination Cell</h2>
              </div>
            </div>

            <div style={styles.fieldGrid}>
              {/* Department Name: STRICTLY FIXED */}
              <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={styles.label}>Academic Department Scope (Locked)</label>
                  <span style={styles.lockedPill}>
                    <Lock size={11} style={{ marginRight: '4px' }} />
                    Strictly Fixed to Department of Computer Engineering
                  </span>
                </div>
                <input
                  type="text"
                  value="Department of Computer Engineering"
                  disabled
                  readOnly
                  style={{ ...styles.input, backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: 600 }}
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                  ExamGuard is exclusively designed for the Department of Computer Engineering. Scope cannot be modified.
                </span>
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Department Short Name</label>
                <input
                  type="text"
                  placeholder="COMP"
                  value={formData.department_short_name}
                  onChange={(e) => handleInputChange('department_short_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Head of Department (HOD) Name</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. A. B. Patil"
                  value={formData.hod_name}
                  onChange={(e) => handleInputChange('hod_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Examination Cell Name</label>
                <input
                  type="text"
                  placeholder="e.g. Examination Cell"
                  value={formData.examination_cell_name}
                  onChange={(e) => handleInputChange('examination_cell_name', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Examination Cell Official Email</label>
                <input
                  type="email"
                  placeholder="e.g. examcell@college.edu"
                  value={formData.examination_cell_email}
                  onChange={(e) => handleInputChange('examination_cell_email', e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Examination Cell Contact Number</label>
                <input
                  type="tel"
                  placeholder="e.g. +91 20 2437 1102"
                  value={formData.examination_cell_phone}
                  onChange={(e) => handleInputChange('examination_cell_phone', e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>
          </section>

          {/* SECTION E: Question Paper Header Configuration */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.cardHeaderTitleRow}>
                <FileText size={18} color="#2563eb" />
                <h2 style={styles.cardTitle}>E. Question Paper Header & Formatting Configuration</h2>
              </div>
            </div>

            <div style={styles.togglesContainer}>
              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show College Logo on Question Papers</div>
                  <div style={styles.toggleSubtext}>Displays the official college logo at the top of question paper headers.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showCollegeLogo}
                  onChange={(e) => handleHeaderPrefChange('showCollegeLogo', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show Educational Society / Trust Name</div>
                  <div style={styles.toggleSubtext}>Displays managing trust above college name if configured.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showEducationSociety}
                  onChange={(e) => handleHeaderPrefChange('showEducationSociety', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show Full College Name</div>
                  <div style={styles.toggleSubtext}>Prominently displays the official college name.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showCollegeName}
                  onChange={(e) => handleHeaderPrefChange('showCollegeName', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show College Address</div>
                  <div style={styles.toggleSubtext}>Includes the formatted institutional address below college name.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showCollegeAddress}
                  onChange={(e) => handleHeaderPrefChange('showCollegeAddress', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show Affiliated University</div>
                  <div style={styles.toggleSubtext}>Displays affiliated university on question paper header.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showAffiliatedUniversity}
                  onChange={(e) => handleHeaderPrefChange('showAffiliatedUniversity', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show Institute / College Code</div>
                  <div style={styles.toggleSubtext}>Includes the college code in brackets.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showInstituteCode}
                  onChange={(e) => handleHeaderPrefChange('showInstituteCode', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>

              <div style={styles.toggleRow}>
                <div>
                  <div style={styles.toggleLabel}>Show Department Name</div>
                  <div style={styles.toggleSubtext}>Displays &quot;DEPARTMENT OF COMPUTER ENGINEERING&quot; in header.</div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.paper_header_preferences.showDepartmentName}
                  onChange={(e) => handleHeaderPrefChange('showDepartmentName', e.target.checked)}
                  style={styles.checkbox}
                />
              </div>
            </div>

            {/* Alignment Options */}
            <div style={{ ...styles.fieldGrid, marginTop: '20px' }}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Logo Alignment</label>
                <select
                  value={formData.paper_header_preferences.logoAlignment}
                  onChange={(e) => handleHeaderPrefChange('logoAlignment', e.target.value)}
                  style={styles.select}
                >
                  <option value="left">Left Aligned</option>
                  <option value="center">Centered</option>
                </select>
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Institutional Header Text Alignment</label>
                <select
                  value={formData.paper_header_preferences.headerAlignment}
                  onChange={(e) => handleHeaderPrefChange('headerAlignment', e.target.value)}
                  style={styles.select}
                >
                  <option value="center">Centered</option>
                  <option value="left">Left Aligned</option>
                </select>
              </div>

              <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }}>
                <label style={styles.label}>Optional Institutional Footer Text</label>
                <input
                  type="text"
                  placeholder="e.g. Pune Institute of Computer Technology • Strictly Confidential Examination Paper"
                  value={formData.paper_header_preferences.institutionalFooterText}
                  onChange={(e) => handleHeaderPrefChange('institutionalFooterText', e.target.value)}
                  style={styles.input}
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                  If left empty, default ExamGuard confidential security notice will be printed at the bottom of all generated pages.
                </span>
              </div>
            </div>

            {/* Live Paper Header Preview Inside Section E */}
            <div style={{ marginTop: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                  Live Question Paper Header Preview:
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  Updates dynamically as you type or adjust toggles above
                </span>
              </div>
              <QuestionPaperHeaderPreview
                settings={{
                  ...formData,
                  formatted_address: formattedLiveAddress,
                }}
                logoPreviewUrl={currentLogoDisplayUrl}
                compact={false}
              />
            </div>
          </section>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 2: COMPREHENSIVE LIVE BRANDING PREVIEWS                   */}
      {/* ============================================================== */}
      {activeSubTab === 'previews' && (
        <div style={styles.previewsWrapper}>
          {/* Device / Target Selector */}
          <div style={styles.previewTargetNav}>
            <button
              type="button"
              onClick={() => setPreviewDevice('paper')}
              style={previewDevice === 'paper' ? styles.targetBtnActive : styles.targetBtn}
            >
              <FileText size={15} />
              <span>Question Paper Header</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewDevice('appHeader')}
              style={previewDevice === 'appHeader' ? styles.targetBtnActive : styles.targetBtn}
            >
              <Laptop size={15} />
              <span>Application Navigation Bar</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewDevice('login')}
              style={previewDevice === 'login' ? styles.targetBtnActive : styles.targetBtn}
            >
              <ShieldCheck size={15} />
              <span>Login & Public Branding</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewDevice('email')}
              style={previewDevice === 'email' ? styles.targetBtnActive : styles.targetBtn}
            >
              <Mail size={15} />
              <span>Notification Email Header</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewDevice('browser')}
              style={previewDevice === 'browser' ? styles.targetBtnActive : styles.targetBtn}
            >
              <Compass size={15} />
              <span>Browser Tab & Favicon</span>
            </button>
          </div>

          {/* PREVIEW CONTAINER */}
          <div style={styles.previewCanvas}>
            {/* 1. Question Paper Header Preview */}
            {previewDevice === 'paper' && (
              <div style={{ maxWidth: '800px', margin: '0 auto', width: '100%' }}>
                <QuestionPaperHeaderPreview
                  settings={{
                    ...formData,
                    formatted_address: formattedLiveAddress,
                  }}
                  logoPreviewUrl={currentLogoDisplayUrl}
                />
              </div>
            )}

            {/* 2. Application Navigation Bar Preview */}
            {previewDevice === 'appHeader' && (
              <div style={styles.simulatedAppHeaderBox}>
                <div style={styles.simulatedAppHeaderInner}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={styles.brandIconSquircle}>
                      {currentLogoDisplayUrl ? (
                        <img
                          src={currentLogoDisplayUrl}
                          alt="College Logo"
                          style={{ maxHeight: '28px', maxWidth: '36px', objectFit: 'contain' }}
                        />
                      ) : (
                        <ShieldCheck size={20} color="#2563eb" />
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                          ExamGuard
                        </span>
                        <span style={styles.deptBadge}>COMPUTER ENGG</span>
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                        {formData.college_name
                          ? `${formData.college_short_name ? `${formData.college_short_name} • ` : ''}${formData.college_name}`
                          : 'Secure Question Paper Management System'}
                      </span>
                    </div>
                  </div>

                  {/* Simulated Nav Tabs */}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <div style={{ padding: '6px 12px', fontSize: '12px', fontWeight: 600, color: '#2563eb', backgroundColor: '#eff6ff', borderRadius: '6px' }}>
                      User Management
                    </div>
                    <div style={{ padding: '6px 12px', fontSize: '12px', fontWeight: 500, color: '#475569' }}>
                      Academic & Paper Config
                    </div>
                    <div style={{ padding: '6px 12px', fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                      Institution Settings
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Login Page Branding Preview */}
            {previewDevice === 'login' && (
              <div style={styles.simulatedLoginCard}>
                <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                  <div style={styles.loginLogoIconBox}>
                    {currentLogoDisplayUrl ? (
                      <img
                        src={currentLogoDisplayUrl}
                        alt="College Logo"
                        style={{ maxHeight: '44px', maxWidth: '80px', objectFit: 'contain' }}
                      />
                    ) : (
                      <ShieldCheck size={32} color="#2563eb" />
                    )}
                  </div>
                  {formData.college_name && (
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px', marginTop: '8px' }}>
                      {formData.college_name}
                    </div>
                  )}
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '4px 0 2px 0' }}>
                    ExamGuard
                  </h2>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                    Secure Question Paper Management System
                  </p>
                  <div style={styles.loginDeptBadge}>
                    Department of Computer Engineering
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                  <div style={{ height: '36px', backgroundColor: '#f1f5f9', borderRadius: '6px', marginBottom: '10px' }}></div>
                  <div style={{ height: '36px', backgroundColor: '#f1f5f9', borderRadius: '6px', marginBottom: '14px' }}></div>
                  <div style={{ height: '36px', backgroundColor: '#2563eb', borderRadius: '6px', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 600 }}>
                    Sign In
                  </div>
                </div>
              </div>
            )}

            {/* 4. Email Header Preview */}
            {previewDevice === 'email' && (
              <div style={styles.simulatedEmailCard}>
                {/* Email Header */}
                <div style={styles.emailHeaderBar}>
                  {currentLogoDisplayUrl && (
                    <img
                      src={currentLogoDisplayUrl}
                      alt="College Logo"
                      style={{ maxHeight: '40px', maxWidth: '120px', objectFit: 'contain', marginBottom: '10px' }}
                    />
                  )}
                  {formData.college_name && (
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                      {formData.college_name}
                    </div>
                  )}
                  <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#ffffff' }}>
                    ExamGuard
                  </h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    Department of Computer Engineering • {formData.examination_cell_name || 'Examination Cell'}
                  </p>
                </div>

                {/* Email Content Sample */}
                <div style={{ padding: '24px' }}>
                  <div style={{ display: 'inline-block', backgroundColor: '#e0f2fe', color: '#0369a1', fontSize: '10px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px', textTransform: 'uppercase', marginBottom: '12px' }}>
                    PAPER_SUBMITTED
                  </div>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '16px', color: '#0f172a' }}>
                    Question Paper Submission Confirmation
                  </h4>
                  <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.5 }}>
                    Dear Faculty Member, your question paper for <strong>Design and Analysis of Algorithms (Set A)</strong> has been cryptographically sealed and submitted.
                  </p>
                </div>

                {/* Email Footer */}
                <div style={styles.emailFooterBar}>
                  {formData.college_name && <strong>{formData.college_name}<br /></strong>}
                  Department of Computer Engineering • {formData.examination_cell_name || 'Examination Cell'}
                  {formData.examination_cell_email && (
                    <div>Email: {formData.examination_cell_email}</div>
                  )}
                </div>
              </div>
            )}

            {/* 5. Browser Tab & Favicon Preview */}
            {previewDevice === 'browser' && (
              <div style={styles.simulatedBrowserWindow}>
                <div style={styles.browserTitleBar}>
                  <div style={styles.browserDots}>
                    <span style={{ ...styles.dot, backgroundColor: '#ef4444' }}></span>
                    <span style={{ ...styles.dot, backgroundColor: '#f59e0b' }}></span>
                    <span style={{ ...styles.dot, backgroundColor: '#10b981' }}></span>
                  </div>

                  {/* Browser Tab */}
                  <div style={styles.browserTab}>
                    {currentLogoDisplayUrl ? (
                      <img
                        src={currentLogoDisplayUrl}
                        alt="Favicon"
                        style={{ width: '16px', height: '16px', objectFit: 'contain' }}
                      />
                    ) : (
                      <ShieldCheck size={16} color="#2563eb" />
                    )}
                    <span style={styles.browserTabTitle}>
                      {formData.college_short_name
                        ? `ExamGuard | ${formData.college_short_name}`
                        : formData.college_name
                        ? `ExamGuard | ${formData.college_name}`
                        : 'ExamGuard - Secure Examination Management'}
                    </span>
                  </div>
                </div>

                <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  The browser document title and tab favicon update dynamically based on the configured college short name and uploaded logo.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.open && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <AlertTriangle size={22} color="#dc2626" />
              <h3 style={styles.modalTitle}>{confirmModal.title}</h3>
            </div>
            <p style={styles.modalMessage}>{confirmModal.message}</p>
            <div style={styles.modalActions}>
              <button
                type="button"
                onClick={() => setConfirmModal({ open: false, title: '', message: '', actionType: null })}
                style={styles.modalCancelBtn}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                style={styles.modalConfirmBtn}
              >
                Proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: '24px',
    maxWidth: '1240px',
    margin: '0 auto',
    fontFamily: "'Inter', sans-serif",
    color: '#0f172a',
  },
  loadingContainer: {
    minHeight: '60vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'fixed',
    top: '20px',
    right: '24px',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 18px',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '13px',
    fontWeight: 600,
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  iconSquircle: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: {
    margin: 0,
    fontSize: '22px',
    fontWeight: 800,
    color: '#0f172a',
    letterSpacing: '-0.3px',
  },
  subtitle: {
    margin: '4px 0 0 0',
    fontSize: '13px',
    color: '#64748b',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  secondaryBtn: {
    padding: '9px 16px',
    fontSize: '13px',
    fontWeight: 600,
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    color: '#475569',
    transition: 'all 0.15s ease',
  },
  primarySaveBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '9px 20px',
    fontSize: '13px',
    fontWeight: 600,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(37,99,235,0.2)',
  },
  unsavedWarningBanner: {
    backgroundColor: '#fef3c7',
    border: '1px solid #fde68a',
    borderRadius: '8px',
    padding: '10px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '10px',
  },
  bannerSaveBtn: {
    padding: '6px 14px',
    fontSize: '12px',
    fontWeight: 700,
    backgroundColor: '#d97706',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  tabBar: {
    display: 'flex',
    gap: '12px',
    borderBottom: '1px solid #e2e8f0',
    marginBottom: '24px',
  },
  tabBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 18px',
    fontSize: '13.5px',
    fontWeight: 600,
    color: '#64748b',
    backgroundColor: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    cursor: 'pointer',
    position: 'relative',
  },
  tabBtnActive: {
    color: '#2563eb',
    borderBottomColor: '#2563eb',
  },
  previewTag: {
    fontSize: '10px',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    padding: '2px 6px',
    borderRadius: '10px',
    fontWeight: 700,
  },
  formGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  card: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '22px 24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #f1f5f9',
    paddingBottom: '14px',
    marginBottom: '18px',
    flexWrap: 'wrap',
    gap: '8px',
  },
  cardHeaderTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  cardTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 700,
    color: '#0f172a',
  },
  timestampBadge: {
    fontSize: '11px',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  brandingBody: {
    display: 'grid',
    gridTemplateColumns: '260px 1fr',
    gap: '24px',
    alignItems: 'start',
  },
  logoPreviewCard: {
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '16px',
    textAlign: 'center',
    backgroundColor: '#f8fafc',
  },
  logoPreviewContainer: {
    height: '110px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    border: '1px dashed #cbd5e1',
    borderRadius: '6px',
    padding: '8px',
    marginBottom: '12px',
  },
  logoImagePreview: {
    maxHeight: '94px',
    maxWidth: '220px',
    objectFit: 'contain',
  },
  defaultEmblemBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  logoActionBtnGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  removeLogoBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#ef4444',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  restoreDefaultBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#64748b',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  uploadControlsWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  dropzone: {
    border: '2px dashed #93c5fd',
    backgroundColor: '#f0f9ff',
    borderRadius: '8px',
    padding: '24px',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  selectedFileNotice: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    padding: '10px 14px',
    borderRadius: '6px',
  },
  uploadImmediateBtn: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '5px 12px',
    fontSize: '12px',
    fontWeight: 600,
    backgroundColor: '#10b981',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  fieldGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '16px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: '12.5px',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '6px',
  },
  input: {
    padding: '8px 12px',
    fontSize: '13.5px',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    outline: 'none',
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  select: {
    padding: '8px 12px',
    fontSize: '13.5px',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    outline: 'none',
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  formattedAddressBox: {
    marginTop: '16px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    padding: '12px 14px',
  },
  lockedPill: {
    fontSize: '11px',
    fontWeight: 600,
    backgroundColor: '#f1f5f9',
    color: '#475569',
    padding: '2px 8px',
    borderRadius: '4px',
    display: 'inline-flex',
    alignItems: 'center',
  },
  togglesContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  toggleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 14px',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    border: '1px solid #f1f5f9',
  },
  toggleLabel: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#0f172a',
  },
  toggleSubtext: {
    fontSize: '11.5px',
    color: '#64748b',
    marginTop: '2px',
  },
  checkbox: {
    width: '18px',
    height: '18px',
    cursor: 'pointer',
    accentColor: '#2563eb',
  },
  previewsWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  previewTargetNav: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    borderBottom: '1px solid #e2e8f0',
    paddingBottom: '12px',
  },
  targetBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 14px',
    fontSize: '13px',
    fontWeight: 600,
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    color: '#475569',
    cursor: 'pointer',
  },
  targetBtnActive: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 14px',
    fontSize: '13px',
    fontWeight: 600,
    backgroundColor: '#eff6ff',
    border: '1px solid #93c5fd',
    borderRadius: '6px',
    color: '#2563eb',
    cursor: 'pointer',
  },
  previewCanvas: {
    backgroundColor: '#f1f5f9',
    borderRadius: '10px',
    padding: '24px',
    minHeight: '400px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  simulatedAppHeaderBox: {
    width: '100%',
    maxWidth: '900px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
    overflow: 'hidden',
  },
  simulatedAppHeaderInner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 20px',
    borderBottom: '1px solid #f1f5f9',
  },
  brandIconSquircle: {
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deptBadge: {
    fontSize: '10px',
    fontWeight: 700,
    backgroundColor: '#e0f2fe',
    color: '#0369a1',
    padding: '2px 6px',
    borderRadius: '4px',
    letterSpacing: '0.4px',
  },
  simulatedLoginCard: {
    width: '100%',
    maxWidth: '400px',
    backgroundColor: '#ffffff',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    padding: '28px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
  },
  loginLogoIconBox: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '56px',
    height: '56px',
    borderRadius: '12px',
    backgroundColor: '#eff6ff',
    marginBottom: '8px',
  },
  loginDeptBadge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: 600,
    color: '#0369a1',
    backgroundColor: '#e0f2fe',
    padding: '3px 10px',
    borderRadius: '4px',
    marginTop: '10px',
  },
  simulatedEmailCard: {
    width: '100%',
    maxWidth: '560px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    overflow: 'hidden',
    boxShadow: '0 4px 8px rgba(0,0,0,0.06)',
  },
  emailHeaderBar: {
    backgroundColor: '#0f172a',
    padding: '22px 20px',
    textAlign: 'center',
    borderBottom: '4px solid #2563eb',
  },
  emailFooterBar: {
    backgroundColor: '#f8fafc',
    padding: '16px 20px',
    textAlign: 'center',
    borderTop: '1px solid #e2e8f0',
    fontSize: '11px',
    color: '#64748b',
    lineHeight: 1.5,
  },
  simulatedBrowserWindow: {
    width: '100%',
    maxWidth: '680px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    overflow: 'hidden',
    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
  },
  browserTitleBar: {
    backgroundColor: '#f1f5f9',
    padding: '8px 12px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    borderBottom: '1px solid #e2e8f0',
  },
  browserDots: {
    display: 'flex',
    gap: '6px',
  },
  dot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
  },
  browserTab: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#ffffff',
    padding: '5px 12px',
    borderRadius: '6px 6px 0 0',
    border: '1px solid #cbd5e1',
    borderBottom: 'none',
  },
  browserTabTitle: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#0f172a',
    maxWidth: '300px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,23,42,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '10px',
    padding: '24px',
    maxWidth: '460px',
    width: '90%',
    boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '12px',
  },
  modalTitle: {
    margin: 0,
    fontSize: '17px',
    fontWeight: 700,
    color: '#0f172a',
  },
  modalMessage: {
    margin: '0 0 20px 0',
    fontSize: '13.5px',
    color: '#475569',
    lineHeight: 1.5,
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
  },
  modalCancelBtn: {
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#475569',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  modalConfirmBtn: {
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#ffffff',
    backgroundColor: '#dc2626',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
  },
};
