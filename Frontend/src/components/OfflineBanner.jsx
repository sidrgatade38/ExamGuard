import React, { useState, useEffect, useCallback } from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

/**
 * OfflineBanner — Secure Branded Offline Presentation
 *
 * Implements Module 29 / Section 9 requirements:
 * - Detects offline state instantly via navigator.onLine and window online/offline events.
 * - Displays required message:
 *   "You're offline. ExamGuard requires an active internet connection to securely access examination services."
 * - Provides active "Retry Connection" button testing backend health.
 * - Automatic connectivity recovery notification when internet returns.
 * - Confirms examination services remain strictly online-only (no offline crypto/submission).
 */
export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isRetrying, setIsRetrying] = useState(false);
  const [showRestoredNotice, setShowRestoredNotice] = useState(false);

  // Check live connection against health check endpoint
  const checkLiveConnection = useCallback(async () => {
    setIsRetrying(true);
    try {
      // Lightweight health probe
      await api.get('/health', { timeout: 4000 });
      setIsOffline(false);
      setShowRestoredNotice(true);
      setTimeout(() => setShowRestoredNotice(false), 4000);
    } catch (_) {
      // If probe fails or times out, remain in offline state
      setIsOffline(true);
    } finally {
      setIsRetrying(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      // Confirm with active probe before declaring restored
      checkLiveConnection();
    };

    const handleOffline = () => {
      setIsOffline(true);
      setShowRestoredNotice(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkLiveConnection]);

  // Restored toast alert
  if (showRestoredNotice && !isOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          top: 'env(safe-area-inset-top, 0px)',
          left: 0,
          right: 0,
          zIndex: 10000,
          backgroundColor: '#166534',
          borderBottom: '1px solid #22c55e',
          color: '#f0fdf4',
          padding: '0.6rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
          fontSize: '0.85rem',
          fontWeight: 600,
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
          transition: 'all 0.25s ease-in-out',
        }}
      >
        <CheckCircle2 size={16} color="#86efac" />
        <span>Internet connection restored. Examination services are online.</span>
      </div>
    );
  }

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: 'env(safe-area-inset-top, 0px)',
        left: 0,
        right: 0,
        zIndex: 10000,
        backgroundColor: '#7f1d1d',
        borderBottom: '1px solid #ef4444',
        color: '#fef2f2',
        padding: '0.65rem clamp(0.75rem, 3vw, 1.25rem)',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: '1 1 min(100%, 240px)', minWidth: 0 }}>
        <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.25)', padding: '0.4rem', borderRadius: '6px' }}>
          <WifiOff size={18} color="#fca5a5" />
        </div>
        <div>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fef2f2' }}>
            You're offline. ExamGuard requires an active internet connection to securely access examination services.
          </div>
          <div style={{ fontSize: '0.75rem', color: '#fca5a5', marginTop: '2px' }}>
            Unsaved drafts remain in memory. Confidential paper creation, review, and verification are locked until reconnected.
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={checkLiveConnection}
        disabled={isRetrying}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          backgroundColor: '#991b1b',
          border: '1px solid #f87171',
          color: '#ffffff',
          padding: '0.45rem 0.85rem',
          borderRadius: '6px',
          fontSize: '0.8rem',
          fontWeight: 600,
          cursor: isRetrying ? 'wait' : 'pointer',
          opacity: isRetrying ? 0.75 : 1,
          transition: 'all 0.15s ease-in-out',
        }}
      >
        <RefreshCw size={13} style={{ animation: isRetrying ? 'spin 1s linear infinite' : 'none' }} />
        <span>{isRetrying ? 'Checking...' : 'Retry Connection'}</span>
      </button>
    </div>
  );
}
