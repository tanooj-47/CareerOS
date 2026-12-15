import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, Save, RefreshCw, Download, ExternalLink, CheckCircle2,
  Undo2, Redo2, ArrowUp, ArrowDown, Plus, Trash2, Sparkles, Ban,
  UserCheck, HelpCircle, AlertTriangle, History, Eye, Edit3
} from 'lucide-react';
import ResumeDocumentPreview from './ResumeDocumentPreview.jsx';

export default function TailoredResumeEditor({
  tailoredResume,
  versions = [],
  opportunity = null,
  onBack,
  onSaveTailored,
  onApplySuggestion,
  onReanalyze,
  onDownloadFormat,
  onConfirmSubmission,
  showToast
}) {
  const [editorContent, setEditorContent] = useState(() =>
    JSON.parse(JSON.stringify(tailoredResume.editorContent || {}))
  );
  const [lifecycleStatus, setLifecycleStatus] = useState(tailoredResume.lifecycleStatus || 'Editing');
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [subTab, setSubTab] = useState('editor'); // 'editor' | 'analysis' | 'versions'
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmDate, setConfirmDate] = useState(new Date().toISOString().split('T')[0]);
  const [confirmNotes, setConfirmNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync if user picks another tailored copy or server updates analysis/suggestions
  useEffect(() => {
    setEditorContent(JSON.parse(JSON.stringify(tailoredResume.editorContent || {})));
    setLifecycleStatus(tailoredResume.lifecycleStatus || 'Editing');
    setPast([]);
    setFuture([]);
  }, [tailoredResume.id, tailoredResume.currentVersion]);

  const commitChange = (updater) => {
    setPast(prev => [...prev.slice(-24), JSON.parse(JSON.stringify(editorContent))]);
    setFuture([]);
    setEditorContent(prev => {
      const cloned = JSON.parse(JSON.stringify(prev));
      return typeof updater === 'function' ? updater(cloned) : updater;
    });
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture(f => [JSON.parse(JSON.stringify(editorContent)), ...f]);
    setEditorContent(previous);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture(future.slice(1));
    setPast(p => [...p, JSON.parse(JSON.stringify(editorContent))]);
    setEditorContent(next);
  };

  const handleSaveClick = async () => {
    setSaving(true);
    await onSaveTailored(tailoredResume.id, {
      editorContent,
      lifecycleStatus,
      reanalyze: true
    });
    setSaving(false);
  };

  const handleDownload = async (format) => {
    setExportingFormat(format);
    try {
      // Save latest editor changes first so exported file matches latest editor content
      await onSaveTailored(tailoredResume.id, { editorContent, lifecycleStatus, reanalyze: false }, true);
      await onDownloadFormat(tailoredResume.id, format, `${tailoredResume.filename.replace(/\.[^/.]+$/, '')}.${format}`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Save latest edits right before freezing archive snapshot
      await onSaveTailored(tailoredResume.id, { editorContent, lifecycleStatus: 'Ready to Apply', reanalyze: true }, true);
      const ok = await onConfirmSubmission({
        tailoredResumeId: tailoredResume.id,
        opportunityId: tailoredResume.opportunityId,
        appliedDate: confirmDate,
        notes: confirmNotes
      });
      if (ok) {
        setShowConfirmModal(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const moveSection = (index, dir) => {
    commitChange((draft) => {
      const order = Array.isArray(draft.sectionOrder) ? [...draft.sectionOrder] : ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];
      const target = index + dir;
      if (target < 0 || target >= order.length) return draft;
      const [item] = order.splice(index, 1);
      order.splice(target, 0, item);
      draft.sectionOrder = order;
      return draft;
    });
  };

  const addCustomSection = () => {
    commitChange((draft) => {
      const id = `custom_${Date.now()}`;
      draft.customSections = [...(draft.customSections || []), { id, title: 'Coursework / Publications', items: [''] }];
      draft.sectionOrder = [...(draft.sectionOrder || []), id];
      return draft;
    });
  };

  const moveArrayItem = (arrayKey, index, dir) => {
    commitChange((draft) => {
      const arr = [...(draft[arrayKey] || [])];
      const target = index + dir;
      if (target < 0 || target >= arr.length) return draft;
      const [item] = arr.splice(index, 1);
      arr.splice(target, 0, item);
      draft[arrayKey] = arr;
      return draft;
    });
  };

  const jobAnalysis = tailoredResume.jobAnalysis || {};
  const eligStatus = jobAnalysis.eligibilityStatus || 'UNKNOWN';
  const employerUrl = opportunity?.actualApplicationUrl || tailoredResume.opportunitySnapshot?.actualApplicationUrl || null;
  const sectionOrder = Array.isArray(editorContent.sectionOrder)
    ? editorContent.sectionOrder
    : ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onBack}
              className="px-2.5 py-1 rounded-lg bg-[#161a26] border border-[#23293a] text-xs text-gray-300 hover:text-white flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
            <span className="text-xs font-bold text-brand-emerald uppercase">{tailoredResume.company}</span>
            <span className="text-xs text-gray-500">&bull;</span>
            <h2 className="text-sm md:text-base font-bold text-white">{tailoredResume.jobTitle}</h2>
          </div>
          <div className="text-[11px] text-gray-400 font-mono flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Working Copy: <strong className="text-gray-200">{tailoredResume.filename}</strong> (v{tailoredResume.currentVersion || 1})</span>
            <span>Source Original (Immutable): <strong className="text-gray-300">{tailoredResume.originalFilename}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lifecycleStatus}
            onChange={(e) => setLifecycleStatus(e.target.value)}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-2.5 py-1.5 text-xs text-white"
            title="Lifecycle Status"
          >
            {['Draft', 'Analyzed', 'Editing', 'Ready to Apply', 'Archived'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <button
            onClick={handleUndo}
            disabled={past.length === 0}
            className="p-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-300 hover:text-white disabled:opacity-30"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={future.length === 0}
            className="p-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-300 hover:text-white disabled:opacity-30"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            onClick={handleSaveClick}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save & Score'}</span>
          </button>

          <button
            onClick={() => handleDownload('pdf')}
            disabled={!!exportingFormat}
            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-xs text-gray-200 flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-brand-emerald" />
            <span>{exportingFormat === 'pdf' ? 'Exporting...' : 'PDF'}</span>
          </button>

          <button
            onClick={() => handleDownload('docx')}
            disabled={!!exportingFormat}
            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-xs text-gray-200 flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>{exportingFormat === 'docx' ? 'Exporting...' : 'DOCX'}</span>
          </button>

          {employerUrl && (
            <a
              href={employerUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => showToast && showToast('Opened employer application page. Return here to confirm submission once applied.')}
              className="px-3 py-1.5 rounded-lg bg-brand-indigo/20 border border-brand-indigo/40 hover:border-brand-indigo text-indigo-200 text-xs font-semibold flex items-center gap-1"
            >
              <span>Apply</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {tailoredResume.activeInWorkspace !== false && (
            <button
              onClick={() => setShowConfirmModal(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>I&apos;ve submitted this application</span>
            </button>
          )}
        </div>
      </div>

      {/* Independent Score + Eligibility Ribbon */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430] flex items-center justify-between">
          <div>
            <div className="text-[11px] text-gray-400 uppercase font-semibold">Job-Specific ATS Score</div>
            <div className="text-[10px] text-gray-500 mt-0.5">CareerOS estimate based on latest saved copy</div>
          </div>
          <div className="text-2xl font-bold font-mono text-brand-emerald">{tailoredResume.tailoredScore ?? 0}/100</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430] md:col-span-2 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-400 uppercase font-semibold">Mandatory Employer Eligibility</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono flex items-center gap-1 ${
                eligStatus === 'ELIGIBLE'
                  ? 'bg-emerald-950/60 text-brand-emerald border border-emerald-800/40'
                  : eligStatus === 'INELIGIBLE'
                    ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                    : 'bg-slate-800 text-sky-300 border border-slate-700'
              }`}>
                {eligStatus === 'ELIGIBLE' ? <UserCheck className="w-3 h-3" /> : eligStatus === 'INELIGIBLE' ? <Ban className="w-3 h-3" /> : <HelpCircle className="w-3 h-3" />}
                <span>{eligStatus}</span>
              </span>
            </div>
            <p className="text-xs text-gray-300">{jobAnalysis.eligibilityReason || 'Check employer posting for graduation batch and degree rules.'}</p>
          </div>
          <button
            onClick={() => onReanalyze(tailoredResume.id)}
            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-xs text-gray-300 hover:text-white flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-brand-emerald" />
            <span>Re-run Analysis</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation between Structured Editor, Job Tailoring Insights, Version History */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="bg-[#141824] p-1 rounded-lg border border-[#1f2430] flex items-center gap-1">
          <button
            onClick={() => setSubTab('editor')}
            className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${subTab === 'editor' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Resume Editor</span>
          </button>
          <button
            onClick={() => setSubTab('analysis')}
            className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${subTab === 'analysis' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <Sparkles className="w-3.5 h-3.5 text-brand-emerald" />
            <span>Job Match &amp; ATS ({(jobAnalysis.recommendations || []).length})</span>
          </button>
          <button
            onClick={() => setSubTab('compare')}
            className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${subTab === 'compare' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <Eye className="w-3.5 h-3.5 text-sky-400" />
            <span>Before &amp; After</span>
          </button>
          <button
            onClick={() => setSubTab('versions')}
            className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${subTab === 'versions' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Versions ({versions.length})</span>
          </button>
        </div>

        <button
          onClick={() => setShowMobilePreview(!showMobilePreview)}
          className="lg:hidden px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-xs text-white flex items-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5 text-brand-emerald" />
          <span>{showMobilePreview ? 'Show Editor' : 'Preview PDF Layout'}</span>
        </button>
      </div>

      {/* Split Workspace: Left Controls + Right Live Paper Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`lg:col-span-6 space-y-4 ${showMobilePreview ? 'hidden lg:block' : ''}`}>
          {subTab === 'editor' && (
            <div className="space-y-4">
              {/* Contact Heading */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Header &amp; Contact</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    ['name', 'Full Name'],
                    ['email', 'Email'],
                    ['phone', 'Phone'],
                    ['location', 'Location'],
                    ['github', 'GitHub'],
                    ['linkedin', 'LinkedIn'],
                    ['portfolio', 'Portfolio URL']
                  ].map(([field, label]) => (
                    <div key={field} className={field === 'portfolio' ? 'sm:col-span-2' : ''}>
                      <label className="text-[10px] text-gray-400 block mb-0.5">{label}</label>
                      <input
                        type="text"
                        value={editorContent.heading?.[field] || ''}
                        onChange={(e) => commitChange(d => {
                          d.heading = { ...(d.heading || {}), [field]: e.target.value };
                          return d;
                        })}
                        className="w-full bg-[#161a26] border border-[#23293a] rounded px-2.5 py-1.5 text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Document Template & Section Order Manager */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1f2430]">
                  <span className="font-bold text-white uppercase tracking-wider text-[11px]">Resume Template</span>
                  <select
                    value={editorContent.templateId || 'professional_ats'}
                    onChange={(e) => commitChange(d => { d.templateId = e.target.value; return d; })}
                    className="bg-[#161a26] border border-[#23293a] rounded px-2.5 py-1 text-white text-xs"
                  >
                    <option value="professional_ats">Professional ATS (Single-Column)</option>
                    <option value="modern_professional">Modern Professional (Serif Accent)</option>
                    <option value="technical_fresher">Technical / Fresher (Compact)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Section Layout Order</h3>
                  <button
                    onClick={addCustomSection}
                    className="px-2 py-1 rounded bg-[#161a26] border border-[#23293a] text-[11px] text-brand-emerald flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Custom Section
                  </button>
                </div>
                <div className="space-y-1.5">
                  {sectionOrder.map((secKey, idx) => {
                    const custom = (editorContent.customSections || []).find(c => c.id === secKey);
                    const label = custom ? custom.title : (editorContent.sectionTitles?.[secKey] || secKey);
                    return (
                      <div key={secKey} className="flex items-center justify-between bg-[#161a26] px-2.5 py-1.5 rounded border border-[#23293a]">
                        <span className="font-medium text-gray-200 capitalize">{label}</span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => moveSection(idx, -1)} disabled={idx === 0} className="p-1 text-gray-400 hover:text-white disabled:opacity-30"><ArrowUp className="w-3 h-3" /></button>
                          <button onClick={() => moveSection(idx, 1)} disabled={idx === sectionOrder.length - 1} className="p-1 text-gray-400 hover:text-white disabled:opacity-30"><ArrowDown className="w-3 h-3" /></button>
                          <button
                            onClick={() => commitChange(d => {
                              d.sectionOrder = sectionOrder.filter(k => k !== secKey);
                              return d;
                            })}
                            className="p-1 text-gray-500 hover:text-red-400"
                            title="Remove section from layout"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Summary */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2 text-xs">
                <label className="font-bold text-white uppercase tracking-wider text-[11px] block">
                  Professional Summary
                </label>
                <textarea
                  rows={3}
                  value={editorContent.summary === 'Not found in resume' ? '' : (editorContent.summary || '')}
                  placeholder="Concise summary grounded in your verified stack and target role..."
                  onChange={(e) => commitChange(d => { d.summary = e.target.value; return d; })}
                  className="w-full bg-[#161a26] border border-[#23293a] rounded p-2.5 text-white"
                />
              </div>

              {/* Technical Skills */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2.5 text-xs">
                <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Technical Skills (comma-separated)</h3>
                {[
                  ['languages', 'Languages'],
                  ['frameworks', 'Frameworks & Libraries'],
                  ['databases', 'Databases'],
                  ['tools', 'Tools & Cloud']
                ].map(([cat, label]) => {
                  const arr = editorContent.skills?.[cat] || [];
                  return (
                    <div key={cat}>
                      <label className="text-[10px] text-gray-400 block mb-0.5">{label}</label>
                      <input
                        type="text"
                        value={arr.join(', ')}
                        onChange={(e) => {
                          const list = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                          commitChange(d => {
                            const sk = typeof d.skills === 'object' && !Array.isArray(d.skills)
                              ? { ...d.skills }
                              : { languages: [], frameworks: [], databases: [], tools: [], all: [] };
                            sk[cat] = list;
                            sk.all = Array.from(new Set([
                              ...(sk.languages || []),
                              ...(sk.frameworks || []),
                              ...(sk.databases || []),
                              ...(sk.tools || [])
                            ]));
                            d.skills = sk;
                            return d;
                          });
                        }}
                        className="w-full bg-[#161a26] border border-[#23293a] rounded px-2.5 py-1.5 text-white font-mono text-[11px]"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Education Editor (Stable IDs + Per-Record Restore) */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Education</h3>
                  <button
                    onClick={() => commitChange(d => {
                      d.education = [...(d.education || []), { id: `edu_${Date.now()}`, institution: '', degree: '', branch: '', graduationDate: '', cgpa: '', additionalDetails: '' }];
                      return d;
                    })}
                    className="text-[11px] text-brand-emerald flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Education
                  </button>
                </div>
                {(editorContent.education || []).map((ed, idx) => {
                  const recId = ed.id || `idx_${idx}`;
                  const origEd = (tailoredResume.originalContentSnapshot?.education || []).find((o, oi) => (o.id ? o.id === ed.id : oi === idx));
                  const updateEdu = (field, val) => commitChange(d => {
                    const target = d.education.find((item, i) => (item.id ? item.id === recId : i === idx));
                    if (target) target[field] = val;
                    return d;
                  });
                  return (
                    <div key={recId} className="p-3 rounded-lg bg-[#161a26] border border-[#23293a] space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-gray-400 font-mono">
                          Entry #{idx + 1} {ed.needsReview ? '• Needs Review' : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          {origEd && (
                            <button
                              type="button"
                              onClick={() => commitChange(d => {
                                const pos = d.education.findIndex((item, i) => (item.id ? item.id === recId : i === idx));
                                if (pos >= 0) d.education[pos] = JSON.parse(JSON.stringify(origEd));
                                return d;
                              })}
                              className="text-[10px] text-amber-300 hover:underline"
                            >
                              Restore Original
                            </button>
                          )}
                          <button
                            onClick={() => commitChange(d => {
                              d.education = d.education.filter((item, i) => (item.id ? item.id !== recId : i !== idx));
                              return d;
                            })}
                            className="text-gray-500 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input placeholder="Institution" value={ed.institution || ''} onChange={(e) => updateEdu('institution', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="Degree" value={ed.degree || ''} onChange={(e) => updateEdu('degree', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="Branch / Major" value={ed.branch || ''} onChange={(e) => updateEdu('branch', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="Graduation Date" value={ed.graduationDate || ''} onChange={(e) => updateEdu('graduationDate', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="CGPA" value={ed.cgpa || ''} onChange={(e) => updateEdu('cgpa', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="Additional Details / Coursework" value={ed.additionalDetails || ''} onChange={(e) => updateEdu('additionalDetails', e.target.value)} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Experience Editor */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Experience &amp; Internships</h3>
                  <button
                    onClick={() => commitChange(d => {
                      d.experience = [...(d.experience || []), { id: `exp_${Date.now()}`, role: '', company: '', duration: '', bullets: [''] }];
                      return d;
                    })}
                    className="text-[11px] text-brand-emerald flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Experience
                  </button>
                </div>
                {(editorContent.experience || []).map((exp, idx) => (
                  <div key={exp.id || idx} className="p-3 rounded-lg bg-[#161a26] border border-[#23293a] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-gray-400 font-mono">Role #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => moveArrayItem('experience', idx, -1)} disabled={idx === 0} className="p-0.5 text-gray-400 hover:text-white disabled:opacity-30"><ArrowUp className="w-3 h-3" /></button>
                        <button onClick={() => moveArrayItem('experience', idx, 1)} disabled={idx === (editorContent.experience || []).length - 1} className="p-0.5 text-gray-400 hover:text-white disabled:opacity-30"><ArrowDown className="w-3 h-3" /></button>
                        <button onClick={() => commitChange(d => { d.experience = d.experience.filter((_, i) => i !== idx); return d; })} className="p-0.5 text-gray-500 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input placeholder="Role" value={exp.role || ''} onChange={(e) => commitChange(d => { d.experience[idx].role = e.target.value; return d; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                      <input placeholder="Company" value={exp.company || ''} onChange={(e) => commitChange(d => { d.experience[idx].company = e.target.value; return d; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                      <input placeholder="Duration" value={exp.duration || ''} onChange={(e) => commitChange(d => { d.experience[idx].duration = e.target.value; return d; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                    </div>
                    <div className="space-y-1.5">
                      {(exp.bullets || []).map((b, bi) => (
                        <div key={bi} className="flex gap-1.5">
                          <input
                            value={b}
                            onChange={(e) => commitChange(d => { d.experience[idx].bullets[bi] = e.target.value; return d; })}
                            className="flex-1 bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white"
                          />
                          <button onClick={() => commitChange(d => { d.experience[idx].bullets = d.experience[idx].bullets.filter((_, j) => j !== bi); return d; })} className="text-gray-500 hover:text-red-400 px-1"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      ))}
                      <button onClick={() => commitChange(d => { d.experience[idx].bullets = [...(d.experience[idx].bullets || []), '']; return d; })} className="text-[11px] text-sky-400">+ Add Bullet</button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Projects Editor (Stable IDs + Visibility + Per-Record Restore) */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Projects (Reorder or Toggle Relevance)</h3>
                  <button
                    onClick={() => commitChange(d => {
                      d.projects = [...(d.projects || []), { id: `proj_${Date.now()}`, name: '', description: '', techStack: [], duration: '', url: '', bullets: [''] }];
                      return d;
                    })}
                    className="text-[11px] text-brand-emerald flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Project
                  </button>
                </div>
                {(editorContent.projects || []).map((proj, idx) => {
                  const recId = proj.id || `idx_${idx}`;
                  const origProj = (tailoredResume.originalContentSnapshot?.projects || []).find((o, oi) => (o.id ? o.id === proj.id : oi === idx));
                  const updateProj = (updater) => commitChange(d => {
                    const target = d.projects.find((item, i) => (item.id ? item.id === recId : i === idx));
                    if (target) updater(target);
                    return d;
                  });
                  return (
                    <div key={recId} className={`p-3 rounded-lg bg-[#161a26] border border-[#23293a] space-y-2 ${proj.hidden ? 'opacity-50' : ''}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-gray-400 font-mono">
                          Project #{idx + 1} {proj.hidden ? '(Excluded from Export)' : ''}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateProj(t => { t.hidden = !t.hidden; })}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[#0e111a] border border-[#23293a] text-gray-300"
                          >
                            {proj.hidden ? 'Include' : 'Hide'}
                          </button>
                          {origProj && (
                            <button
                              type="button"
                              onClick={() => commitChange(d => {
                                const pos = d.projects.findIndex((item, i) => (item.id ? item.id === recId : i === idx));
                                if (pos >= 0) d.projects[pos] = JSON.parse(JSON.stringify(origProj));
                                return d;
                              })}
                              className="text-[10px] text-amber-300 hover:underline"
                            >
                              Restore Original
                            </button>
                          )}
                          <button onClick={() => moveArrayItem('projects', idx, -1)} disabled={idx === 0} className="p-0.5 text-gray-400 hover:text-white disabled:opacity-30" title="Move Up"><ArrowUp className="w-3 h-3" /></button>
                          <button onClick={() => moveArrayItem('projects', idx, 1)} disabled={idx === (editorContent.projects || []).length - 1} className="p-0.5 text-gray-400 hover:text-white disabled:opacity-30" title="Move Down"><ArrowDown className="w-3 h-3" /></button>
                          <button onClick={() => commitChange(d => { d.projects = d.projects.filter((item, i) => (item.id ? item.id !== recId : i !== idx)); return d; })} className="p-0.5 text-gray-500 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input placeholder="Project Title" value={proj.name || ''} onChange={(e) => updateProj(t => { t.name = e.target.value; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input
                          placeholder="Tech Stack (comma-separated)"
                          value={Array.isArray(proj.techStack) ? proj.techStack.join(', ') : (proj.techStack || '')}
                          onChange={(e) => updateProj(t => { t.techStack = e.target.value.split(',').map(s => s.trim()).filter(Boolean); })}
                          className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white"
                        />
                        <input placeholder="Duration" value={proj.duration || ''} onChange={(e) => updateProj(t => { t.duration = e.target.value; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <input placeholder="GitHub / Live URL" value={proj.url || ''} onChange={(e) => updateProj(t => { t.url = e.target.value; })} className="bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white" />
                      </div>
                      <input
                        placeholder="Short Project Description (optional)"
                        value={proj.description || ''}
                        onChange={(e) => updateProj(t => { t.description = e.target.value; })}
                        className="w-full bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white"
                      />
                      <div className="space-y-1.5">
                        {(proj.bullets || []).map((b, bi) => (
                          <div key={bi} className="flex gap-1.5">
                            <input
                              value={b}
                              onChange={(e) => updateProj(t => { t.bullets[bi] = e.target.value; })}
                              className="flex-1 bg-[#0e111a] border border-[#23293a] rounded px-2 py-1 text-white"
                            />
                            <button onClick={() => updateProj(t => { t.bullets = t.bullets.filter((_, j) => j !== bi); })} className="text-gray-500 hover:text-red-400 px-1"><Trash2 className="w-3 h-3" /></button>
                          </div>
                        ))}
                        <button onClick={() => updateProj(t => { t.bullets = [...(t.bullets || []), '']; })} className="text-[11px] text-sky-400">+ Add Bullet</button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Certifications, Achievements & Custom Sections */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                {[
                  ['certifications', 'Certifications'],
                  ['achievements', 'Achievements & Extracurricular Activities']
                ].map(([key, label]) => (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white uppercase tracking-wider text-[11px]">{label}</span>
                      <button onClick={() => commitChange(d => { d[key] = [...(d[key] || []), '']; return d; })} className="text-[11px] text-brand-emerald">+ Add Item</button>
                    </div>
                    {(editorContent[key] || []).map((val, idx) => (
                      <div key={idx} className="flex gap-1.5">
                        <input value={val} onChange={(e) => commitChange(d => { d[key][idx] = e.target.value; return d; })} className="flex-1 bg-[#161a26] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <button onClick={() => commitChange(d => { d[key] = d[key].filter((_, i) => i !== idx); return d; })} className="text-gray-500 hover:text-red-400 px-1"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                ))}

                {(editorContent.customSections || []).map((custom, cIdx) => (
                  <div key={custom.id} className="pt-2 border-t border-[#1f2430] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={custom.title}
                        onChange={(e) => commitChange(d => { d.customSections[cIdx].title = e.target.value; return d; })}
                        className="font-bold bg-[#161a26] border border-[#23293a] rounded px-2 py-1 text-white"
                      />
                      <button onClick={() => commitChange(d => { d.customSections[cIdx].items = [...(d.customSections[cIdx].items || []), '']; return d; })} className="text-[11px] text-brand-emerald">+ Add Line</button>
                    </div>
                    {(custom.items || []).map((item, iIdx) => (
                      <div key={iIdx} className="flex gap-1.5">
                        <input value={item} onChange={(e) => commitChange(d => { d.customSections[cIdx].items[iIdx] = e.target.value; return d; })} className="flex-1 bg-[#161a26] border border-[#23293a] rounded px-2 py-1 text-white" />
                        <button onClick={() => commitChange(d => { d.customSections[cIdx].items = d.customSections[cIdx].items.filter((_, j) => j !== iIdx); return d; })} className="text-gray-500 hover:text-red-400 px-1"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'analysis' && (
            <div className="space-y-4">
              {/* CareerOS Estimated ATS Compatibility Score Comparison (8 Dimensions) */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">
                      {jobAnalysis.scoreLabel || 'CareerOS Estimated ATS Compatibility Score'}
                    </h3>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {jobAnalysis.assessmentDisclaimer || 'Estimated compatibility based on demonstrated evidence (not an actual employer ATS score).'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="px-2 py-1 rounded bg-[#161a26] border border-[#242c40] text-gray-300">
                      Original: {tailoredResume.originalScore ?? jobAnalysis.tailoredScore ?? 0}/100
                    </span>
                    <span className="px-2 py-1 rounded bg-brand-emerald/15 border border-brand-emerald/40 text-brand-emerald font-bold">
                      Tailored: {jobAnalysis.tailoredScore ?? tailoredResume.tailoredScore ?? 0}/100
                      {typeof tailoredResume.scoreDelta === 'number' && tailoredResume.scoreDelta !== 0 && (
                        <span> ({tailoredResume.scoreDelta > 0 ? `+${tailoredResume.scoreDelta}` : tailoredResume.scoreDelta})</span>
                      )}
                    </span>
                  </div>
                </div>

                {jobAnalysis.scoreBreakdown && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {Object.entries(jobAnalysis.scoreBreakdown).map(([key, item]) => (
                      <div key={key} className="p-2 rounded bg-[#0d1018] border border-[#1c2233]">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-gray-200 font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                          <span className="font-mono text-brand-emerald">{item.score}/{item.max}</span>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">{item.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}

                {(jobAnalysis.poorlyDescribedSkills || []).length > 0 && (
                  <div className="p-2.5 rounded bg-amber-950/20 border border-amber-500/30 text-[11px] text-amber-200">
                    <strong>Present in Skills but lacking bullet evidence:</strong> {jobAnalysis.poorlyDescribedSkills.join(', ')}
                  </div>
                )}

                {Array.isArray(jobAnalysis.requirementEvidenceMap) && jobAnalysis.requirementEvidenceMap.length > 0 && (
                  <div className="pt-2 border-t border-[#1f2430] space-y-1.5">
                    <div className="text-[11px] font-semibold text-white">Requirement-to-Evidence Mapping</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px] text-left border-collapse">
                        <thead>
                          <tr className="text-gray-400 border-b border-[#1f2430]">
                            <th className="py-1 pr-2">Requirement</th>
                            <th className="py-1 pr-2">Evidence</th>
                            <th className="py-1 pr-2">Location</th>
                            <th className="py-1">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {jobAnalysis.requirementEvidenceMap.slice(0, 10).map((row, ri) => (
                            <tr key={ri} className="border-b border-[#181d2b] text-gray-300">
                              <td className="py-1 pr-2 font-medium text-white">{row.requirement}</td>
                              <td className="py-1 pr-2">{row.evidence}</td>
                              <td className="py-1 pr-2 text-gray-400">{row.location}</td>
                              <td className="py-1 font-mono text-brand-emerald">{row.action}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Matched vs Missing Required/Preferred/Unverified */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Job Keyword &amp; Skill Alignment</h3>
                <div>
                  <span className="text-[11px] text-brand-emerald font-semibold block mb-1">Matched Skills ({(jobAnalysis.matchedSkills || []).length})</span>
                  <div className="flex flex-wrap gap-1">
                    {(jobAnalysis.matchedSkills || []).length > 0 ? jobAnalysis.matchedSkills.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-mono text-[10px]">✓ {s}</span>
                    )) : <span className="text-gray-400">No direct keyword overlaps extracted.</span>}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-amber-300 font-semibold block mb-1">Missing Required Skills ({(jobAnalysis.missingRequiredSkills || []).length})</span>
                  <div className="flex flex-wrap gap-1">
                    {(jobAnalysis.missingRequiredSkills || []).length > 0 ? jobAnalysis.missingRequiredSkills.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-mono text-[10px]">! {s}</span>
                    )) : <span className="text-gray-400">No missing required skills detected.</span>}
                  </div>
                </div>
                {(jobAnalysis.missingPreferredSkills || []).length > 0 && (
                  <div>
                    <span className="text-[11px] text-sky-300 font-semibold block mb-1">Missing Preferred Skills</span>
                    <div className="flex flex-wrap gap-1">
                      {jobAnalysis.missingPreferredSkills.map((s, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/30 font-mono text-[10px]">+ {s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {(jobAnalysis.unverifiedSkillGaps || []).length > 0 && (
                  <div className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-800/30 text-[11px] text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>Unverified gaps (absent from both resume &amp; CareerOS profile): <strong className="font-mono">{jobAnalysis.unverifiedSkillGaps.join(', ')}</strong>. CareerOS never invents skills.</span>
                  </div>
                )}
              </div>

              {/* Relevant Projects & Unrelated Content */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2 text-xs">
                <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Section Relevance &amp; Education Alignment</h3>
                <div className="text-[11px] text-gray-300">
                  Education Alignment: <strong>{jobAnalysis.educationAlignment?.resumeDegree}</strong> ({jobAnalysis.educationAlignment?.resumeGraduationDate})
                </div>
                {(jobAnalysis.relevantProjects || []).length > 0 && (
                  <div className="text-[11px] text-gray-300">
                    Top Aligned Projects: {jobAnalysis.relevantProjects.map(p => `${p.title} (${p.matchedTerms.join(', ')})`).join(' | ')}
                  </div>
                )}
                {(jobAnalysis.weakOrUnrelatedContent || []).length > 0 && (
                  <div className="text-[11px] text-gray-400">
                    Low-overlap entries to consider condensing: {jobAnalysis.weakOrUnrelatedContent.map(w => `${w.section}: ${w.title}`).join(' | ')}
                  </div>
                )}
              </div>

              {/* Before/After Approved Suggestions */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
                <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Before-and-After Tailoring Suggestions</h3>
                {(jobAnalysis.recommendations || []).map((rec) => (
                  <div key={rec.id} className="p-3 rounded-lg bg-[#161a26] border border-[#23293a] space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-white">{rec.title}</div>
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#0e111a] text-brand-emerald border border-brand-emerald/20">{rec.priority}</span>
                    </div>
                    <p className="text-[11px] text-gray-400">{rec.reason}</p>
                    {rec.beforeExample && (
                      <div className="grid grid-cols-1 gap-1.5 text-[11px] font-mono">
                        <div className="p-2 rounded bg-rose-950/20 border border-rose-900/30 text-rose-200">
                          <span className="text-[10px] text-rose-400 block">Before:</span>
                          {rec.beforeExample}
                        </div>
                        <div className="p-2 rounded bg-emerald-950/20 border border-emerald-900/30 text-emerald-200">
                          <span className="text-[10px] text-brand-emerald block">After (Proposed):</span>
                          {rec.afterSuggestion}
                        </div>
                      </div>
                    )}
                    {rec.canAutoApply && (
                      <button
                        onClick={() => onApplySuggestion(tailoredResume.id, rec)}
                        className="px-3 py-1 rounded bg-brand-emerald text-black font-semibold text-[11px] hover:bg-emerald-400"
                      >
                        Approve &amp; Apply to Working Copy
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'compare' && (() => {
            const orig = tailoredResume.originalContentSnapshot || {};
            const origSkills = Array.isArray(orig.skills) ? orig.skills : (orig.skills?.all || []);
            const currSkills = Array.isArray(editorContent.skills) ? editorContent.skills : (editorContent.skills?.all || []);
            const addedSkills = currSkills.filter(s => !origSkills.some(o => o.toLowerCase() === s.toLowerCase()));
            const removedSkills = origSkills.filter(o => !currSkills.some(s => s.toLowerCase() === o.toLowerCase()));

            const restoreSection = (sectionKey) => {
              if (!orig || orig[sectionKey] === undefined) {
                showToast?.('Original snapshot unavailable for this section.');
                return;
              }
              commitChange(draft => {
                draft[sectionKey] = JSON.parse(JSON.stringify(orig[sectionKey]));
                return draft;
              });
              showToast?.(`Restored original ${sectionKey} section.`);
            };

            return (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Before &amp; After Side-by-Side Comparison</h3>
                    <span className="text-[10px] text-gray-400">Original vs Tailored Working Copy</span>
                  </div>

                  {/* Summary Diff + Restore */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-300">Professional Summary</span>
                      <button type="button" onClick={() => restoreSection('summary')} className="text-[10px] text-amber-300 hover:underline">
                        Restore Original Summary
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded bg-rose-950/15 border border-rose-900/30 text-gray-300">
                        <div className="text-[10px] text-rose-400 font-semibold mb-1">Original</div>
                        {orig.summary || 'Not present'}
                      </div>
                      <div className="p-2.5 rounded bg-emerald-950/15 border border-emerald-900/30 text-gray-200">
                        <div className="text-[10px] text-brand-emerald font-semibold mb-1">Tailored</div>
                        {editorContent.summary || 'Not present'}
                      </div>
                    </div>
                  </div>

                  {/* Skills Diff + Restore */}
                  <div className="space-y-1.5 pt-2 border-t border-[#1f2430]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-300">Skills Changes</span>
                      <button type="button" onClick={() => restoreSection('skills')} className="text-[10px] text-amber-300 hover:underline">
                        Restore Original Skills
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {addedSkills.map((s, i) => (
                        <span key={`add-${i}`} className="px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-mono text-[10px]">
                          + {s}
                        </span>
                      ))}
                      {removedSkills.map((s, i) => (
                        <span key={`rem-${i}`} className="px-2 py-0.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 line-through font-mono text-[10px]">
                          - {s}
                        </span>
                      ))}
                      {addedSkills.length === 0 && removedSkills.length === 0 && (
                        <span className="text-gray-400 text-[11px]">No skills added or removed yet (reordering preserves all verified skills).</span>
                      )}
                    </div>
                  </div>

                  {/* Projects & Experience Restore */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1f2430]">
                    <button type="button" onClick={() => restoreSection('projects')} className="px-2.5 py-1 rounded bg-[#161a26] border border-[#242c40] text-amber-300 text-[11px]">
                      Restore Original Projects Order &amp; Bullets
                    </button>
                    <button type="button" onClick={() => restoreSection('experience')} className="px-2.5 py-1 rounded bg-[#161a26] border border-[#242c40] text-amber-300 text-[11px]">
                      Restore Original Experience
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {subTab === 'versions' && (
            <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2.5 text-xs">
              <h3 className="font-bold text-white uppercase tracking-wider text-[11px]">Working Copy Version History</h3>
              {versions.length === 0 ? (
                <p className="text-gray-400">No version snapshots recorded yet.</p>
              ) : (
                versions.map(v => (
                  <div key={v.id} className="p-3 rounded-lg bg-[#161a26] border border-[#23293a] flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-white">Version v{v.versionNumber} — ATS {v.atsScore}/100</div>
                      <div className="text-[11px] text-gray-400">{v.note}</div>
                      <div className="text-[10px] text-gray-500 font-mono mt-0.5">{new Date(v.createdAt).toLocaleString()}</div>
                    </div>
                    <button
                      onClick={() => {
                        commitChange(JSON.parse(JSON.stringify(v.contentSnapshot)));
                        showToast && showToast(`Loaded v${v.versionNumber} into editor. Click Save & Score to commit.`);
                      }}
                      className="px-2.5 py-1 rounded bg-[#0e111a] border border-[#23293a] text-[11px] text-brand-emerald hover:border-brand-emerald shrink-0"
                    >
                      Restore v{v.versionNumber}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Live Document Preview Column */}
        <div className={`lg:col-span-6 ${showMobilePreview ? '' : 'hidden lg:block'}`}>
          <div className="sticky top-6">
            <ResumeDocumentPreview
              content={editorContent}
              titleNote={`${tailoredResume.filename} (Working Copy v${tailoredResume.currentVersion || 1})`}
            />
          </div>
        </div>
      </div>

      {/* Submission Confirmation Modal ("I've submitted this application") */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleConfirmSubmit} className="w-full max-w-md bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 space-y-4 shadow-2xl text-xs">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-brand-emerald" />
              <span>Confirm Submitted Application</span>
            </h3>
            <p className="text-gray-300 leading-relaxed">
              This confirms you actually submitted your application on <strong className="text-white">{tailoredResume.company}</strong>&apos;s portal. CareerOS will freeze an immutable snapshot of <strong className="text-brand-emerald font-mono">{tailoredResume.filename} (v{tailoredResume.currentVersion || 1})</strong>, mark the application <strong className="text-white">Applied</strong>, and move this working copy to <strong className="text-white">Applied Jobs</strong>. Your original resume remains untouched in Resume Library.
            </p>
            <div>
              <label className="text-gray-400 block mb-1">Application Submission Date</label>
              <input
                type="date"
                required
                value={confirmDate}
                onChange={(e) => setConfirmDate(e.target.value)}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Submission Notes (Optional)</label>
              <textarea
                rows={2}
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
                placeholder="Confirmation ID, referral used, portal details..."
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#1f2430]">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#141824] text-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50"
              >
                {submitting ? 'Archiving Snapshot...' : 'Confirm & Archive Submitted Resume'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
