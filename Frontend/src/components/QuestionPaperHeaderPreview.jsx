import React from 'react';

/**
 * QuestionPaperHeaderPreview — Live visual simulation of the official
 * University Examination Question Paper Header matching server-side PDFKit output.
 */
export default function QuestionPaperHeaderPreview({
  settings = {},
  logoPreviewUrl = null,
  subject = 'DESIGN AND ANALYSIS OF ALGORITHMS',
  course = 'T.E. (Computer Engineering)',
  subjectCode = '310241',
  semester = 'Semester - I',
  academicPattern = '2019 Pattern',
  duration = '2½ Hours',
  totalMarks = 70,
  setCode = 'Set A',
  totalQuestions = 8,
  compact = false,
}) {
  const prefs = settings.paper_header_preferences || {};
  const showLogo = prefs.showCollegeLogo !== false;
  const showSociety = prefs.showEducationSociety !== false;
  const showCollege = prefs.showCollegeName !== false;
  const showUniv = prefs.showAffiliatedUniversity !== false;
  const showAddress = prefs.showCollegeAddress !== false;
  const showCode = prefs.showInstituteCode !== false;
  const showDept = prefs.showDepartmentName !== false;
  const logoAlign = prefs.logoAlignment === 'center' ? 'center' : 'left';
  const headerAlign = prefs.headerAlignment === 'left' ? 'left' : 'center';

  // Construct formatted address if not provided directly
  let addressText = settings.formatted_address || '';
  if (!addressText) {
    const parts = [
      settings.address_line_1,
      settings.address_line_2,
      settings.city,
      settings.taluka ? `Tal: ${settings.taluka}` : '',
      settings.district ? `Dist: ${settings.district}` : '',
      settings.state ? `${settings.state}${settings.pin_code ? ` - ${settings.pin_code}` : ''}` : settings.pin_code,
      settings.country && settings.country.toLowerCase() !== 'india' ? settings.country : '',
    ].filter((p) => p && String(p).trim());
    addressText = parts.join(', ');
  }

  const effectiveLogoUrl = logoPreviewUrl || settings.question_paper_logo_url || settings.logo_url || null;
  const footerText = prefs.institutionalFooterText || settings.institutional_footer || 'ExamGuard Secure Question Paper Management System | Confidential';

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '8px',
        padding: compact ? 'clamp(10px, 3vw, 16px)' : 'clamp(12px, 3.5vw, 24px) clamp(10px, 3.5vw, 28px)',
        color: '#0f172a',
        fontFamily: "'Inter', Georgia, serif",
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        width: '100%',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
      }}
    >
      {/* Top University Row: Total Questions, Set Code, Seat Box */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '12px',
          fontSize: '11px',
        }}
      >
        <div style={{ fontWeight: 500 }}>
          Total No. of Questions : {totalQuestions}]
        </div>

        {setCode && (
          <div style={{ fontWeight: 700, fontSize: '13px', letterSpacing: '0.5px' }}>
            [{setCode}]
          </div>
        )}

        {/* Seat Number Box */}
        <div
          style={{
            border: '1.5px solid #0f172a',
            padding: '4px 10px',
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.5px',
            minWidth: 'min(120px, 100%)',
            boxSizing: 'border-box',
            textAlign: 'left',
          }}
        >
          SEAT No. :
        </div>
      </div>

      {/* Institutional Branding Block */}
      <div
        style={{
          display: 'flex',
          flexDirection: showLogo && effectiveLogoUrl && logoAlign === 'left' ? 'row' : 'column',
          flexWrap: 'wrap',
          alignItems: showLogo && effectiveLogoUrl && logoAlign === 'left' ? 'center' : headerAlign === 'left' ? 'flex-start' : 'center',
          justifyContent: showLogo && effectiveLogoUrl && logoAlign === 'left' ? 'flex-start' : 'center',
          gap: showLogo && effectiveLogoUrl && logoAlign === 'left' ? '12px 16px' : '0px',
          textAlign: headerAlign,
          marginBottom: '14px',
          width: '100%',
        }}
      >
        {/* College Logo */}
        {showLogo && effectiveLogoUrl && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: logoAlign === 'center' ? 'center' : 'flex-start',
              marginBottom: logoAlign === 'center' ? '8px' : '0px',
              flexShrink: 0,
              width: logoAlign === 'left' ? '68px' : '100%',
            }}
          >
            <img
              src={effectiveLogoUrl}
              alt={settings.college_name || 'College Logo'}
              style={{
                maxHeight: compact ? '40px' : '56px',
                maxWidth: logoAlign === 'left' ? '65px' : '120px',
                objectFit: 'contain',
              }}
            />
          </div>
        )}

        {/* Text Details Column */}
        <div
          style={{
            flex: '1 1 min(100%, 200px)',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: headerAlign === 'left' ? 'flex-start' : 'center',
            textAlign: headerAlign,
            width: showLogo && effectiveLogoUrl && logoAlign === 'left' ? 'auto' : '100%',
          }}
        >

        {/* Educational Society Name */}
        {showSociety && settings.education_society_name && (
          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 500,
              color: '#475569',
              lineHeight: 1.3,
            }}
          >
            {settings.education_society_name}
          </div>
        )}

        {/* Official College Full Name */}
        {showCollege && settings.college_name && (
          <div
            style={{
              fontSize: '14px',
              fontWeight: 800,
              color: '#0f172a',
              letterSpacing: '-0.2px',
              textTransform: 'uppercase',
              margin: '2px 0',
              lineHeight: 1.3,
            }}
          >
            {settings.college_name}
          </div>
        )}

        {/* College Address */}
        {showAddress && addressText && (
          <div
            style={{
              fontSize: '10.5px',
              color: '#475569',
              lineHeight: 1.3,
              marginBottom: '2px',
            }}
          >
            {addressText}
          </div>
        )}

        {/* University Affiliation & Institute Code */}
        {(showUniv && settings.affiliated_university) || (showCode && settings.institute_code) ? (
          <div
            style={{
              fontSize: '10.5px',
              fontStyle: 'italic',
              color: '#334155',
              lineHeight: 1.3,
              marginBottom: '4px',
            }}
          >
            {showUniv && settings.affiliated_university ? `Affiliated to ${settings.affiliated_university}` : ''}
            {showUniv && settings.affiliated_university && showCode && settings.institute_code ? ' | ' : ''}
            {showCode && settings.institute_code ? `College Code: [${settings.institute_code}]` : ''}
          </div>
        ) : null}

        {/* Department Name (Locked scope) */}
        {showDept && (
          <div
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#0f172a',
              letterSpacing: '0.3px',
              marginTop: '4px',
            }}
          >
            DEPARTMENT OF COMPUTER ENGINEERING
          </div>
        )}
        </div>
      </div>

      {/* Course, Degree, Subject Title & Semester (Centered across full width) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          marginBottom: '12px',
        }}
      >
        {/* Course / Degree */}
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
          {course}
        </div>

        {/* Subject Title */}
        <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>
          {subject}
        </div>

        {/* Academic Pattern & Semester */}
        <div style={{ fontSize: '11px', color: '#334155' }}>
          ({academicPattern}) ({semester})
        </div>
      </div>

      {/* Subcode, Time & Max Marks Row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '6px 12px',
          fontSize: '11.5px',
          fontWeight: 700,
          borderBottom: '1px solid #0f172a',
          paddingBottom: '6px',
          marginBottom: '8px',
        }}
      >
        <div>
          [{subjectCode}]&nbsp;&nbsp;&nbsp;&nbsp;Time : {duration}]
        </div>
        <div>
          [Max. Marks : {totalMarks}
        </div>
      </div>

      {/* Instructions Block */}
      <div style={{ fontSize: '10px', color: '#334155', marginBottom: '14px', lineHeight: 1.4 }}>
        <div style={{ fontWeight: 700, marginBottom: '2px' }}>Instructions to the candidates:</div>
        <ol style={{ margin: 0, paddingLeft: '18px' }}>
          <li>Answer Q1 or Q2, Q3 or Q4, Q5 or Q6, Q7 or Q8.</li>
          <li>Neat diagrams must be drawn wherever necessary.</li>
          <li>Figures to the right indicate full marks.</li>
          <li>Assume suitable data if necessary.</li>
        </ol>
      </div>

      {/* Institutional Security Footer Note */}
      <div
        style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: '8px',
          textAlign: 'center',
          fontSize: '9px',
          color: '#64748b',
        }}
      >
        {footerText}
      </div>
    </div>
  );
}
