import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useInstitutionBranding } from '../context/InstitutionBrandingContext';

/**
 * InstitutionLogo — Centralized Reusable Logo Component
 *
 * Requirements & Invariants:
 * - Uses stable logo URL. Never appends Date.now() or random query params.
 * - Preserves original logo aspect ratio strictly (object-fit: contain, no stretching/distortion).
 * - Graceful fallback: renders bundled ExamGuard shield emblem on missing/failed assets.
 * - Prevents recursive onError callbacks and infinite reload loops.
 * - Resets loadError state strictly when effectiveSrc changes.
 * - Keeps application fully functional even if Supabase Storage is temporarily unreachable.
 */
export default function InstitutionLogo({
  src,
  variant = 'app', // 'app' (ExamGuard software identity) | 'paper' (College exam paper logo)
  alt = 'Institutional Logo',
  size = 28,
  maxHeight = 36,
  maxWidth = 120,
  fallbackColor = '#2563eb',
  style = {},
  showFallbackOnMissing = true,
  className = '',
}) {
  const { branding, applicationBranding, questionPaperBranding } = useInstitutionBranding();
  
  // Resolve source based on specified variant
  let resolvedVariantSrc = null;
  if (variant === 'paper') {
    resolvedVariantSrc = questionPaperBranding?.logo_url || branding?.logo_url || null;
  } else {
    // Default to 'app' variant for software identity
    resolvedVariantSrc = applicationBranding?.logo_url || branding?.app_logo_url || null;
  }

  const effectiveSrc = src !== undefined ? src : resolvedVariantSrc;
  const collegeName = (variant === 'paper' ? questionPaperBranding?.college_name : null) || branding?.college_name || 'ExamGuard';

  const [loadError, setLoadError] = useState(false);
  const prevSrcRef = useRef(effectiveSrc);

  // Reset loadError only when effectiveSrc actually changes
  useEffect(() => {
    if (prevSrcRef.current !== effectiveSrc) {
      prevSrcRef.current = effectiveSrc;
      setLoadError(false);
    }
  }, [effectiveSrc]);

  // Stable image error handler that prevents recursive firing
  const handleImageError = useCallback((e) => {
    // Prevent event bubbling or repeated synthetic errors
    if (e && e.target) {
      e.target.onerror = null;
    }
    setLoadError(true);
  }, []);

  // If no source or image failed to load, display default ExamGuard shield emblem
  if (!effectiveSrc || loadError) {
    if (!showFallbackOnMissing) return null;
    return (
      <div
        className={`examguard-logo-fallback ${className}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          ...style,
        }}
        title={`${collegeName} • ExamGuard`}
        aria-label={`${collegeName} Logo`}
      >
        <ShieldCheck size={size} color={fallbackColor} strokeWidth={2.2} />
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt || collegeName}
      loading="lazy"
      decoding="async"
      onError={handleImageError}
      className={`examguard-institution-logo ${className}`}
      style={{
        maxHeight: `${maxHeight}px`,
        maxWidth: `${maxWidth}px`,
        height: 'auto',
        width: 'auto',
        objectFit: 'contain',
        display: 'inline-block',
        verticalAlign: 'middle',
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
