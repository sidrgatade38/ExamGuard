import React, { useState, useEffect, useCallback } from 'react';
import { Download, Share2, PlusSquare, X, CheckCircle, Smartphone } from 'lucide-react';
import { useInstitutionBranding } from '../context/InstitutionBrandingContext';

/**
 * Hook to manage PWA installation state and events across all platforms.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // 1. Detect if application is already running in standalone PWA mode
    const checkStandalone = () => {
      const isStandaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
      const isStandaloneNavigator = window.navigator.standalone === true;
      const isStandaloneDoc = document.referrer.includes('android-app://');
      return isStandaloneMedia || isStandaloneNavigator || isStandaloneDoc;
    };

    setIsStandalone(checkStandalone());

    // 2. Detect iOS / iPadOS Safari environments
    const userAgent = window.navigator.userAgent || '';
    const isIosDevice = /iPhone|iPad|iPod/i.test(userAgent) && !window.MSStream;
    setIsIos(isIosDevice);

    // 3. Capture Chromium beforeinstallprompt event
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    // 4. Capture successful installation
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      console.log('[ExamGuard PWA] Application installed successfully.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  return {
    deferredPrompt,
    isStandalone,
    isIos,
    isInstalled,
    canInstall: !isStandalone && (deferredPrompt !== null || isIos),
    setDeferredPrompt,
  };
}

/**
 * Reusable PWA Install Button with automatic platform detection.
 */
export default function InstallPwaButton({
  variant = 'default', // 'default', 'header', 'login', 'compact'
  style = {},
  className = '',
}) {
  const { deferredPrompt, isStandalone, isIos, isInstalled, canInstall, setDeferredPrompt } = usePwaInstall();
  const { branding } = useInstitutionBranding();
  const [showIosModal, setShowIosModal] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  const collegeName = branding?.college_short_name || branding?.college_name || 'ExamGuard';

  const handleInstallClick = useCallback(async () => {
    // On iOS Safari, show step-by-step Home Screen guidance modal
    if (isIos) {
      setShowIosModal(true);
      return;
    }

    // On Chromium, invoke the native prompt
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult.outcome === 'accepted') {
          setInstallSuccess(true);
          setDeferredPrompt(null);
          setTimeout(() => setInstallSuccess(false), 4000);
        }
      } catch (err) {
        console.warn('[ExamGuard PWA] Install prompt failed:', err.message);
      }
    } else {
      // Fallback for browsers without beforeinstallprompt: display installation guidance
      setShowIosModal(true);
    }
  }, [deferredPrompt, isIos, setDeferredPrompt]);

  // Hide button if already installed or running standalone
  if (isStandalone || isInstalled || (!canInstall && !showIosModal)) {
    return null;
  }

  // Styles per variant
  const getButtonStyles = () => {
    const base = {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.45rem',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.18s ease-in-out',
      borderRadius: '6px',
      outline: 'none',
      ...style,
    };

    if (variant === 'header') {
      return {
        ...base,
        backgroundColor: 'rgba(37, 99, 235, 0.15)',
        border: '1px solid rgba(56, 189, 248, 0.4)',
        color: '#38bdf8',
        padding: '0.4rem 0.75rem',
        fontSize: '0.78rem',
      };
    }

    if (variant === 'login') {
      return {
        ...base,
        width: '100%',
        justifyContent: 'center',
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        color: '#94a3b8',
        padding: '0.65rem 1rem',
        fontSize: '0.85rem',
        marginTop: '0.75rem',
      };
    }

    return {
      ...base,
      backgroundColor: '#2563eb',
      border: '1px solid #3b82f6',
      color: '#ffffff',
      padding: '0.5rem 0.9rem',
      fontSize: '0.82rem',
    };
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        style={getButtonStyles()}
        className={`examguard-pwa-install-btn ${className}`}
        title={`Install ${collegeName} as an application`}
        aria-label="Install ExamGuard Application"
      >
        {installSuccess ? (
          <>
            <CheckCircle size={15} color="#22c55e" />
            <span>Installed</span>
          </>
        ) : (
          <>
            <Download size={14} />
            <span>Install App</span>
          </>
        )}
      </button>

      {/* iOS & Manual Installation Guidance Modal */}
      {showIosModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(1rem, env(safe-area-inset-top, 0px)) 1rem max(1rem, env(safe-area-inset-bottom, 0px))',
            boxSizing: 'border-box',
          }}
          onClick={() => setShowIosModal(false)}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '12px',
              maxWidth: '420px',
              width: '100%',
              maxHeight: '90dvh',
              overflowY: 'auto',
              boxSizing: 'border-box',
              padding: 'clamp(1rem, 3.5vw, 1.5rem)',
              color: '#f8fafc',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div
                style={{
                  backgroundColor: 'rgba(37, 99, 235, 0.2)',
                  borderRadius: '8px',
                  padding: '0.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Smartphone size={24} color="#38bdf8" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>Install ExamGuard</h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>{collegeName}</p>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#cbd5e1', lineHeight: '1.45', marginBottom: '1.25rem' }}>
              Install ExamGuard on your device for fast access, full-screen standalone workspace, and persistent institutional branding:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div style={{ backgroundColor: '#1e293b', padding: '0.35rem', borderRadius: '6px' }}>
                  <Share2 size={16} color="#38bdf8" />
                </div>
                <div>
                  <strong>1. Tap the Share button</strong> in your browser toolbar (bottom on iPhone, top on iPad or menu on desktop).
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div style={{ backgroundColor: '#1e293b', padding: '0.35rem', borderRadius: '6px' }}>
                  <PlusSquare size={16} color="#38bdf8" />
                </div>
                <div>
                  <strong>2. Select "Add to Home Screen"</strong> from the actions list.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div style={{ backgroundColor: '#1e293b', padding: '0.35rem', borderRadius: '6px' }}>
                  <CheckCircle size={16} color="#22c55e" />
                </div>
                <div>
                  <strong>3. Tap "Add"</strong> in the top-right corner to finish.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              style={{
                width: '100%',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                padding: '0.6rem 1rem',
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
