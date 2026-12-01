import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import institutionService from '../services/institutionService';

const DEFAULT_BRANDING_STATE = {
  // Application software identity (App header, Login, Favicon, PWA icons)
  applicationBranding: {
    logo_url: null,
    favicon_url: null,
    logo_version: 1,
    branding_preferences: {
      primaryColor: '#2563eb',
      accentColor: '#0f172a',
      displayTagline: true,
    },
  },
  // Question paper institutional identity (Exam PDFs, answer keys, previews)
  questionPaperBranding: {
    logo_url: null,
    college_name: '',
    college_short_name: '',
    education_society_name: '',
    institute_code: '',
    affiliated_university: '',
    department_name: 'Department of Computer Engineering',
    department_short_name: 'COMP',
    examination_cell_name: 'Examination Cell',
    formatted_address: '',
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
  },
  // Backward compatibility flat properties
  college_name: '',
  college_short_name: '',
  education_society_name: '',
  institute_code: '',
  affiliated_university: '',
  department_name: 'Department of Computer Engineering',
  department_short_name: 'COMP',
  examination_cell_name: 'Examination Cell',
  logo_url: null,
  app_logo_url: null,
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
const CACHE_STORAGE_KEY = 'examguard_cached_branding';
const REVALIDATION_THROTTLE_MS = 300000; // 5 minutes minimum between automatic tab-switch revalidations

// Read cached branding from localStorage for instant, zero-latency startup
function getInitialBranding() {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_BRANDING_STATE, ...parsed };
      }
    }
  } catch (_) {}
  return DEFAULT_BRANDING_STATE;
}

