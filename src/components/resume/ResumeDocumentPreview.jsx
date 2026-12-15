import React from 'react';

export default function ResumeDocumentPreview({ content = {}, titleNote = null }) {
  const heading = content.heading || {};
  const sectionTitles = content.sectionTitles || {};
  const order = Array.isArray(content.sectionOrder) && content.sectionOrder.length > 0
    ? content.sectionOrder
    : ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];

  const contactBits = [
    heading.location,
    heading.email,
    heading.phone,
    heading.linkedin,
    heading.github,
    heading.portfolio
  ].filter(v => v && v !== 'Not found in resume');

  const skillsObj = content.skills || {};
  const tplId = content.templateId || 'professional_ats';
  const isModern = tplId === 'modern_professional';
  const isTech = tplId === 'technical_fresher';
  const accentText = isModern ? 'text-teal-800' : isTech ? 'text-blue-800' : 'text-slate-900';
  const accentBorder = isModern ? 'border-teal-700' : isTech ? 'border-blue-700' : 'border-slate-300';
  const skillGroups = [
    ['Languages', skillsObj.languages],
    ['Frameworks & Libraries', skillsObj.frameworks],
    ['Databases', skillsObj.databases],
    ['Tools & Cloud', skillsObj.tools]
  ].filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
  const flatSkills = Array.isArray(skillsObj) ? skillsObj : (skillsObj.all || []);

  return (
    <div className={`bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 p-6 md:p-8 max-w-3xl mx-auto ${isModern ? 'font-serif' : 'font-sans'} ${isTech ? 'text-[12.5px]' : 'text-[13px]'} leading-relaxed`}>
      {titleNote && (
        <div className="mb-3 pb-2 border-b border-slate-200 text-[11px] font-mono text-slate-500 flex items-center justify-between">
          <span>{titleNote}</span>
          <span>{isModern ? 'Modern Professional' : isTech ? 'Technical / Fresher' : 'Professional ATS'}</span>
        </div>
      )}

      {/* Header */}
      <div className={`text-center border-b ${accentBorder} pb-3 mb-4`}>
        <h2 className={`text-xl font-bold tracking-tight ${accentText}`}>
          {heading.name && heading.name !== 'Not found in resume' ? heading.name : 'Candidate Resume'}
        </h2>
        {contactBits.length > 0 && (
          <p className="text-xs text-slate-600 mt-1 break-words">
            {contactBits.join('  |  ')}
          </p>
        )}
      </div>

      {/* Ordered Sections */}
      <div className="space-y-4">
        {order.map((secKey) => {
          if (secKey === 'summary' && content.summary && content.summary !== 'Not found in resume') {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.summary || 'Professional Summary'}
                </h3>
                <p className="text-xs text-slate-800">{content.summary}</p>
              </section>
            );
          }

          if (secKey === 'education' && Array.isArray(content.education) && content.education.length > 0) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.education || 'Education'}
                </h3>
                <div className="space-y-1.5">
                  {content.education.map((ed, idx) => (
                    <div key={ed.id || idx} className="text-xs">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{ed.institution || 'Institution'}</span>
                          {ed.degree && ed.degree !== 'Not found in resume' && (
                            <span className="text-slate-700"> — {ed.degree}</span>
                          )}
                          {ed.branch && !(ed.degree || '').includes(ed.branch) && (
                            <span className="text-slate-700"> ({ed.branch})</span>
                          )}
                          {ed.cgpa && (
                            <span className="text-slate-700 font-medium"> (CGPA: {ed.cgpa})</span>
                          )}
                        </div>
                        {ed.graduationDate && (
                          <span className="text-slate-600 font-medium">{ed.graduationDate}</span>
                        )}
                      </div>
                      {ed.additionalDetails && (
                        <div className="text-[11px] text-slate-600 mt-0.5">{ed.additionalDetails}</div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (secKey === 'skills' && (skillGroups.length > 0 || flatSkills.length > 0)) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.skills || 'Technical Skills'}
                </h3>
                {skillGroups.length > 0 ? (
                  <div className="space-y-0.5 text-xs">
                    {skillGroups.map(([label, arr]) => (
                      <div key={label}>
                        <span className="font-bold text-slate-900">{label}: </span>
                        <span className="text-slate-800">{arr.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-800">{flatSkills.join(', ')}</p>
                )}
              </section>
            );
          }

          if (secKey === 'experience' && Array.isArray(content.experience) && content.experience.length > 0) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.experience || 'Experience & Internships'}
                </h3>
                <div className="space-y-2.5">
                  {content.experience.map((exp, idx) => (
                    <div key={exp.id || idx}>
                      <div className="flex flex-wrap justify-between items-baseline text-xs">
                        <div className="font-bold text-slate-900">
                          {exp.role}{exp.company ? ` — ${exp.company}` : ''}
                        </div>
                        {exp.duration && <span className="text-slate-600 italic">{exp.duration}</span>}
                      </div>
                      <ul className="list-disc pl-5 mt-1 space-y-0.5 text-xs text-slate-800">
                        {(exp.bullets || []).filter(Boolean).map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (secKey === 'projects' && Array.isArray(content.projects) && content.projects.filter(p => !p.hidden).length > 0) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.projects || 'Projects'}
                </h3>
                <div className="space-y-2.5">
                  {content.projects.filter(p => !p.hidden).map((proj, idx) => {
                    const stackText = Array.isArray(proj.techStack) ? proj.techStack.join(', ') : (proj.techStack || '');
                    return (
                      <div key={proj.id || idx}>
                        <div className="flex flex-wrap justify-between items-baseline text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{proj.name}</span>
                            {stackText && <span className="text-slate-600"> | {stackText}</span>}
                            {proj.url && <span className="text-slate-500 font-mono text-[10px] ml-1.5">[{proj.url}]</span>}
                          </div>
                          {proj.duration && <span className="text-slate-600 italic">{proj.duration}</span>}
                        </div>
                        {proj.description && (
                          <p className="text-xs text-slate-700 mt-0.5">{proj.description}</p>
                        )}
                        <ul className="list-disc pl-5 mt-1 space-y-0.5 text-xs text-slate-800">
                          {(proj.bullets || []).filter(Boolean).map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (secKey === 'certifications' && Array.isArray(content.certifications) && content.certifications.length > 0) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.certifications || 'Certifications'}
                </h3>
                <ul className="list-disc pl-5 space-y-0.5 text-xs text-slate-800">
                  {content.certifications.filter(Boolean).map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </section>
            );
          }

          if (secKey === 'achievements' && Array.isArray(content.achievements) && content.achievements.length > 0) {
            return (
              <section key={secKey}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                  {sectionTitles.achievements || 'Achievements & Extracurricular Activities'}
                </h3>
                <ul className="list-disc pl-5 space-y-0.5 text-xs text-slate-800">
                  {content.achievements.filter(Boolean).map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </section>
            );
          }

          if (Array.isArray(content.customSections)) {
            const custom = content.customSections.find(s => s.id === secKey);
            if (custom && (custom.title || (custom.items && custom.items.length > 0))) {
              return (
                <section key={secKey}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                    {custom.title || 'Additional Section'}
                  </h3>
                  <ul className="list-disc pl-5 space-y-0.5 text-xs text-slate-800">
                    {(custom.items || []).filter(Boolean).map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </section>
              );
            }
          }

          return null;
        })}
      </div>
    </div>
  );
}
