import React, { useState, useMemo } from 'react';
import {
  X, ExternalLink, FileText, Download, Copy, Check, CheckCircle2,
  Clock, ShieldCheck, AlertTriangle, Sparkles, Bookmark
} from 'lucide-react';
import {
  getDeadlineBadgeInfo,
  getVerifiedApplicationTarget,
  getDestinationDomain
} from '../utils/opportunityHelpers.js';

export default function ApplyPrepModal({
  isOpen,
  mode = 'prep', // 'prep' | 'confirm'
  opportunity,
  tailoredResumes = [],
  originalResumes = [],
  onClose,
  onOpenExternalApplication,
  onConfirmApplied,
  onSaveReadyToApply,
  onCreateTailoredResume,
  onDownloadResume,
  showToast
}) {
  if (!isOpen || !opportunity) return null;

  const matchingTailored = useMemo(
    () => tailoredResumes.filter(t => t.opportunityId === opportunity.id && t.activeInWorkspace !== false),
    [tailoredResumes, opportunity.id]
  );

  const defaultResumeChoice = matchingTailored[0]
    ? `tailored:${matchingTailored[0].id}`
    : (originalResumes.find(r => r.isDefault) || originalResumes[0])
      ? `original:${(originalResumes.find(r => r.isDefault) || originalResumes[0]).id}`
      : '';

  const [selectedResumeKey, setSelectedResumeKey] = useState(defaultResumeChoice);
  const [appliedDate, setAppliedDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [copiedJd, setCopiedJd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const target = getVerifiedApplicationTarget(opportunity);
  const dm = getDeadlineBadgeInfo(opportunity);
  const destDomain = getDestinationDomain(opportunity);

  const selectedTailored = selectedResumeKey.startsWith('tailored:')
    ? tailoredResumes.find(t => t.id === selectedResumeKey.replace('tailored:', ''))
    : null;
  const selectedOriginal = selectedResumeKey.startsWith('original:')
    ? originalResumes.find(r => r.id === selectedResumeKey.replace('original:', ''))
    : null;

  const handleCopyJd = async () => {
    const jdText = [
      `${opportunity.title} — ${opportunity.company}`,
      opportunity.location ? `Location: ${opportunity.location}` : '',
      opportunity.description || '',
      Array.isArray(opportunity.requirements) && opportunity.requirements.length
        ? `Requirements:\n- ${opportunity.requirements.join('\n- ')}`
        : ''
    ].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(jdText);
      setCopiedJd(true);
      setTimeout(() => setCopiedJd(false), 2000);
      showToast?.('Job description copied to clipboard.');
    } catch {
      showToast?.('Could not access clipboard.');
    }
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirmApplied?.({
        opportunity,
        tailoredResumeId: selectedTailored?.id || null,
        originalResumeId: selectedOriginal?.id || null,
        appliedDate,
        notes,
        targetUrl: target.targetUrl || opportunity.actualApplicationUrl || opportunity.originalListingUrl
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#111420] border border-[#242c40] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b border-[#1f2430]">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-brand-emerald">{opportunity.company}</span>
              <span className="text-gray-500">•</span>
              <span className="text-gray-400 font-mono">{destDomain}</span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              {mode === 'confirm' ? 'Confirm Application Submission' : 'Prepare & Apply'} — {opportunity.title}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a2030]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {mode === 'confirm' && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <div className="font-semibold">Did you complete your application on {destDomain}?</div>
                <p className="text-[11px] text-amber-200/80 mt-0.5">
                  CareerOS recorded your intent without falsely marking this job as Applied. Confirm below to archive your submitted resume and move this role to Applied.
                </p>
              </div>
            </div>
          )}

          {/* Deadline & Link Verification Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1d2333] space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Deadline (Asia/Kolkata)
              </div>
              <div className="text-white font-mono">{dm.displayIST}</div>
              <div className="text-[11px] text-amber-300">{dm.urgencyLabel}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1d2333] space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-brand-emerald" /> Application Destination
              </div>
              <div className="text-white truncate">{target.targetUrl || 'Unverified destination'}</div>
              <div className="text-[11px] text-gray-400">{target.reason}</div>
            </div>
          </div>

          {/* Resume Selection & Quick Export */}
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1d2333] space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-gray-300 font-semibold">Select Resume Version to Submit</label>
              {onCreateTailoredResume && (
                <button
                  type="button"
                  onClick={() => { onClose(); onCreateTailoredResume(opportunity); }}
                  className="text-[11px] text-brand-emerald hover:underline flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Create New Tailored Copy
                </button>
              )}
            </div>

            <select
              value={selectedResumeKey}
              onChange={(e) => setSelectedResumeKey(e.target.value)}
              className="w-full bg-[#161a26] border border-[#242c40] rounded-lg px-3 py-2 text-white"
            >
              <option value="">-- Select resume version --</option>
              {matchingTailored.map(t => (
                <option key={t.id} value={`tailored:${t.id}`}>
                  [Tailored v{t.currentVersion}] {t.filename} — Est. ATS {t.tailoredScore}/100
                </option>
              ))}
              {originalResumes.map(r => (
                <option key={r.id} value={`original:${r.id}`}>
                  [Original] {r.filename} {r.isDefault ? '(Master)' : ''} — {r.atsScore}/100
                </option>
              ))}
            </select>

            {(selectedTailored || selectedOriginal || opportunity?.description) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(selectedTailored || selectedOriginal) && (
                  <button
                    type="button"
                    onClick={() => onDownloadResume?.(
                      selectedTailored ? 'tailored' : 'original',
                      selectedTailored?.id || selectedOriginal?.id,
                      'pdf',
                      `${(selectedTailored || selectedOriginal).filename.replace(/\.[^/.]+$/, '')}.pdf`
                    )}
                    className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200 flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Download PDF
                  </button>
                )}
                {selectedTailored && (
                  <button
                    type="button"
                    onClick={() => onDownloadResume?.(
                      'tailored',
                      selectedTailored.id,
                      'docx',
                      `${selectedTailored.filename.replace(/\.[^/.]+$/, '')}.docx`
                    )}
                    className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200 flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Download DOCX
                  </button>
                )}
                {opportunity?.description && (
                  <button
                    type="button"
                    onClick={handleCopyJd}
                    className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200 flex items-center gap-1"
                  >
                    {copiedJd ? <Check className="w-3 h-3 text-brand-emerald" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedJd ? 'Copied JD' : 'Copy JD'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Required Documents Checklist & Application Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1d2333] space-y-1.5">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Pre-Submit Checklist</div>
              <ul className="space-y-1 text-[11px] text-gray-300">
                <li>• Selected resume PDF/DOCX downloaded</li>
                <li>• Eligibility &amp; batch requirements verified ({opportunity.eligibilityStatus || 'UNKNOWN'})</li>
                <li>• Direct employer ATS link verified ({destDomain})</li>
              </ul>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1d2333] space-y-2">
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Application Date</label>
                <input
                  type="date"
                  value={appliedDate}
                  onChange={(e) => setAppliedDate(e.target.value)}
                  className="w-full bg-[#161a26] border border-[#242c40] rounded px-2.5 py-1 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Referral, portal ID, or notes..."
                  className="w-full bg-[#161a26] border border-[#242c40] rounded px-2.5 py-1 text-white"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#1f2430] bg-[#0d1018] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!target.isDisabled && (
              <button
                type="button"
                onClick={() => onOpenExternalApplication?.(opportunity, target, selectedTailored?.id || null)}
                className="px-3.5 py-2 rounded-lg bg-[#1a2234] hover:bg-[#232d45] border border-[#2c3855] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-brand-emerald" />
                <span>Open Employer Application Page</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => { await onSaveReadyToApply?.(opportunity); onClose(); }}
              className="px-3 py-2 rounded-lg bg-[#161a26] hover:bg-[#1f2638] border border-[#252d42] text-gray-300 text-xs flex items-center gap-1"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Save as Ready to Apply</span>
            </button>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Confirming...' : 'Confirm Applied'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
