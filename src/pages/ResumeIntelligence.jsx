import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, Upload, Sparkles, CheckCircle2, AlertCircle, Copy, Check, Download,
  Layers, ShieldCheck, ArrowRight, Trash2, Edit3, Eye, Star, Lock, Briefcase,
  Search, ExternalLink, RefreshCw, X, AlertTriangle, Plus
} from 'lucide-react';
import ResumeDocumentPreview from '../components/resume/ResumeDocumentPreview.jsx';
import TailoredResumeEditor from '../components/resume/TailoredResumeEditor.jsx';

export default function ResumeIntelligence({
  resumes = [],
  tailoredResumes = [],
  jobs = [],
  internships = [],
  templates = [],
  roleTaxonomy = [],
  activeTargetRole = 'Software Development Engineer (SDE)',
  initialSubTab = 'library',
  pendingTailorOpportunity = null,
  onClearPendingOpportunity,
  onUploadFileOrText,
  onRefreshResumeData,
  onConfirmSubmission,
  showToast
}) {
  const [activeSubTab, setActiveSubTab] = useState(initialSubTab || 'library'); // 'library' | 'analyzer' | 'tailoring' | 'templates'
  const [selectedOriginalId, setSelectedOriginalId] = useState(null);
  const [selectedRole, setSelectedRole] = useState(activeTargetRole || 'Software Development Engineer (SDE)');
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [setAsDefaultUpload, setSetAsDefaultUpload] = useState(true);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [manualFilename, setManualFilename] = useState('Pasted_Resume.txt');

  // Rename / Edit Extracted Overrides state
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [editingExtracted, setEditingExtracted] = useState(false);
  const [overrideForm, setOverrideForm] = useState({});
  const [previewOriginalModal, setPreviewOriginalModal] = useState(null);

  // Tailoring Studio & Wizard state
  const [jdInputMode, setJdInputMode] = useState('orbit_job'); // 'orbit_job' | 'paste_jd' | 'job_url' | 'upload_jd'
  const [selectedJobId, setSelectedJobId] = useState('');
  const [jobSearchTerm, setJobSearchTerm] = useState('');
  const [customJdTitle, setCustomJdTitle] = useState('');
  const [customJdCompany, setCustomJdCompany] = useState('');
  const [customJdText, setCustomJdText] = useState('');
  const [customJdUrl, setCustomJdUrl] = useState('');
  const [extractingJd, setExtractingJd] = useState(false);
  const [jdExtractNotice, setJdExtractNotice] = useState(null);
  const [wizardSourceId, setWizardSourceId] = useState('');
  const [wizardFormat, setWizardFormat] = useState('pdf');
  const [creatingTailored, setCreatingTailored] = useState(false);
  const [activeTailoredId, setActiveTailoredId] = useState(null);
  const [activeTailoredVersions, setActiveTailoredVersions] = useState([]);
  const [activeTailoredOpp, setActiveTailoredOpp] = useState(null);
  const [previewTailoredModal, setPreviewTailoredModal] = useState(null);

  // Confirm Submission modal directly from Workspace card
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmDate, setConfirmDate] = useState(new Date().toISOString().split('T')[0]);
  const [confirmNotes, setConfirmNotes] = useState('');

  // Templates state
  const [selectedTemplate, setSelectedTemplate] = useState(templates[0] || null);
  const [copiedTpl, setCopiedTpl] = useState(false);

  const allOpportunities = useMemo(() => {
    const merged = [...internships, ...jobs];
    if (pendingTailorOpportunity && !merged.some(o => o.id === pendingTailorOpportunity.id)) {
      merged.unshift(pendingTailorOpportunity);
    }
    return merged;
  }, [jobs, internships, pendingTailorOpportunity]);

  const selectedOriginal = useMemo(() => {
    if (selectedOriginalId) {
      const found = resumes.find(r => r.id === selectedOriginalId);
      if (found) return found;
    }
    return resumes.find(r => r.isDefault) || resumes[0] || null;
  }, [resumes, selectedOriginalId]);

  const activeWorkspaceCopies = useMemo(() => {
    return tailoredResumes.filter(t => t.activeInWorkspace !== false && t.lifecycleStatus !== 'Applied' && t.lifecycleStatus !== 'Archived');
  }, [tailoredResumes]);

  const activeTailoredRecord = useMemo(() => {
    return tailoredResumes.find(t => t.id === activeTailoredId) || null;
  }, [tailoredResumes, activeTailoredId]);

  // React to navigation from Jobs / Internships / DetailDrawer ("Create Tailored Resume")
  useEffect(() => {
    if (pendingTailorOpportunity) {
      setActiveSubTab('tailoring');
      setSelectedJobId(pendingTailorOpportunity.id);
      setActiveTailoredId(null);
    }
  }, [pendingTailorOpportunity]);

  // Sync wizard source resume cleanly
  useEffect(() => {
    if (!wizardSourceId && selectedOriginal) {
      setWizardSourceId(selectedOriginal.id);
    }
  }, [selectedOriginal, wizardSourceId]);

  useEffect(() => {
    if (!selectedTemplate && templates.length > 0) setSelectedTemplate(templates[0]);
  }, [templates, selectedTemplate]);

  const rolesList = roleTaxonomy.length > 0 ? roleTaxonomy : [
    'Software Development Engineer (SDE)',
    'Software Engineer',
    'Backend Developer',
    'Full-Stack Developer',
    'AI/ML Engineer'
  ];

  // File Upload (PDF / DOCX / TXT)
  const handleFileChange = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadProgressText(`Uploading and parsing ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append('resumeFile', file);
      formData.append('targetRole', selectedRole);
      formData.append('setAsDefault', String(setAsDefaultUpload));

      const res = await fetch('/api/resume/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        showToast && showToast(data.error || 'Failed to upload resume');
      } else {
        if (data.parsingStatus === 'FAILED') {
          showToast && showToast(`Uploaded with warning: ${data.warning}`);
        } else {
          showToast && showToast(`Uploaded "${data.resume.filename}" cleanly (Estimated ATS: ${data.resume.atsScore}/100).`);
        }
        if (data.resume?.id) setSelectedOriginalId(data.resume.id);
        await onRefreshResumeData();
      }
    } catch (e) {
      showToast && showToast('Upload failed: ' + e.message);
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const handleUploadTextSubmit = async () => {
    if (!resumeText.trim()) return;
    setUploading(true);
    setUploadProgressText('Parsing resume text and scoring ATS compatibility...');
    try {
      const data = await onUploadFileOrText({
        resumeText,
        filename: manualFilename || 'Manual_Resume.txt',
        targetRole: selectedRole,
        setAsDefault: setAsDefaultUpload
      });
      if (data?.resume?.id) setSelectedOriginalId(data.resume.id);
      setResumeText('');
      setShowPasteBox(false);
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const handleReplaceOriginalFile = async (origId, file) => {
    if (!file) return;
    setUploading(true);
    setUploadProgressText(`Uploading updated original file for ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append('resumeFile', file);
      formData.append('targetRole', selectedOriginal?.targetRole || selectedRole);
      const res = await fetch(`/api/resume/originals/${origId}/replace`, { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) showToast && showToast(data.error || 'Failed to update original');
      else {
        showToast && showToast(`Updated original source to "${data.resume.filename}" (${data.resume.version}). Existing tailored copies remain independent.`);
        await onRefreshResumeData();
      }
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const handlePatchOriginal = async (origId, payload, msg) => {
    const res = await fetch(`/api/resume/originals/${origId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      showToast && showToast(data.error || 'Failed to update resume metadata');
      return;
    }
    showToast && showToast(msg || 'Updated original resume settings.');
    await onRefreshResumeData();
  };

  const handleDeleteOriginal = async (orig) => {
    if (!window.confirm(`Permanently delete original resume "${orig.filename}" from Resume Library? Submitted application archives will remain preserved.`)) {
      return;
    }
    const res = await fetch(`/api/resume/originals/${orig.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast && showToast(`Deleted original "${orig.filename}".`);
      await onRefreshResumeData();
    }
  };

  const handleAnalyzeOriginal = async (origId, role) => {
    const res = await fetch(`/api/resume/originals/${origId}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetRole: role })
    });
    const data = await res.json();
    if (res.ok) {
      showToast && showToast(`Updated estimated ATS assessment: ${data.analysis.overallScore}/100 for ${role}.`);
      await onRefreshResumeData();
    }
  };

  const handleOpenExtractedCorrections = (orig) => {
    const sig = orig.parsedContent?.extractedSignals || {};
    const ov = orig.manualOverrides || {};
    setOverrideForm({
      name: ov.name || (sig.name !== 'Not found in resume' ? sig.name : ''),
      email: ov.email || (sig.email !== 'Not found in resume' ? sig.email : ''),
      phone: ov.phone || (sig.phone !== 'Not found in resume' ? sig.phone : ''),
      degree: ov.degree || (sig.degree !== 'Not found in resume' ? sig.degree : ''),
      institution: ov.institution || (sig.institution !== 'Not found in resume' ? sig.institution : ''),
      graduationDate: ov.graduationDate || (sig.graduationDate !== 'Not found in resume' ? sig.graduationDate : ''),
      cgpa: ov.cgpa || (sig.cgpa !== 'Not found in resume' ? sig.cgpa : ''),
      summary: ov.summary !== undefined ? ov.summary : (orig.parsedContent?.summary !== 'Not found in resume' ? orig.parsedContent?.summary : ''),
      skillsCsv: (Array.isArray(ov.skills) ? ov.skills : (orig.skillsExtracted || [])).join(', ')
    });
    setEditingExtracted(true);
  };

  const handleSaveExtractedCorrections = async (e) => {
    e.preventDefault();
    if (!selectedOriginal) return;
    const skills = overrideForm.skillsCsv.split(',').map(s => s.trim()).filter(Boolean);
    await handlePatchOriginal(selectedOriginal.id, {
      manualOverrides: {
        name: overrideForm.name,
        email: overrideForm.email,
        phone: overrideForm.phone,
        degree: overrideForm.degree,
        institution: overrideForm.institution,
        graduationDate: overrideForm.graduationDate,
        cgpa: overrideForm.cgpa,
        summary: overrideForm.summary,
        skills
      }
    }, 'Saved manual extracted-field corrections (immutable original file untouched).');
    setEditingExtracted(false);
  };

  // Tailoring Studio helpers
  const loadTailoredInEditor = async (tailoredId) => {
    const res = await fetch(`/api/resume/tailored/${tailoredId}`);
    const data = await res.json();
    if (res.ok && data.tailoredResume) {
      setActiveTailoredId(tailoredId);
      setActiveTailoredVersions(data.versions || []);
      setActiveTailoredOpp(data.opportunity || null);
      setActiveSubTab('tailoring');
    }
  };

  const handleExtractJdUrl = async () => {
    if (!customJdUrl.trim()) return;
    setExtractingJd(true);
    setJdExtractNotice(null);
    try {
      const res = await fetch('/api/resume/jd/extract-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: customJdUrl.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.accessible) {
        setJdExtractNotice({ type: 'error', text: data.error || 'Could not access this URL. Please paste the job description text instead.' });
        return;
      }
      setCustomJdTitle(data.customJob.title || customJdTitle);
      setCustomJdCompany(data.customJob.company || customJdCompany);
      setCustomJdText(data.customJob.description || '');
      setJdExtractNotice({ type: 'success', text: `Extracted job description for ${data.customJob.title}. Review below before creating tailored resume.` });
    } catch (err) {
      setJdExtractNotice({ type: 'error', text: `Failed to fetch URL (${err.message}). Please paste the job description instead.` });
    } finally {
      setExtractingJd(false);
    }
  };

  const handleUploadJdFile = async (file) => {
    if (!file) return;
    setExtractingJd(true);
    setJdExtractNotice(null);
    try {
      const fd = new FormData();
      fd.append('jdFile', file);
      if (customJdTitle) fd.append('title', customJdTitle);
      if (customJdCompany) fd.append('company', customJdCompany);
      const res = await fetch('/api/resume/jd/extract-file', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.accessible) {
        setJdExtractNotice({ type: 'error', text: data.error || 'Failed to parse JD file.' });
        return;
      }
      setCustomJdTitle(data.customJob.title || customJdTitle);
      setCustomJdCompany(data.customJob.company || customJdCompany);
      setCustomJdText(data.customJob.description || '');
      setJdExtractNotice({ type: 'success', text: `Parsed JD from "${file.name}". Review below before tailoring.` });
    } finally {
      setExtractingJd(false);
    }
  };

  const handleCreateTailoredCopy = async (e) => {
    if (e) e.preventDefault();
    const oppId = jdInputMode === 'orbit_job' ? (selectedJobId || pendingTailorOpportunity?.id) : null;
    const origId = wizardSourceId || selectedOriginal?.id;
    if (jdInputMode === 'orbit_job' && !oppId) {
      showToast && showToast('Please select a target job opportunity.');
      return;
    }
    if (jdInputMode !== 'orbit_job' && customJdText.trim().length < 20) {
      showToast && showToast('Please provide or extract the job description text first.');
      return;
    }
    if (!origId) {
      showToast && showToast('Upload an original resume in Resume Library first.');
      return;
    }

    setCreatingTailored(true);
    try {
      const payload = jdInputMode === 'orbit_job'
        ? { originalResumeId: origId, opportunityId: oppId, exportFormat: wizardFormat }
        : {
            originalResumeId: origId,
            exportFormat: wizardFormat,
            customJob: {
              title: customJdTitle.trim() || 'Target Role',
              company: customJdCompany.trim() || 'Target Company',
              description: customJdText.trim(),
              url: customJdUrl.trim() || null
            }
          };

      const res = await fetch('/api/resume/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        showToast && showToast(data.error || 'Failed to create tailored working copy');
        return;
      }
      showToast && showToast(`Created independent tailored copy "${data.tailoredResume.filename}"!`);
      if (onClearPendingOpportunity) onClearPendingOpportunity();
      await onRefreshResumeData();
      await loadTailoredInEditor(data.tailoredResume.id);
    } finally {
      setCreatingTailored(false);
    }
  };

  const handleSaveTailoredEdits = async (tailoredId, payload, silent = false) => {
    const res = await fetch(`/api/resume/tailored/${tailoredId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      await onRefreshResumeData();
      const detail = await fetch(`/api/resume/tailored/${tailoredId}`).then(r => r.json());
      if (detail.versions) setActiveTailoredVersions(detail.versions);
      if (!silent) showToast && showToast(`Saved tailored copy v${data.tailoredResume.currentVersion} (Job ATS: ${data.tailoredResume.tailoredScore}/100).`);
    } else if (!silent) {
      showToast && showToast(data.error || 'Failed to save edits');
    }
  };

  const handleApplySuggestionToCopy = async (tailoredId, suggestion) => {
    const res = await fetch(`/api/resume/tailored/${tailoredId}/apply-suggestion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suggestionId: suggestion.id, suggestion })
    });
    const data = await res.json();
    if (res.ok) {
      showToast && showToast(`Applied suggestion to working copy (ATS ${data.tailoredResume.tailoredScore}/100).`);
      await onRefreshResumeData();
      const detail = await fetch(`/api/resume/tailored/${tailoredId}`).then(r => r.json());
      if (detail.versions) setActiveTailoredVersions(detail.versions);
    } else {
      showToast && showToast(data.error || 'Could not apply suggestion');
    }
  };

  const handleReanalyzeTailored = async (tailoredId) => {
    const res = await fetch(`/api/resume/tailored/${tailoredId}/analyze`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      showToast && showToast(`Re-evaluated tailored resume: ${data.tailoredResume.tailoredScore}/100.`);
      await onRefreshResumeData();
    }
  };

  const handleDownloadTailoredFile = async (tailoredId, format, expectedName) => {
    const res = await fetch(`/api/resume/tailored/${tailoredId}/download?format=${format}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast && showToast(err.error || 'Export failed: file could not be generated.');
      return;
    }
    const blob = await res.blob();
    if (!blob || blob.size === 0) {
      showToast && showToast('Export failed: generated file was empty.');
      return;
    }
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = expectedName || `Tailored_Resume.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    showToast && showToast(`Exported and downloaded ${expectedName || format.toUpperCase()} successfully.`);
  };

  // Apply general ATS recommendation onto a NEW working copy (requires selecting an opportunity, never edits original!)
  const handleApplyGeneralRecToCopy = () => {
    setActiveSubTab('tailoring');
    showToast && showToast('Select a target job below to create an independent working copy before applying recommendations.');
  };

  const matchingOppDropdown = useMemo(() => {
    const q = jobSearchTerm.trim().toLowerCase();
    const list = allOpportunities.filter(o =>
      !q ||
      (o.title || '').toLowerCase().includes(q) ||
      (o.company || '').toLowerCase().includes(q)
    );
    return list.slice(0, 60);
  }, [allOpportunities, jobSearchTerm]);

  const currentAnalysis = selectedOriginal?.latestAnalysis || null;
  const sig = selectedOriginal?.parsedContent?.extractedSignals || {};
  const ov = selectedOriginal?.manualOverrides || {};

  const renderFieldWithProvenance = (label, extractedVal, overrideVal) => {
    const hasOverride = overrideVal !== undefined && overrideVal !== null && String(overrideVal).trim() !== '';
    const display = hasOverride ? overrideVal : (extractedVal || 'Not found in resume');
    const isMissing = display === 'Not found in resume';
    return (
      <div className="flex items-start justify-between gap-2 py-1.5 border-b border-[#1b202e] last:border-0 text-xs">
        <span className="text-gray-400 shrink-0">{label}:</span>
        <div className="text-right">
          <span className={isMissing ? 'text-gray-500 italic' : 'text-white font-medium'}>{display}</span>
          {!isMissing && (
            <span className={`ml-2 text-[9px] px-1.5 py-0.2 rounded font-mono ${
              hasOverride ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
            }`}>
              {hasOverride ? 'Manual' : 'Extracted'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex flex-wrap items-center gap-2">
            <FileText className="w-6 h-6 text-brand-emerald" />
            <span>Resume Intelligence &amp; Tailoring Studio</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              {resumes.length} Originals &bull; {activeWorkspaceCopies.length} Active Tailored
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Immutable source Resume Library, 8-dimension ATS analyzer, job-specific resume editor, and verified application snapshot archives.
          </p>
        </div>

        {/* Sub-Navigation inside Career -> Resume */}
        <div className="bg-[#141824] p-1 rounded-lg border border-[#1f2430] flex flex-wrap items-center gap-1">
          {[
            ['library', `Resume Library (${resumes.length})`],
            ['analyzer', 'ATS Analyzer'],
            ['tailoring', `Tailoring Workspace (${activeWorkspaceCopies.length})`],
            ['templates', 'Templates']
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                setActiveSubTab(key);
                if (key !== 'tailoring') setActiveTailoredId(null);
              }}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                activeSubTab === key ? 'bg-[#222a3d] text-white font-semibold' : 'text-gray-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================
          TAB 1: RESUME LIBRARY (IMMUTABLE ORIGINALS)
         ============================================================ */}
      {activeSubTab === 'library' && (
        <div className="space-y-6">
          {/* Safety Notice + Upload Box */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Upload className="w-4 h-4 text-brand-emerald" />
                    <span>Upload Original Resume (PDF / DOCX)</span>
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Stored as an immutable source document. Tailored copies never alter original uploads.
                  </p>
                </div>
                <Lock className="w-4 h-4 text-brand-emerald shrink-0" title="Immutable source protection enabled" />
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[11px] text-gray-400 block mb-1">Target Role Baseline for Initial ATS</label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                  >
                    {rolesList.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setAsDefaultUpload}
                    onChange={(e) => setSetAsDefaultUpload(e.target.checked)}
                    className="rounded border-gray-600 bg-[#161a26] text-brand-emerald"
                  />
                  <span>Set as Default / Master Original Resume</span>
                </label>

                <label className="block border-2 border-dashed border-[#273046] hover:border-brand-emerald rounded-xl p-6 text-center cursor-pointer transition-colors bg-[#0d1018]">
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileChange(f);
                      e.target.value = '';
                    }}
                  />
                  <Upload className="w-6 h-6 text-brand-emerald mx-auto mb-2" />
                  <div className="text-xs font-semibold text-white">
                    {uploading ? uploadProgressText : 'Click to upload PDF or DOCX resume'}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1">Supports multi-page PDF &amp; DOCX up to 10 MB</div>
                </label>

                <button
                  type="button"
                  onClick={() => setShowPasteBox(!showPasteBox)}
                  className="text-[11px] text-sky-400 hover:underline"
                >
                  {showPasteBox ? 'Hide plain-text paste uploader' : 'Or paste resume text manually'}
                </button>

                {showPasteBox && (
                  <div className="space-y-2 pt-2 border-t border-[#1f2430]">
                    <input
                      type="text"
                      value={manualFilename}
                      onChange={(e) => setManualFilename(e.target.value)}
                      placeholder="Filename (e.g. Tanooj_Resume.txt)"
                      className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-1.5 text-white"
                    />
                    <textarea
                      rows={4}
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste full resume text..."
                      className="w-full bg-[#161a26] border border-[#23293a] rounded-lg p-2.5 text-white"
                    />
                    <button
                      onClick={handleUploadTextSubmit}
                      disabled={uploading || !resumeText.trim()}
                      className="w-full py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50"
                    >
                      Save &amp; Parse Original Text Resume
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Uploaded Originals List */}
            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Uploaded Original Resumes ({resumes.length})</h2>
                <span className="text-[11px] text-gray-400">Permanent source documents</span>
              </div>

              {resumes.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-[#0d1018] border border-[#1b202e] text-xs text-gray-400">
                  No original resumes uploaded yet. Upload your base PDF or DOCX on the left to unlock ATS analysis and job-specific tailoring.
                </div>
              ) : (
                <div className="space-y-3">
                  {resumes.map(orig => {
                    const isSelected = selectedOriginal?.id === orig.id;
                    const sizeKb = Math.max(1, Math.round((orig.fileSize || 0) / 1024));
                    return (
                      <div
                        key={orig.id}
                        onClick={() => { setSelectedOriginalId(orig.id); setEditingExtracted(false); }}
                        className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                          isSelected ? 'bg-[#141928] border-brand-emerald' : 'bg-[#0e111a] border-[#1c2233] hover:border-[#2c3650]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            {renamingId === orig.id ? (
                              <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                                <input
                                  value={renameValue}
                                  onChange={e => setRenameValue(e.target.value)}
                                  className="bg-[#161a26] border border-brand-emerald rounded px-2 py-1 text-xs text-white"
                                />
                                <button
                                  onClick={() => { handlePatchOriginal(orig.id, { name: renameValue }, 'Renamed resume label.'); setRenamingId(null); }}
                                  className="px-2 py-1 rounded bg-brand-emerald text-black text-[11px] font-semibold"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-white truncate">{orig.name || orig.filename}</span>
                                {orig.isDefault && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 flex items-center gap-1">
                                    <Star className="w-3 h-3 fill-current" /> Master / Default
                                  </span>
                                )}
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                  orig.parsingStatus === 'FAILED'
                                    ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                                    : orig.parsingStatus === 'PARTIAL'
                                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                      : 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
                                }`}>
                                  {orig.parsingStatus || 'PARSED'}
                                </span>
                              </div>
                            )}
                            <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                              {orig.filename} &bull; {(orig.fileType || 'txt').toUpperCase()} &bull; {sizeKb} KB &bull; {orig.pageCount || 1} page(s) &bull; Uploaded {new Date(orig.uploadedAt).toLocaleDateString()}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-sm font-bold font-mono text-brand-emerald">{orig.atsScore ?? 0}/100</div>
                            <div className="text-[10px] text-gray-500">Est. ATS</div>
                          </div>
                        </div>

                        {orig.parsingStatus === 'FAILED' && (
                          <div className="p-2 rounded bg-red-950/30 border border-red-800/40 text-[11px] text-red-300 flex items-center gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{orig.parsingError || 'Document parsing failed. Re-export a valid text PDF or DOCX.'}</span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1b202e]" onClick={e => e.stopPropagation()}>
                          {!orig.isDefault && (
                            <button
                              onClick={() => handlePatchOriginal(orig.id, { isDefault: true }, `Set "${orig.filename}" as Master Default.`)}
                              className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-[11px] text-gray-200"
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            onClick={() => { setRenamingId(orig.id); setRenameValue(orig.name || orig.filename); }}
                            className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-[11px] text-gray-200"
                          >
                            Rename
                          </button>
                          <label className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-[11px] text-gray-200 cursor-pointer">
                            <span>Upload Updated</span>
                            <input
                              type="file"
                              accept=".pdf,.docx,.txt"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleReplaceOriginalFile(orig.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            onClick={() => setPreviewOriginalModal(orig)}
                            className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-[11px] text-gray-200 flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch(`/api/resume/originals/${orig.id}/download`);
                                if (!res.ok) {
                                  const err = await res.json().catch(() => ({}));
                                  showToast?.(err.error || 'Original file unavailable in storage');
                                  return;
                                }
                                const blob = await res.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = orig.filename || 'resume.pdf';
                                document.body.appendChild(a);
                                a.click();
                                a.remove();
                                URL.revokeObjectURL(url);
                              } catch {
                                showToast?.('Failed to download original resume');
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#23293a] text-[11px] text-gray-200 flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Download
                          </button>
                          <button
                            onClick={() => { setWizardSourceId(orig.id); setActiveSubTab('tailoring'); }}
                            className="px-2.5 py-1 rounded bg-brand-emerald/15 hover:bg-brand-emerald/25 border border-brand-emerald/30 text-[11px] text-brand-emerald font-semibold"
                          >
                            Tailor for a Job
                          </button>
                          <button
                            onClick={() => handleDeleteOriginal(orig)}
                            className="ml-auto p-1 text-gray-500 hover:text-red-400"
                            title="Delete Original Resume"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Structured Extracted Information Panel */}
          {selectedOriginal && (
            <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1f2430]">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Structured Extracted Data — <span className="text-brand-emerald">{selectedOriginal.filename}</span>
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    Missing fields explicitly show &ldquo;Not found in resume&rdquo;. Manual edits apply as metadata overrides without altering the original file.
                  </p>
                </div>
                <button
                  onClick={() => editingExtracted ? setEditingExtracted(false) : handleOpenExtractedCorrections(selectedOriginal)}
                  className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-xs text-white flex items-center gap-1.5 self-start"
                >
                  <Edit3 className="w-3.5 h-3.5 text-brand-emerald" />
                  <span>{editingExtracted ? 'Cancel Editing' : 'Correct Extracted Info'}</span>
                </button>
              </div>

              {editingExtracted ? (
                <form onSubmit={handleSaveExtractedCorrections} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {[
                    ['name', 'Candidate Name'],
                    ['email', 'Email'],
                    ['phone', 'Phone'],
                    ['degree', 'Degree'],
                    ['institution', 'Institution'],
                    ['graduationDate', 'Graduation Date'],
                    ['cgpa', 'CGPA / GPA']
                  ].map(([k, label]) => (
                    <div key={k}>
                      <label className="text-gray-400 block mb-1">{label}</label>
                      <input
                        value={overrideForm[k] || ''}
                        onChange={(e) => setOverrideForm({ ...overrideForm, [k]: e.target.value })}
                        className="w-full bg-[#161a26] border border-[#23293a] rounded-lg p-2 text-white"
                      />
                    </div>
                  ))}
                  <div className="md:col-span-2">
                    <label className="text-gray-400 block mb-1">Technical Skills (comma-separated)</label>
                    <input
                      value={overrideForm.skillsCsv || ''}
                      onChange={(e) => setOverrideForm({ ...overrideForm, skillsCsv: e.target.value })}
                      className="w-full bg-[#161a26] border border-[#23293a] rounded-lg p-2 text-white font-mono"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-gray-400 block mb-1">Professional Summary</label>
                    <textarea
                      rows={2}
                      value={overrideForm.summary || ''}
                      onChange={(e) => setOverrideForm({ ...overrideForm, summary: e.target.value })}
                      className="w-full bg-[#161a26] border border-[#23293a] rounded-lg p-2 text-white"
                    />
                  </div>
                  <div className="md:col-span-2 flex justify-end gap-2">
                    <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold">
                      Save Manual Corrections
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1">
                    {renderFieldWithProvenance('Name', sig.name, ov.name)}
                    {renderFieldWithProvenance('Email', sig.email, ov.email)}
                    {renderFieldWithProvenance('Phone', sig.phone, ov.phone)}
                    {renderFieldWithProvenance('LinkedIn', selectedOriginal.parsedContent?.heading?.linkedin, ov.linkedin)}
                    {renderFieldWithProvenance('GitHub', selectedOriginal.parsedContent?.heading?.github, ov.github)}
                    {renderFieldWithProvenance('Portfolio', selectedOriginal.parsedContent?.heading?.portfolio, ov.portfolio)}
                  </div>
                  <div className="space-y-1">
                    {renderFieldWithProvenance('Institution', sig.institution, ov.institution)}
                    {renderFieldWithProvenance('Degree', sig.degree, ov.degree)}
                    {renderFieldWithProvenance('Graduation Date', sig.graduationDate, ov.graduationDate)}
                    {renderFieldWithProvenance('CGPA / Performance', sig.cgpa, ov.cgpa)}
                    {renderFieldWithProvenance('Summary', selectedOriginal.parsedContent?.summary, ov.summary)}
                    <div className="pt-2">
                      <span className="text-xs text-gray-400 block mb-1.5">
                        Extracted Skills ({(ov.skills || selectedOriginal.skillsExtracted || []).length})
                        {Array.isArray(ov.skills) && <span className="ml-2 text-[10px] text-amber-300 font-mono">Manual override</span>}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(ov.skills || selectedOriginal.skillsExtracted || []).length > 0 ? (
                          (ov.skills || selectedOriginal.skillsExtracted).map((sk, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded bg-[#161a26] border border-[#23293a] text-[11px] font-mono text-gray-200">{sk}</span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-500 italic">Not found in resume</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Experience, Projects, Certifications, Achievements */}
                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#1f2430] text-xs">
                    <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
                      <div className="font-semibold text-white mb-1.5">Experience / Internships ({(selectedOriginal.parsedContent?.experience || []).length})</div>
                      {(selectedOriginal.parsedContent?.experience || []).length > 0 ? (
                        selectedOriginal.parsedContent.experience.map((e, i) => (
                          <div key={i} className="text-[11px] text-gray-300 mb-1">
                            <strong>{e.role}</strong>{e.company ? ` @ ${e.company}` : ''} {e.duration ? `(${e.duration})` : ''}
                          </div>
                        ))
                      ) : (
                        <div className="text-[11px] text-gray-500 italic">Not found in resume</div>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
                      <div className="font-semibold text-white mb-1.5">Projects ({(selectedOriginal.parsedContent?.projects || []).length})</div>
                      {(selectedOriginal.parsedContent?.projects || []).length > 0 ? (
                        selectedOriginal.parsedContent.projects.map((p, i) => (
                          <div key={i} className="text-[11px] text-gray-300 mb-1">
                            <strong>{p.name}</strong> {p.techStack?.length ? `(${p.techStack.join(', ')})` : ''}
                          </div>
                        ))
                      ) : (
                        <div className="text-[11px] text-gray-500 italic">Not found in resume</div>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
                      <div className="font-semibold text-white mb-1.5">
                        Certifications &amp; Achievements ({(selectedOriginal.parsedContent?.certifications || []).length + (selectedOriginal.parsedContent?.achievements || []).length})
                      </div>
                      {(selectedOriginal.parsedContent?.certifications || []).length + (selectedOriginal.parsedContent?.achievements || []).length > 0 ? (
                        [...(selectedOriginal.parsedContent?.certifications || []), ...(selectedOriginal.parsedContent?.achievements || [])].slice(0, 4).map((x, i) => (
                          <div key={i} className="text-[11px] text-gray-300 truncate">&bull; {x}</div>
                        ))
                      ) : (
                        <div className="text-[11px] text-gray-500 italic">Not found in resume</div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 2: GENERAL 8-DIMENSION ATS ANALYZER
         ============================================================ */}
      {activeSubTab === 'analyzer' && (
        <div className="space-y-6">
          {!selectedOriginal ? (
            <div className="p-10 text-center rounded-2xl bg-[#111420] border border-[#1f2430] text-sm text-gray-400">
              Upload an original resume in <strong>Resume Library</strong> first to view its 8-dimension ATS analysis.
            </div>
          ) : (
            <>
              {/* Selector Header */}
              <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedOriginal.id}
                    onChange={(e) => setSelectedOriginalId(e.target.value)}
                    className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                  >
                    {resumes.map(r => <option key={r.id} value={r.id}>{r.name || r.filename}</option>)}
                  </select>

                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                  >
                    {rolesList.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>

                  <button
                    onClick={() => handleAnalyzeOriginal(selectedOriginal.id, selectedRole)}
                    className="px-3.5 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Run CareerOS ATS Analysis</span>
                  </button>
                </div>

                <span className="text-[11px] text-gray-400">
                  CareerOS&apos;s estimated ATS compatibility assessment (proprietary employer ATS systems differ).
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Score & 8 Breakdown Dimensions */}
                <div className="lg:col-span-5 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-gray-400 uppercase">Estimated ATS Score</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">{currentAnalysis?.targetRole || selectedOriginal.targetRole}</div>
                    </div>
                    <div className="text-3xl font-bold font-mono text-brand-emerald">
                      {currentAnalysis?.overallScore ?? selectedOriginal.atsScore ?? 0}/100
                    </div>
                  </div>

                  <div className="space-y-3">
                    {(currentAnalysis?.scoreBreakdown || []).map((dim) => {
                      const pct = Math.round((dim.score / (dim.maxScore || 1)) * 100);
                      return (
                        <div key={dim.key} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-200 font-medium">{dim.label}</span>
                            <span className="font-mono text-brand-emerald font-bold">{dim.score}/{dim.maxScore}</span>
                          </div>
                          <div className="h-1.5 bg-[#1a2030] rounded-full overflow-hidden">
                            <div className="h-full bg-brand-emerald rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-[10px] text-gray-400">{dim.explanation}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quality Findings & Actionable Recommendations */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">Quality Diagnostics</h3>
                    {(currentAnalysis?.qualityFindings || []).length === 0 ? (
                      <p className="text-xs text-brand-emerald">No structural quality warnings flagged.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {currentAnalysis.qualityFindings.map((f, i) => (
                          <div key={i} className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e] text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">{f.title}</span>
                              <span className={`text-[10px] uppercase px-1.5 py-0.5 rounded font-mono ${
                                f.severity === 'high' ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'
                              }`}>{f.category}</span>
                            </div>
                            <p className="text-gray-300 text-[11px]">{f.detail}</p>
                            <p className="text-gray-500 text-[10px]">Why it matters: {f.whyItMatters}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-white uppercase tracking-wider">Recommendations (Original Remains Safe)</h3>
                      <button
                        onClick={handleApplyGeneralRecToCopy}
                        className="px-3 py-1 rounded-lg bg-brand-emerald/15 border border-brand-emerald/30 text-brand-emerald text-[11px] font-semibold"
                      >
                        Apply in Tailoring Working Copy
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {(currentAnalysis?.recommendations || []).map((rec) => (
                        <div key={rec.id} className="p-3 rounded-xl bg-[#161a26] border border-[#23293a] text-xs space-y-1">
                          <div className="font-semibold text-white">{rec.title}</div>
                          <p className="text-[11px] text-gray-400">{rec.reason}</p>
                          {rec.afterSuggestion && (
                            <div className="p-2 rounded bg-[#0e111a] font-mono text-[11px] text-emerald-300 mt-1">
                              Suggested: {rec.afterSuggestion}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 3: JOB-SPECIFIC TAILORING WORKSPACE & EDITOR
         ============================================================ */}
      {activeSubTab === 'tailoring' && (
        activeTailoredRecord ? (
          <TailoredResumeEditor
            tailoredResume={activeTailoredRecord}
            versions={activeTailoredVersions}
            opportunity={activeTailoredOpp}
            onBack={() => setActiveTailoredId(null)}
            onSaveTailored={handleSaveTailoredEdits}
            onApplySuggestion={handleApplySuggestionToCopy}
            onReanalyze={handleReanalyzeTailored}
            onDownloadFormat={handleDownloadTailoredFile}
            onConfirmSubmission={async (payload) => {
              const ok = await onConfirmSubmission(payload);
              if (ok) {
                setActiveTailoredId(null);
              }
              return ok;
            }}
            showToast={showToast}
          />
        ) : (
          <div className="space-y-6">
            {/* Step 1-3: Create New Independent Job-Specific Copy Wizard */}
            <form onSubmit={handleCreateTailoredCopy} className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1f2430]">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-brand-emerald" />
                    <span>Create Job-Specific Tailored Working Copy</span>
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Creates an isolated file copy tied strictly to the chosen vacancy. Multiple roles or companies get independent copies.
                  </p>
                </div>
                {pendingTailorOpportunity && onClearPendingOpportunity && (
                  <button
                    type="button"
                    onClick={() => { onClearPendingOpportunity(); setSelectedJobId(''); }}
                    className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Clear preselected job
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pb-1">
                {[
                  { id: 'orbit_job', label: '1. Select CareerOS Job' },
                  { id: 'paste_jd', label: '2. Paste Job Description' },
                  { id: 'job_url', label: '3. Job Posting URL' },
                  { id: 'upload_jd', label: '4. Upload JD Document' }
                ].map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setJdInputMode(m.id); setJdExtractNotice(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      jdInputMode === m.id
                        ? 'bg-brand-emerald/15 border-brand-emerald text-brand-emerald'
                        : 'bg-[#161a26] border-[#23293a] text-gray-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  {jdInputMode === 'orbit_job' ? (
                    <>
                      <label className="text-gray-400 block mb-1">Step 1: Search &amp; Select Job / Internship</label>
                      <input
                        type="text"
                        value={jobSearchTerm}
                        onChange={(e) => setJobSearchTerm(e.target.value)}
                        placeholder="Filter opportunities by company or title..."
                        className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-1.5 text-white mb-2"
                      />
                      <select
                        required
                        value={selectedJobId}
                        onChange={(e) => setSelectedJobId(e.target.value)}
                        className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                      >
                        <option value="">-- Choose an opportunity ({matchingOppDropdown.length} shown) --</option>
                        {matchingOppDropdown.map(o => (
                          <option key={o.id} value={o.id}>
                            {o.company} — {o.title} ({o.eligibilityStatus || 'UNKNOWN'})
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={customJdCompany}
                          onChange={(e) => setCustomJdCompany(e.target.value)}
                          placeholder="Company name..."
                          className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-2.5 py-1.5 text-white"
                        />
                        <input
                          type="text"
                          value={customJdTitle}
                          onChange={(e) => setCustomJdTitle(e.target.value)}
                          placeholder="Job title..."
                          className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </div>

                      {jdInputMode === 'job_url' && (
                        <div className="flex gap-1.5">
                          <input
                            type="url"
                            value={customJdUrl}
                            onChange={(e) => setCustomJdUrl(e.target.value)}
                            placeholder="https://company.com/jobs/..."
                            className="flex-1 bg-[#161a26] border border-[#23293a] rounded-lg px-2.5 py-1.5 text-white"
                          />
                          <button
                            type="button"
                            disabled={extractingJd || !customJdUrl.trim()}
                            onClick={handleExtractJdUrl}
                            className="px-3 py-1.5 rounded-lg bg-[#1d2538] border border-[#2c3855] text-sky-300 hover:text-white disabled:opacity-50"
                          >
                            {extractingJd ? 'Fetching...' : 'Fetch JD'}
                          </button>
                        </div>
                      )}

                      {jdInputMode === 'upload_jd' && (
                        <input
                          type="file"
                          accept=".pdf,.docx,.txt,.md"
                          onChange={(e) => handleUploadJdFile(e.target.files?.[0])}
                          className="w-full text-[11px] text-gray-300 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-[#1d2538] file:text-white"
                        />
                      )}

                      {jdExtractNotice && (
                        <div className={`p-2 rounded text-[11px] border ${
                          jdExtractNotice.type === 'error'
                            ? 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                            : 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                        }`}>
                          {jdExtractNotice.text}
                        </div>
                      )}

                      <textarea
                        rows={4}
                        value={customJdText}
                        onChange={(e) => setCustomJdText(e.target.value)}
                        placeholder="Paste complete job description (requirements, responsibilities, skills)..."
                        className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-gray-400 block mb-1">Step 2: Select Immutable Source Resume</label>
                  <select
                    required
                    value={wizardSourceId || selectedOriginal?.id || ''}
                    onChange={(e) => setWizardSourceId(e.target.value)}
                    className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                  >
                    {resumes.length === 0 ? (
                      <option value="">No original resumes uploaded yet</option>
                    ) : (
                      resumes.map(r => (
                        <option key={r.id} value={r.id}>
                          {r.filename} {r.isDefault ? '(Master)' : ''} — {r.atsScore}/100
                        </option>
                      ))
                    )}
                  </select>
                  <p className="text-[10px] text-gray-500 mt-1.5">
                    Original file stays untouched in Resume Library.
                  </p>
                </div>

                <div className="flex flex-col justify-between">
                  <div>
                    <label className="text-gray-400 block mb-1">Step 3: Output Working Format</label>
                    <select
                      value={wizardFormat}
                      onChange={(e) => setWizardFormat(e.target.value)}
                      className="w-full bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-white"
                    >
                      <option value="pdf">ATS-Friendly PDF (.pdf)</option>
                      <option value="docx">Word Document (.docx)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingTailored || resumes.length === 0 || (jdInputMode === 'orbit_job' ? !selectedJobId : customJdText.trim().length < 20)}
                    className="mt-3 w-full py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{creatingTailored ? 'Creating Working Copy...' : 'Create Independent Working Copy'}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Active Job-Specific Workspace Copies */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Active Tailoring Workspace ({activeWorkspaceCopies.length})
                </h3>
                <span className="text-[11px] text-gray-400">
                  Confirmed submissions automatically move into Applied Jobs
                </span>
              </div>

              {activeWorkspaceCopies.length === 0 ? (
                <div className="p-10 text-center rounded-2xl bg-[#111420] border border-[#1f2430] text-xs text-gray-400">
                  No active tailored resumes in workspace. Select an opportunity above or click <strong>Create Tailored Resume</strong> from any job/internship listing.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeWorkspaceCopies.map(t => {
                    const url = t.opportunitySnapshot?.actualApplicationUrl || t.opportunitySnapshot?.originalListingUrl;
                    const matched = t.jobAnalysis?.matchedSkills || [];
                    const elig = t.jobAnalysis?.eligibilityStatus || 'UNKNOWN';
                    return (
                      <div key={t.id} className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2c3650] space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-brand-emerald uppercase">{t.company}</span>
                            <h4 className="text-sm font-bold text-white truncate mt-0.5">{t.jobTitle}</h4>
                            <div className="text-[11px] text-gray-400 font-mono truncate mt-0.5">{t.filename} (v{t.currentVersion || 1})</div>
                            <div className="text-[10px] text-gray-500">From Original: {t.originalFilename}</div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-lg font-bold font-mono text-brand-emerald">{t.tailoredScore}/100</div>
                            <div className="text-[10px] text-gray-400">{t.lifecycleStatus}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className={`px-2 py-0.5 rounded font-mono font-semibold ${
                            elig === 'ELIGIBLE' ? 'bg-emerald-950/60 text-brand-emerald border border-emerald-800/40'
                              : elig === 'INELIGIBLE' ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                                : 'bg-slate-800 text-sky-300 border border-slate-700'
                          }`}>
                            Eligibility: {elig}
                          </span>
                          <span className="text-gray-500 font-mono">Modified {new Date(t.updatedAt).toLocaleDateString()}</span>
                        </div>

                        {matched.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {matched.slice(0, 5).map((m, i) => (
                              <span key={i} className="px-1.5 py-0.5 rounded bg-brand-emerald/10 text-brand-emerald text-[10px] font-mono">✓ {m}</span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1b202e] text-xs">
                          <button
                            onClick={() => loadTailoredInEditor(t.id)}
                            className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Open Editor</span>
                          </button>
                          <button
                            onClick={() => setPreviewTailoredModal(t)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-200 flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                          <button
                            onClick={() => handleDownloadTailoredFile(t.id, t.fileType || 'pdf', t.filename)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-200 flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </button>
                          {url && (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-brand-indigo/15 border border-brand-indigo/30 text-indigo-300 flex items-center gap-1"
                            >
                              <span>Apply</span> <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            onClick={() => { setConfirmTarget(t); setConfirmDate(new Date().toISOString().split('T')[0]); setConfirmNotes(''); }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold"
                          >
                            I&apos;ve submitted
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* ============================================================
          TAB 4: TEMPLATES (PRESERVED FEATURE)
         ============================================================ */}
      {activeSubTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Curated Role Templates</h3>
            {templates.map(tpl => (
              <div
                key={tpl.id}
                onClick={() => setSelectedTemplate(tpl)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  selectedTemplate?.id === tpl.id ? 'bg-[#141824] border-brand-emerald' : 'bg-[#111420] border-[#1f2430] hover:border-[#283247]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{tpl.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1b202e] text-gray-300">{tpl.experienceLevel}</span>
                </div>
                <p className="text-xs text-gray-400 mt-1 line-clamp-2">{tpl.description}</p>
              </div>
            ))}
          </div>

          {selectedTemplate && (
            <div className="lg:col-span-2 p-6 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1f2430]">
                <div>
                  <h3 className="text-base font-bold text-white">{selectedTemplate.title}</h3>
                  <div className="text-xs text-gray-400">{selectedTemplate.category} &bull; {selectedTemplate.experienceLevel}</div>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedTemplate.markdownContent);
                    setCopiedTpl(true);
                    setTimeout(() => setCopiedTpl(false), 2000);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1.5"
                >
                  {copiedTpl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTpl ? 'Copied Markdown!' : 'Copy Template'}</span>
                </button>
              </div>
              <div className="bg-[#0b0d13] p-4 rounded-xl border border-[#1b202e] font-mono text-xs text-gray-300 whitespace-pre-wrap max-h-[60vh] overflow-y-auto leading-relaxed">
                {selectedTemplate.markdownContent}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Preview Immutable Original Resume */}
      {previewOriginalModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f2430]">
              <div>
                <h3 className="text-base font-bold text-white">Original Resume Preview — {previewOriginalModal.filename}</h3>
                <p className="text-xs text-gray-400">Read-only immutable source preview</p>
              </div>
              <button onClick={() => setPreviewOriginalModal(null)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto space-y-4">
              {previewOriginalModal.fileType === 'pdf' && (
                <iframe
                  title={previewOriginalModal.filename}
                  src={`/api/resume/originals/${previewOriginalModal.id}/preview?inline=1`}
                  className="w-full h-[55vh] rounded-lg border border-[#1f2430] bg-white"
                />
              )}
              <ResumeDocumentPreview
                content={previewOriginalModal.parsedContent || {}}
                titleNote={`Parsed Structure — ${previewOriginalModal.filename}`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Preview Tailored Copy */}
      {previewTailoredModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f2430]">
              <div>
                <h3 className="text-base font-bold text-white">{previewTailoredModal.filename}</h3>
                <p className="text-xs text-gray-400">{previewTailoredModal.company} — {previewTailoredModal.jobTitle}</p>
              </div>
              <button onClick={() => setPreviewTailoredModal(null)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto">
              <ResumeDocumentPreview content={previewTailoredModal.editorContent || {}} titleNote={previewTailoredModal.filename} />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Quick Submission Confirmation from Workspace Card */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await onConfirmSubmission({
                tailoredResumeId: confirmTarget.id,
                opportunityId: confirmTarget.opportunityId,
                appliedDate: confirmDate,
                notes: confirmNotes
              });
              if (ok) setConfirmTarget(null);
            }}
            className="w-full max-w-md bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-brand-emerald" />
              <span>I&apos;ve Submitted This Application</span>
            </h3>
            <p className="text-gray-300">
              Archive an immutable snapshot of <strong className="text-brand-emerald font-mono">{confirmTarget.filename}</strong> for <strong>{confirmTarget.company} — {confirmTarget.jobTitle}</strong> and move it into Applied Jobs.
            </p>
            <div>
              <label className="text-gray-400 block mb-1">Application Date</label>
              <input type="date" required value={confirmDate} onChange={(e) => setConfirmDate(e.target.value)} className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Notes</label>
              <textarea rows={2} value={confirmNotes} onChange={(e) => setConfirmNotes(e.target.value)} className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmTarget(null)} className="px-3.5 py-1.5 rounded-lg bg-[#141824] text-gray-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold">Confirm &amp; Archive</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
