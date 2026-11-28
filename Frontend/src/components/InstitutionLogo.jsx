import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useInstitutionBranding } from '../context/InstitutionBrandingContext';

/**
 * InstitutionLogo — Centralized Reusable Logo Component
 *
 * Behavior:
 * - If official college logo is configured and loads successfully, displays the logo
 *   strictly preserving original aspect ratio (object-fit: contain, no distortion/cropping).
 * - If no logo is configured or image fails to load, gracefully displays the default
 *   ExamGuard primary blue shield emblem.
 * - Supports custom maxHeight, maxWidth, and className/style overrides.
 */
export default function InstitutionLogo({
  src,
  alt = 'Institutional Logo',
  size = 28,
  maxHeight = 36,
  maxWidth = 120,
  fallbackColor = '#2563eb',
  style = {},
  showFallbackOnMissing = true,
}) {
  const { branding } = useInstitutionBranding();
  const [loadError, setLoadError] = useState(false);

  const effectiveSrc = src !== undefined ? src : (branding?.logo_url || null);
  const collegeName = branding?.college_name || 'ExamGuard';

  // If no source or image failed to load, display default ExamGuard shield emblem
  if (!effectiveSrc || loadError) {
    if (!showFallbackOnMissing) return null;
    return (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
        title={`${collegeName} • ExamGuard`}
      >
        <ShieldCheck size={size} color={fallbackColor} strokeWidth={2.2} />
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt || collegeName}
      onError={() => setLoadError(true)}
      style={{
        maxHeight: `${maxHeight}px`,
        maxWidth: `${maxWidth}px`,
        height: 'auto',
        width: 'auto',
        objectFit: 'contain',
        display: 'inline-block',
        verticalAlign: 'middle',
        ...style,
      }}
    />
  );
}
