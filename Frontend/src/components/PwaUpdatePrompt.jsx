import React, { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Sparkles, RefreshCw, X } from 'lucide-react';

/**
 * PwaUpdatePrompt — Safe, Controlled Application Updates
 *
 * Requirements (Module 29 / Section 10):
 * - Detects when a new service worker / bundle is waiting to activate.
 * - Displays a non-intrusive banner giving the user the choice to Update Now or Defer.
 * - Never forces an automatic reload while a user might be editing or verifying papers.
 * - Triggers service worker skipWaiting and cache rotation cleanly when user clicks Update Now.
 */
export default function PwaUpdatePrompt() {
  const [deferred, setDeferred] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('[ExamGuard PWA] Service Worker registered successfully.');
    },
    onRegisterError(error) {
      console.warn('[ExamGuard PWA] Service Worker registration failed:', error);
    },
  });

  const handleUpdate = () => {
    // Check if user is currently creating/editing a paper or if an unsaved prompt flag exists
    const isUnsaved = window.__EXAMGUARD_HAS_UNSAVED_CHANGES === true;
    if (isUnsaved) {
      const confirmUpdate = window.confirm(
        'You have unsaved changes in your active examination session. Updating now will reload the page. Continue with update?'
      );
      if (!confirmUpdate) {
        setDeferred(true);
        return;
      }
    }
    updateServiceWorker(true);
  };

  const handleDefer = () => {
    setDeferred(true);
  };

  if (!needRefresh || deferred) {
    return null;
  }

  return (
    <div
      role="alert"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
        right: 'max(1rem, env(safe-area-inset-right, 0px))',
        left: 'max(1rem, env(safe-area-inset-left, 0px))',
        marginLeft: 'auto',
        zIndex: 9999,
        backgroundColor: '#0f172a',
        border: '1px solid #38bdf8',
        borderRadius: '10px',
        padding: '1rem 1.25rem',
        color: '#f8fafc',
        boxShadow: '0 10px 25px -3px rgba(0, 0, 0, 0.6), 0 4px 6px -2px rgba(56, 189, 248, 0.2)',
        maxWidth: '380px',
        width: 'calc(100vw - 2rem)',
        boxSizing: 'border-box',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.65rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ backgroundColor: 'rgba(56, 189, 248, 0.2)', padding: '0.35rem', borderRadius: '6px' }}>
            <Sparkles size={16} color="#38bdf8" />
          </div>
          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#f8fafc' }}>
            New Version Available
          </span>
        </div>
        <button
          type="button"
          onClick={handleDefer}
          style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '2px' }}
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      </div>

      <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 0.85rem 0', lineHeight: 1.4 }}>
        A new production build of ExamGuard has been deployed. Update now to load the latest institutional configuration and security features.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.6rem' }}>
        <button
          type="button"
          onClick={handleDefer}
          style={{
            background: 'none',
            border: '1px solid #334155',
            color: '#cbd5e1',
            borderRadius: '6px',
            padding: '0.4rem 0.75rem',
            fontSize: '0.78rem',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Later
        </button>
        <button
          type="button"
          onClick={handleUpdate}
          style={{
            backgroundColor: '#2563eb',
            border: 'none',
            color: '#ffffff',
            borderRadius: '6px',
            padding: '0.4rem 0.85rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <RefreshCw size={12} />
          <span>Update Now</span>
        </button>
      </div>
    </div>
  );
}