export function InstitutionBrandingProvider({ children }) {
  const [branding, setBranding] = useState(getInitialBranding);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const broadcastChannelRef = useRef(null);
  const inFlightPromiseRef = useRef(null);
  const lastFetchTimeRef = useRef(0);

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
   * Updates browser tab favicon dynamically using application logo or custom favicon.
   */
  const updateFavicon = useCallback((faviconUrl) => {
    try {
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
    } catch (_) {}
  }, []);

  /**
   * Updates dynamic manifest and Apple Touch Icon using ExamGuard Application Logo
   * (Strictly preserves ExamGuard software identity, never using question paper college logo).
   */
  const updateManifestAndIcons = useCallback((brandingData) => {
    try {
      const appLogoUrl = brandingData?.applicationBranding?.logo_url || brandingData?.app_logo_url || null;
      const appleIcon = document.querySelector("link[rel='apple-touch-icon']");
      if (appleIcon) {
        appleIcon.href = appLogoUrl || '/icons/icon-192x192.png';
      }

      const manifestLink = document.querySelector("link[rel='manifest']");
      if (manifestLink) {
        const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
        manifestLink.href = `${apiBase}/institution/manifest.webmanifest`;
      }
    } catch (_) {}
  }, []);

  /**
   * Fetches latest public institutional branding with deduplication and throttling.
   */
  const fetchBranding = useCallback(async (isSilent = false, force = false) => {
    const now = Date.now();
    // Throttle automatic revalidations (unless forced by admin update)
    if (!force && lastFetchTimeRef.current > 0 && now - lastFetchTimeRef.current < REVALIDATION_THROTTLE_MS) {
      return;
    }

    // Deduplicate concurrent in-flight requests
    if (inFlightPromiseRef.current) {
      return inFlightPromiseRef.current;
    }

    if (!isSilent) setLoading(true);

    const promise = (async () => {
      try {
        const data = await institutionService.getPublicBranding();
        if (data) {
          lastFetchTimeRef.current = Date.now();
          setBranding((prev) => {
            const merged = { ...prev, ...data };
            updateDocumentTitle(merged);
            updateFavicon(merged.applicationBranding?.favicon_url || merged.applicationBranding?.logo_url || merged.app_logo_url || null);
            updateManifestAndIcons(merged);
            try {
              localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(merged));
            } catch (_) {}
            return merged;
          });
          setError(null);
        }
      } catch (err) {
        console.warn('[BrandingContext] Transient branding load notice, retaining current:', err.message);
        setError(err);
        // Preserve last known valid configuration instead of wiping to default
      } finally {
        inFlightPromiseRef.current = null;
        if (!isSilent) setLoading(false);
      }
    })();

    inFlightPromiseRef.current = promise;
    return promise;
  }, [updateDocumentTitle, updateFavicon]);

  /**
   * Immediately updates local branding state, cache, and notifies other browser tabs.
   */
  const applyUpdatedBranding = useCallback((newSettings) => {
    if (!newSettings) return;

    setBranding((prev) => {
      const appLogoUrl = newSettings.applicationBranding?.logo_url ?? newSettings.application_logo_url ?? newSettings.app_logo_url ?? null;
      const appFaviconUrl = newSettings.applicationBranding?.favicon_url ?? newSettings.application_favicon_url ?? appLogoUrl ?? null;
      const paperLogoUrl = newSettings.questionPaperBranding?.logo_url ?? newSettings.question_paper_logo_url ?? newSettings.logo_url ?? null;

      const merged = {
        ...prev,
        ...newSettings,
        department_name: 'Department of Computer Engineering', // Fixed
        applicationBranding: {
          ...(prev.applicationBranding || DEFAULT_BRANDING_STATE.applicationBranding),
          ...(newSettings.applicationBranding || {}),
          logo_url: appLogoUrl,
          favicon_url: appFaviconUrl,
          logo_version: newSettings.application_logo_version || newSettings.applicationBranding?.logo_version || prev.applicationBranding?.logo_version || 1,
          branding_preferences: newSettings.application_branding_preferences || newSettings.branding_preferences || prev.applicationBranding?.branding_preferences || DEFAULT_BRANDING_STATE.applicationBranding.branding_preferences,
        },
        questionPaperBranding: {
          ...(prev.questionPaperBranding || DEFAULT_BRANDING_STATE.questionPaperBranding),
          ...(newSettings.questionPaperBranding || {}),
          logo_url: paperLogoUrl,
          college_name: newSettings.college_name ?? prev.questionPaperBranding?.college_name ?? '',
          college_short_name: newSettings.college_short_name ?? prev.questionPaperBranding?.college_short_name ?? '',
          education_society_name: newSettings.education_society_name ?? prev.questionPaperBranding?.education_society_name ?? '',
          institute_code: newSettings.institute_code ?? prev.questionPaperBranding?.institute_code ?? '',
          affiliated_university: newSettings.affiliated_university ?? prev.questionPaperBranding?.affiliated_university ?? '',
          department_name: 'Department of Computer Engineering',
          department_short_name: newSettings.department_short_name ?? prev.questionPaperBranding?.department_short_name ?? 'COMP',
          examination_cell_name: newSettings.examination_cell_name ?? prev.questionPaperBranding?.examination_cell_name ?? 'Examination Cell',
          formatted_address: newSettings.formatted_address ?? prev.questionPaperBranding?.formatted_address ?? '',
          paper_header_preferences: newSettings.paper_header_preferences || prev.questionPaperBranding?.paper_header_preferences || DEFAULT_BRANDING_STATE.paper_header_preferences,
          institutional_footer: newSettings.institutional_footer ?? prev.questionPaperBranding?.institutional_footer ?? '',
        },
        logo_url: paperLogoUrl,
        app_logo_url: appLogoUrl,
        application_logo_url: appLogoUrl,
        question_paper_logo_url: paperLogoUrl,
        favicon_url: appFaviconUrl,
      };

      lastFetchTimeRef.current = Date.now();
      updateDocumentTitle(merged);
      updateFavicon(appFaviconUrl);
      updateManifestAndIcons(merged);

      try {
        localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(merged));
        localStorage.setItem('examguard_branding_version', String(merged.configuration_version || Date.now()));
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            type: 'BRANDING_UPDATED',
            payload: merged,
            timestamp: Date.now(),
          });
        }
      } catch (_) {}

      return merged;
    });
  }, [updateDocumentTitle, updateFavicon, updateManifestAndIcons]);

  // Initial load & Cross-Tab Synchronization
  useEffect(() => {
    // Apply initial cached title/favicon strictly from Application Branding
    const cached = getInitialBranding();
    if (cached.college_short_name || cached.college_name) {
      updateDocumentTitle(cached);
    }
    updateFavicon(cached.applicationBranding?.favicon_url || cached.applicationBranding?.logo_url || cached.app_logo_url || null);
    updateManifestAndIcons(cached);

    // Silent background fetch to verify fresh configuration
    fetchBranding(true, false);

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
              updateFavicon(updated.applicationBranding?.favicon_url || updated.applicationBranding?.logo_url || updated.app_logo_url || null);
              updateManifestAndIcons(updated);
              try {
                localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(updated));
              } catch (_) {}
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
        fetchBranding(true, true);
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // Revalidate on visibilitychange with 5-minute throttle
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchBranding(true, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
      window.removeEventListener('storage', handleStorageEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchBranding, updateDocumentTitle, updateFavicon]);

  return (
    <InstitutionBrandingContext.Provider
      value={{
        branding,
        applicationBranding: branding.applicationBranding || DEFAULT_BRANDING_STATE.applicationBranding,
        questionPaperBranding: branding.questionPaperBranding || DEFAULT_BRANDING_STATE.questionPaperBranding,
        loading,
        error,
        refreshBranding: () => fetchBranding(false, true),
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
