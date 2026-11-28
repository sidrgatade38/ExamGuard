import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import institutionService from '../services/institutionService';

const DEFAULT_BRANDING_STATE = {
  college_name: '',
  college_short_name: '',
  education_society_name: '',
  institute_code: '',
  affiliated_university: '',
  department_name: 'Department of Computer Engineering',
  department_short_name: 'COMP',
  examination_cell_name: 'Examination Cell',
  logo_url: null,
  favicon_url: null,
  formatted_address: '',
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
  configuration_version: 1,
  last_updated_at: null,
};

const InstitutionBrandingContext = createContext({
  branding: DEFAULT_BRANDING_STATE,
  loading: true,
  error: null,
  refreshBranding: async () => {},
  applyUpdatedBranding: () => {},
});

const BROADCAST_CHANNEL_NAME = 'examguard_branding_sync';

export function InstitutionBrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULT_BRANDING_STATE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const broadcastChannelRef = useRef(null);

  /**
   * Updates browser document title dynamically.
   * Format: "ExamGuard | [College Short Name]"
   * Fallback: "ExamGuard | [College Full Name]" or default.
   */
  const updateDocumentTitle = useCallback((brandingData) => {
    const shortName = brandingData?.college_short_name?.trim();
    const fullName = brandingData?.college_name?.trim();

    if (shortName) {
      document.title = `ExamGuard | ${shortName}`;
    } else if (fullName) {
      document.title = `ExamGuard | ${fullName}`;
    } else {
      document.title = 'ExamGuard - Secure Examination Management';
    }
  }, []);

  /**
   * Updates browser tab favicon dynamically using uploaded logo or custom favicon.
   */
  const updateFavicon = useCallback((faviconUrl) => {
    let link = document.querySelector("link[rel*='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'shortcut icon';
      document.getElementsByTagName('head')[0].appendChild(link);
    }
    if (faviconUrl) {
      link.href = faviconUrl;
    } else {
      link.href = '/favicon.ico';
    }
  }, []);

  /**
   * Fetches latest public institutional branding from backend.
   */
  const fetchBranding = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const data = await institutionService.getPublicBranding();
      if (data) {
        setBranding((prev) => {
          const merged = { ...prev, ...data };
          updateDocumentTitle(merged);
          updateFavicon(merged.favicon_url || merged.logo_url);
          return merged;
        });
        setError(null);
      }
    } catch (err) {
      console.warn('[BrandingContext] Could not load institutional branding, using default:', err.message);
      setError(err);
      // Keep existing or default branding
      updateDocumentTitle(DEFAULT_BRANDING_STATE);
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [updateDocumentTitle, updateFavicon]);

  /**
   * Immediately updates local branding state and notifies other browser tabs.
   */
  const applyUpdatedBranding = useCallback((newSettings) => {
    if (!newSettings) return;

    setBranding((prev) => {
      const merged = {
        ...prev,
        ...newSettings,
        department_name: 'Department of Computer Engineering', // Fixed
        logo_url: newSettings.logo_url || (newSettings.logo_storage_path ? prev.logo_url : null),
        favicon_url: newSettings.favicon_url || newSettings.logo_url || null,
      };

      updateDocumentTitle(merged);
      updateFavicon(merged.favicon_url || merged.logo_url);

      // Broadcast update across open browser tabs
      try {
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            type: 'BRANDING_UPDATED',
            payload: merged,
            timestamp: Date.now(),
          });
        }
        localStorage.setItem('examguard_branding_version', String(merged.configuration_version || Date.now()));
      } catch (_) {}

      return merged;
    });
  }, [updateDocumentTitle, updateFavicon]);

  // Initial load & Broadcast Channel setup
  useEffect(() => {
    fetchBranding();

    // Setup cross-tab synchronization via BroadcastChannel
    try {
      if (typeof window !== 'undefined' && window.BroadcastChannel) {
        const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        broadcastChannelRef.current = channel;

        channel.onmessage = (event) => {
          if (event.data?.type === 'BRANDING_UPDATED' && event.data.payload) {
            setBranding((current) => {
              const updated = { ...current, ...event.data.payload };
              updateDocumentTitle(updated);
              updateFavicon(updated.favicon_url || updated.logo_url);
              return updated;
            });
          }
        };
      }
    } catch (bcErr) {
      console.warn('[BrandingContext] BroadcastChannel not supported in environment:', bcErr.message);
    }

    // Fallback cross-tab sync via localStorage storage event
    const handleStorageEvent = (e) => {
      if (e.key === 'examguard_branding_version') {
        fetchBranding(true);
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // Revalidate when user returns to application tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchBranding(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
      window.removeEventListener('storage', handleStorageEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [fetchBranding, updateDocumentTitle, updateFavicon]);

  return (
    <InstitutionBrandingContext.Provider
      value={{
        branding,
        loading,
        error,
        refreshBranding: () => fetchBranding(false),
        applyUpdatedBranding,
      }}
    >
      {children}
    </InstitutionBrandingContext.Provider>
  );
}

export function useInstitutionBranding() {
  const context = useContext(InstitutionBrandingContext);
  if (!context) {
    throw new Error('useInstitutionBranding must be used within an InstitutionBrandingProvider');
  }
  return context;
}

export default InstitutionBrandingContext;
