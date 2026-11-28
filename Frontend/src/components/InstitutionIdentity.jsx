import React from 'react';
import { Building2 } from 'lucide-react';
import { useInstitutionBranding } from '../context/InstitutionBrandingContext';
import InstitutionLogo from './InstitutionLogo';

/**
 * InstitutionIdentity — Displays official College Name, ExamGuard branding,
 * and the immutable Department of Computer Engineering scope.
 */
export default function InstitutionIdentity({
  showLogo = true,
  logoMaxHeight = 32,
  logoMaxWidth = 100,
  orientation = 'horizontal', // 'horizontal' | 'vertical'
  style = {},
}) {
  const { branding } = useInstitutionBranding();
  const collegeName = branding?.college_name;
  const collegeShortName = branding?.college_short_name;
  const deptName = branding?.department_name || 'Department of Computer Engineering';

  const isVertical = orientation === 'vertical';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        alignItems: isVertical ? 'center' : 'center',
        gap: isVertical ? '8px' : '12px',
        textAlign: isVertical ? 'center' : 'left',
        ...style,
      }}
    >
      {showLogo && (
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
          <InstitutionLogo maxHeight={logoMaxHeight} maxWidth={logoMaxWidth} />
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {collegeName && (
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              lineHeight: 1.2,
            }}
          >
            {collegeShortName ? `${collegeShortName} • ` : ''}
            {collegeName}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '16px',
              fontWeight: 800,
              color: '#0f172a',
              letterSpacing: '-0.3px',
            }}
          >
            ExamGuard
          </span>
          <span
            style={{
              fontSize: '10px',
              fontWeight: 700,
              backgroundColor: '#e0f2fe',
              color: '#0369a1',
              padding: '2px 6px',
              borderRadius: '4px',
              letterSpacing: '0.4px',
              whiteSpace: 'nowrap',
            }}
          >
            COMP. ENGG
          </span>
        </div>
      </div>
    </div>
  );
}
