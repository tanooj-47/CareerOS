import React, { useState, useMemo } from 'react';
import {
  CheckSquare, Plus, LayoutGrid, List, Calendar, Trash2,
  ExternalLink, User, X, Clock, FileText, Download, Eye, History, Paperclip
} from 'lucide-react';
import ResumeDocumentPreview from '../components/resume/ResumeDocumentPreview.jsx';

export default function Applications({
  applications = [],
  originalResumes = [],
  tailoredResumes = [],
  onUpdateApplication,
  onCreateApplication,
  onDeleteApplication,
  onAttachResume,
  onCreateTailoredForOpp,
  showToast
}) {
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'table' | 'history'
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeAppDetails, setActiveAppDetails] = useState(null);
  const [archiveModalData, setArchiveModalData] = useState(null);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [attachTargetApp, setAttachTargetApp] = useState(null);
  const [attachOriginalId, setAttachOriginalId] = useState('');
  const [attachTailoredId, setAttachTailoredId] = useState('');

  const handleOpenArchiveSnapshot = async (archiveId, appRow = null) => {
    if (!archiveId) return;
    setLoadingArchive(true);
    try {
      const res = await fetch(`/api/resume/archives/${archiveId}`);
      const data = await res.json();
      if (!res.ok || !data.archive) {
        showToast && showToast(data.error || 'Submitted resume archive unavailable.');
        return;
      }
      setArchiveModalData({ archive: data.archive, application: appRow });
    } catch (e) {
      showToast && showToast('Failed to load archived resume: ' + e.message);
    } finally {
      setLoadingArchive(false);
    }
  };
  const [newApp, setNewApp] = useState({
    title: '',
    company: '',
    compensation: '',
    stage: 'Saved',
    appliedDate: new Date().toISOString().split('T')[0],
    deadline: '',
    actualApplicationUrl: '',
    recruiterContact: '',
    interviewDate: '',
    nextAction: '',
    notes: ''
  });

  const ALL_STAGES = [
    'Saved',
    'Interested',
    'Preparing',
    'Ready to Apply',
    'Applied',
    'Assessment',
    'Interview',
    'HR Round',
    'Offer',
    'Rejected',
    'Withdrawn'
  ];

  const kanbanStages = useMemo(() => {
    const core = ['Saved', 'Interested', 'Ready to Apply', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
    const extras = [];
    if (applications.some(a => a.stage === 'Preparing')) extras.push('Preparing');
    if (applications.some(a => a.stage === 'HR Round')) extras.push('HR Round');
    if (extras.length === 0) return core;
    return [
      'Saved',
      'Interested',
      ...(extras.includes('Preparing') ? ['Preparing'] : []),
      'Ready to Apply',
      'Applied',
      'Assessment',
      'Interview',
      ...(extras.includes('HR Round') ? ['HR Round'] : []),
      'Offer',
      'Rejected',
      'Withdrawn'
    ];
  }, [applications]);

  const handleStageChange = async (appId, newStage) => {
    await onUpdateApplication(appId, { stage: newStage });
    if (activeAppDetails && activeAppDetails.id === appId) {
      setActiveAppDetails({ ...activeAppDetails, stage: newStage });
    }
  };

  const handleFieldUpdate = (field, value) => {
    if (!activeAppDetails) return;
    setActiveAppDetails({ ...activeAppDetails, [field]: value });
    onUpdateApplication(activeAppDetails.id, { [field]: value });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newApp.title || !newApp.company) return;
    await onCreateApplication({
      ...newApp,
      compensation: newApp.compensation?.trim() || null,
      actualApplicationUrl: newApp.actualApplicationUrl?.trim() || null,
      recruiterContact: newApp.recruiterContact?.trim() || null,
      interviewDate: newApp.interviewDate?.trim() || null,
      deadline: newApp.deadline?.trim() || null
    });
    setShowAddModal(false);
    setNewApp({
      title: '',
      company: '',
      compensation: '',
      stage: 'Saved',
      appliedDate: new Date().toISOString().split('T')[0],
      deadline: '',
      actualApplicationUrl: '',
      recruiterContact: '',
      interviewDate: '',
      nextAction: '',
      notes: ''
    });
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-brand-emerald" />
            <span>Application Command Center</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              {applications.length} Tracked
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Deduplicated 8-stage core pipeline (Saved through Offer/Withdrawn) with URLs, recruiter contacts, and interview tracking.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* View Switcher */}
          <div className="bg-[#141824] p-1 rounded-lg border border-[#1f2430] flex items-center">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${viewMode === 'kanban' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Pipeline</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${viewMode === 'table' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              onClick={() => setViewMode('history')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${viewMode === 'history' ? 'bg-[#222a3d] text-white' : 'text-gray-400 hover:text-white'}`}
            >
              <History className="w-3.5 h-3.5 text-brand-emerald" />
              <span>Submitted History</span>
            </button>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Application</span>
          </button>
        </div>
      </div>

      {/* Main Pipeline Display */}
      {viewMode === 'kanban' ? (
        <div className="flex gap-3.5 overflow-x-auto pb-4">
          {kanbanStages.map(stage => {
            const stageApps = applications.filter(a => a.stage === stage);
            return (
              <div
                key={stage}
                className="bg-[#0e111a] border border-[#1c2232] rounded-xl flex flex-col min-w-[235px] flex-1"
              >
                {/* Stage Header */}
                <div className="p-3 border-b border-[#1c2232] flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">{stage}</span>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#181d2a] text-gray-300">
                    {stageApps.length}
                  </span>
                </div>

                {/* Stage Cards */}
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[70vh]">
                  {stageApps.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-gray-500">
                      No applications
                    </div>
                  ) : (
                    stageApps.map(app => (
                      <div
                        key={app.id}
                        onClick={() => setActiveAppDetails(app)}
                        className="p-3 rounded-lg bg-[#141824] border border-[#202738] hover:border-brand-emerald/40 transition-all cursor-pointer space-y-2 group shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-brand-emerald truncate">{app.company}</span>
                          <span className="text-[10px] text-gray-400 font-mono shrink-0">{app.appliedDate || 'Pending'}</span>
                        </div>

                        <h4 className="text-xs font-semibold text-white group-hover:text-brand-emerald transition-colors line-clamp-2">
                          {app.title}
                        </h4>

                        {app.compensation && app.compensation !== 'Not disclosed' && (
                          <div className="text-[11px] text-gray-300 font-medium">
                            {app.compensation}
                          </div>
                        )}

                        {app.interviewDate && (
                          <div className="text-[10px] text-amber-300 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20 flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span className="truncate">Interview: {app.interviewDate}</span>
                          </div>
                        )}

                        {app.recruiterContact && (
                          <div className="text-[10px] text-sky-300 flex items-center gap-1 truncate">
                            <User className="w-3 h-3 shrink-0" />
                            <span className="truncate">{app.recruiterContact}</span>
                          </div>
                        )}

                        {app.nextAction && (
                          <div className="text-[10px] text-gray-400 bg-[#0e111a] p-1.5 rounded border border-[#181d2a] truncate">
                            Next: {app.nextAction}
                          </div>
                        )}

                        {app.submittedResumeArchiveId ? (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleOpenArchiveSnapshot(app.submittedResumeArchiveId, app); }}
                            className="w-full text-left text-[10px] px-2 py-1 rounded bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald flex items-center justify-between gap-1 hover:bg-brand-emerald/20"
                          >
                            <span className="truncate font-mono">✓ {app.submittedResumeFilename || 'Submitted Snapshot'}</span>
                            <Eye className="w-3 h-3 shrink-0" />
                          </button>
                        ) : (
                          <div className="text-[10px] text-gray-500 flex items-center justify-between px-1">
                            <span>Resume: Not recorded</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setAttachTargetApp(app);
                                setAttachOriginalId(originalResumes[0]?.id || '');
                                setAttachTailoredId('');
                              }}
                              className="text-sky-400 hover:underline"
                            >
                              Attach
                            </button>
                          </div>
                        )}

                        {/* Quick stage advance & Link */}
                        <div className="pt-2 border-t border-[#1c2232] flex items-center justify-between gap-1">
                          <select
                            value={app.stage}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleStageChange(app.id, e.target.value)}
                            className="bg-[#0e111a] border border-[#23293a] text-[10px] text-gray-300 rounded px-1.5 py-0.5 max-w-[125px]"
                          >
                            {ALL_STAGES.map(st => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1">
                            {app.actualApplicationUrl && (
                              <a
                                href={app.actualApplicationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-gray-400 hover:text-brand-emerald p-1"
                                title="Open Application URL"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); onDeleteApplication(app.id); }}
                              className="text-gray-400 hover:text-red-400 p-1"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="rounded-xl bg-[#111420] border border-[#1f2430] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141824] border-b border-[#1f2430] text-gray-400 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Role &amp; Company</th>
                <th className="py-3 px-4">Current Stage</th>
                <th className="py-3 px-4">Applied / Deadline</th>
                <th className="py-3 px-4">Resume Submitted</th>
                <th className="py-3 px-4">Recruiter / Interview</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181d2b]">
              {applications.map(app => (
                <tr key={app.id} className="hover:bg-[#141824] transition-colors">
                  <td className="py-3 px-4">
                    <div
                      onClick={() => setActiveAppDetails(app)}
                      className="font-bold text-white hover:text-brand-emerald cursor-pointer"
                    >
                      {app.title}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-0.5">
                      {app.company} &bull; {app.compensation || 'Not disclosed'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={app.stage}
                      onChange={(e) => handleStageChange(app.id, e.target.value)}
                      className="bg-[#161a26] border border-[#232a3d] rounded px-2 py-1 text-xs text-white"
                    >
                      {ALL_STAGES.map(st => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-gray-400 font-mono text-[11px]">
                    <div>Applied: {app.appliedDate || '-'}</div>
                    {app.deadline && <div className="text-gray-500">Due: {app.deadline}</div>}
                  </td>
                  <td className="py-3 px-4 text-[11px]">
                    {app.submittedResumeArchiveId ? (
                      <div className="space-y-0.5">
                        <div className="font-mono text-brand-emerald">{app.submittedResumeFilename} ({app.submittedResumeVersion || 'v1.0'})</div>
                        <div className="flex items-center gap-2 text-[10px]">
                          <button
                            onClick={() => handleOpenArchiveSnapshot(app.submittedResumeArchiveId, app)}
                            className="text-sky-400 hover:underline"
                          >
                            View Submitted Resume
                          </button>
                          <a href={`/api/resume/archives/${app.submittedResumeArchiveId}/download`} className="text-gray-300 hover:underline">
                            Download
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <span className="text-gray-500 italic">Not recorded</span>
                        <button
                          onClick={() => {
                            setAttachTargetApp(app);
                            setAttachOriginalId(originalResumes[0]?.id || '');
                            setAttachTailoredId('');
                          }}
                          className="block text-[10px] text-sky-400 hover:underline"
                        >
                          Attach / Tailor Resume
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-300 text-[11px]">
                    <div>{app.recruiterContact || 'Not specified'}</div>
                    {app.interviewDate && <div className="text-amber-300">Interview: {app.interviewDate}</div>}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    {app.actualApplicationUrl && (
                      <a
                        href={app.actualApplicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block p-1 rounded text-gray-400 hover:text-brand-emerald"
                        title="Open Application URL"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      onClick={() => onDeleteApplication(app.id)}
                      className="p-1 rounded text-gray-400 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Applied Jobs & Immutable Submitted Resume History View */
        <div className="space-y-4">
          {applications.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-[#111420] border border-[#1f2430] text-xs text-gray-400">
              No tracked applications yet.
            </div>
          ) : (
            applications.map(app => (
              <div key={app.id} className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-brand-emerald uppercase">{app.company}</span>
                    <span className="text-gray-500">&bull;</span>
                    <h3 className="text-sm font-bold text-white cursor-pointer hover:text-brand-emerald" onClick={() => setActiveAppDetails(app)}>{app.title}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#181d2a] text-gray-200 border border-[#252d42]">{app.stage}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 text-[11px] text-gray-300 pt-1">
                    <div>Applied Date: <strong className="font-mono text-white">{app.appliedDate || 'Pending / Not set'}</strong></div>
                    <div>Recruiter: <strong className="text-white">{app.recruiterContact || 'Not recorded'}</strong></div>
                    <div>Interview Date: <strong className="font-mono text-amber-300">{app.interviewDate || 'None scheduled'}</strong></div>
                    <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-3 pt-1">
                      {app.actualApplicationUrl && (
                        <a href={app.actualApplicationUrl} target="_blank" rel="noopener noreferrer" className="text-brand-emerald hover:underline inline-flex items-center gap-1">
                          <span>Employer Application URL</span> <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {app.jobDescriptionUrl && (
                        <a href={app.jobDescriptionUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline inline-flex items-center gap-1">
                          <span>Job Description Link</span> <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {app.notes && (
                    <div className="text-[11px] text-gray-400 bg-[#0d1018] p-2 rounded border border-[#1a2030]">Notes: {app.notes}</div>
                  )}
                </div>

                {/* Archived Submitted Resume Snapshot Box */}
                <div className="lg:w-96 p-4 rounded-xl bg-[#0d1018] border border-[#1d2436] space-y-2 shrink-0">
                  {app.submittedResumeArchiveId ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold text-brand-emerald tracking-wider">Immutable Submitted Resume</span>
                        {app.submittedAtsScore != null && (
                          <span className="font-mono font-bold text-brand-emerald">{app.submittedAtsScore}/100 ATS</span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-white font-mono truncate">{app.submittedResumeFilename}</div>
                      <div className="text-[11px] text-gray-400">
                        Version: <strong>{app.submittedResumeVersion || 'v1.0'}</strong> &bull; Source Original: <strong>{app.originalResumeFilename || 'Recorded'}</strong>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1.5">
                        <button
                          onClick={() => handleOpenArchiveSnapshot(app.submittedResumeArchiveId, app)}
                          disabled={loadingArchive}
                          className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Submitted Resume</span>
                        </button>
                        <a
                          href={`/api/resume/archives/${app.submittedResumeArchiveId}/download`}
                          className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-200 hover:text-white flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Snapshot</span>
                        </a>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Submitted Resume Status</div>
                      <div className="text-xs text-amber-300 font-medium">Not recorded — no submission archive linked</div>
                      <p className="text-[10px] text-gray-500">CareerOS never fabricates historical submissions. You may explicitly attach a source resume or tailor one now.</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={() => {
                            setAttachTargetApp(app);
                            setAttachOriginalId(originalResumes[0]?.id || '');
                            setAttachTailoredId('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] text-sky-400 hover:text-sky-300 flex items-center gap-1"
                        >
                          <Paperclip className="w-3 h-3" /> Attach Existing Resume
                        </button>
                        {app.opportunityId && onCreateTailoredForOpp && (
                          <button
                            onClick={() => onCreateTailoredForOpp({ id: app.opportunityId, title: app.title, company: app.company, actualApplicationUrl: app.actualApplicationUrl })}
                            className="px-2.5 py-1.5 rounded-lg bg-brand-emerald/15 border border-brand-emerald/30 text-brand-emerald font-semibold"
                          >
                            Create Tailored Copy
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Application Detail / Edit Modal */}
      {activeAppDetails && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-start justify-between pb-3 border-b border-[#1f2430]">
              <div>
                <span className="text-xs font-bold text-brand-emerald uppercase">{activeAppDetails.company}</span>
                <h2 className="text-lg font-bold text-white mt-0.5">{activeAppDetails.title}</h2>
              </div>
              <button onClick={() => setActiveAppDetails(null)} className="text-gray-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-gray-400 block mb-1">Pipeline Stage</label>
                <select
                  value={activeAppDetails.stage}
                  onChange={(e) => handleStageChange(activeAppDetails.id, e.target.value)}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                >
                  {ALL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Application Date</label>
                <input
                  type="date"
                  value={activeAppDetails.appliedDate || ''}
                  onChange={(e) => handleFieldUpdate('appliedDate', e.target.value)}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Interview Date</label>
                <input
                  type="date"
                  value={activeAppDetails.interviewDate || ''}
                  onChange={(e) => handleFieldUpdate('interviewDate', e.target.value)}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Deadline</label>
                <input
                  type="date"
                  value={activeAppDetails.deadline || ''}
                  onChange={(e) => handleFieldUpdate('deadline', e.target.value)}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-gray-400 block mb-1">Application URL</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={activeAppDetails.actualApplicationUrl || ''}
                    onChange={(e) => handleFieldUpdate('actualApplicationUrl', e.target.value)}
                    placeholder="https://boards.greenhouse.io/..."
                    className="flex-1 bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                  {activeAppDetails.actualApplicationUrl && (
                    <a
                      href={activeAppDetails.actualApplicationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-[#161a26] border border-[#23293a] text-brand-emerald hover:bg-[#1e2436] flex items-center gap-1"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Recruiter Contact</label>
                <input
                  type="text"
                  value={activeAppDetails.recruiterContact || ''}
                  onChange={(e) => handleFieldUpdate('recruiterContact', e.target.value)}
                  placeholder="Name / email / LinkedIn"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Next Action Required</label>
                <input
                  type="text"
                  value={activeAppDetails.nextAction || ''}
                  onChange={(e) => handleFieldUpdate('nextAction', e.target.value)}
                  placeholder="e.g. Revise System Design on Friday"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-400 block mb-1">Personal Application Notes</label>
              <textarea
                rows={3}
                value={activeAppDetails.notes || ''}
                onChange={(e) => handleFieldUpdate('notes', e.target.value)}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-3 text-xs text-white"
              />
            </div>

            {/* Recorded Submitted Resume Section */}
            <div className="p-3.5 rounded-xl bg-[#141824] border border-[#1f2430] text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Submitted Resume Record</span>
                {activeAppDetails.submittedAtsScore != null && (
                  <span className="font-mono text-brand-emerald font-bold">Submission ATS: {activeAppDetails.submittedAtsScore}/100</span>
                )}
              </div>
              {activeAppDetails.submittedResumeArchiveId ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-white font-semibold">{activeAppDetails.submittedResumeFilename} ({activeAppDetails.submittedResumeVersion || 'v1.0'})</div>
                    <div className="text-[11px] text-gray-400">Source Original: {activeAppDetails.originalResumeFilename || 'Recorded'}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenArchiveSnapshot(activeAppDetails.submittedResumeArchiveId, activeAppDetails)}
                      className="px-2.5 py-1 rounded bg-brand-emerald text-black font-semibold flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" /> View Submitted Resume
                    </button>
                    <a
                      href={`/api/resume/archives/${activeAppDetails.submittedResumeArchiveId}/download`}
                      className="px-2.5 py-1 rounded bg-[#1b202e] text-gray-200 flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-300">Resume submitted: Not recorded (not substituted with current original)</span>
                  <button
                    onClick={() => {
                      setAttachTargetApp(activeAppDetails);
                      setAttachOriginalId(originalResumes[0]?.id || '');
                      setAttachTailoredId('');
                    }}
                    className="px-2.5 py-1 rounded bg-[#1b202e] text-sky-400 hover:underline shrink-0"
                  >
                    Attach Resume
                  </button>
                </div>
              )}
            </div>

            {/* Timeline history */}
            {activeAppDetails.timeline && activeAppDetails.timeline.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Stage Timeline History</span>
                </h4>
                <div className="space-y-1.5 text-xs bg-[#141824] p-3 rounded-lg border border-[#1f2430] max-h-36 overflow-y-auto">
                  {activeAppDetails.timeline.map((event, idx) => (
                    <div key={idx} className="flex items-center justify-between text-gray-300 py-0.5 border-b border-[#1b202e] last:border-0">
                      <span><strong>{event.status}</strong> - {event.note}</span>
                      <span className="font-mono text-gray-400 text-[10px]">{event.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-3 border-t border-[#1f2430]">
              <button
                onClick={() => { onDeleteApplication(activeAppDetails.id); setActiveAppDetails(null); }}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Delete Application
              </button>
              <button
                onClick={() => setActiveAppDetails(null)}
                className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Application Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 overflow-y-auto">
          <form onSubmit={handleCreate} className="w-full max-w-md bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Track New Job / Internship Application</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-gray-400 block mb-1">Company Name</label>
                  <input
                    type="text"
                    required
                    value={newApp.company}
                    onChange={(e) => setNewApp({ ...newApp, company: e.target.value })}
                    placeholder="e.g. Microsoft, Google, Swiggy"
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Job Title</label>
                  <input
                    type="text"
                    required
                    value={newApp.title}
                    onChange={(e) => setNewApp({ ...newApp, title: e.target.value })}
                    placeholder="e.g. Software Engineer"
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Application URL</label>
                <input
                  type="url"
                  value={newApp.actualApplicationUrl}
                  onChange={(e) => setNewApp({ ...newApp, actualApplicationUrl: e.target.value })}
                  placeholder="https://careers.company.com/jobs/..."
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-gray-400 block mb-1">Initial Stage</label>
                  <select
                    value={newApp.stage}
                    onChange={(e) => setNewApp({ ...newApp, stage: e.target.value })}
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  >
                    {ALL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-gray-400 block mb-1">Application Date</label>
                  <input
                    type="date"
                    value={newApp.appliedDate}
                    onChange={(e) => setNewApp({ ...newApp, appliedDate: e.target.value })}
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-gray-400 block mb-1">Interview Date (Optional)</label>
                  <input
                    type="date"
                    value={newApp.interviewDate}
                    onChange={(e) => setNewApp({ ...newApp, interviewDate: e.target.value })}
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Deadline (Optional)</label>
                  <input
                    type="date"
                    value={newApp.deadline}
                    onChange={(e) => setNewApp({ ...newApp, deadline: e.target.value })}
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-gray-400 block mb-1">Recruiter Contact</label>
                  <input
                    type="text"
                    value={newApp.recruiterContact}
                    onChange={(e) => setNewApp({ ...newApp, recruiterContact: e.target.value })}
                    placeholder="Name or email"
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Compensation (Optional)</label>
                  <input
                    type="text"
                    value={newApp.compensation}
                    onChange={(e) => setNewApp({ ...newApp, compensation: e.target.value })}
                    placeholder="If disclosed"
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Next Action Required</label>
                <input
                  type="text"
                  value={newApp.nextAction}
                  onChange={(e) => setNewApp({ ...newApp, nextAction: e.target.value })}
                  placeholder="e.g. Follow up on portal / solve OA"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={newApp.notes}
                  onChange={(e) => setNewApp({ ...newApp, notes: e.target.value })}
                  placeholder="Resume tailored, referral status..."
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#1f2430]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#141824] text-gray-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold text-xs hover:bg-emerald-400"
              >
                Track Application
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Immutable Archived Submitted Resume Viewer Modal */}
      {archiveModalData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-center items-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 shadow-2xl space-y-4 my-8">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1f2430]">
              <div>
                <div className="text-[11px] font-bold text-brand-emerald uppercase tracking-wider">
                  Immutable Submitted Resume Snapshot (Read-Only Archive)
                </div>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  {archiveModalData.archive.submittedFilename} (v{archiveModalData.archive.submittedVersionNumber || 1})
                </h2>
                <div className="text-xs text-gray-400 mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono">
                  <span>Submitted: {new Date(archiveModalData.archive.submittedAt).toLocaleString()}</span>
                  <span>Source Original: {archiveModalData.archive.originalFilename}</span>
                  {archiveModalData.archive.atsScoreAtSubmission != null && (
                    <span className="text-brand-emerald font-bold">Submission ATS: {archiveModalData.archive.atsScoreAtSubmission}/100</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/resume/archives/${archiveModalData.archive.id}/download`}
                  className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Exact Snapshot</span>
                </a>
                <button onClick={() => setArchiveModalData(null)} className="p-1.5 text-gray-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="max-h-[75vh] overflow-y-auto">
              <ResumeDocumentPreview
                content={archiveModalData.archive.immutableContentSnapshot || {}}
                titleNote={`Archived Snapshot • ${archiveModalData.archive.submittedFilename}`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Attach Existing Resume / Create Tailored Modal for Legacy Records */}
      {attachTargetApp && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-center items-center p-4">
          <div className="w-full max-w-md bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Attach Resume to {attachTargetApp.company}</h3>
              <button onClick={() => setAttachTargetApp(null)} className="text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-gray-400">
              Record which resume snapshot applies to <strong>{attachTargetApp.title}</strong> without changing your immutable originals.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-gray-400 block mb-1">Attach Original Source Resume Copy</label>
                <select
                  value={attachOriginalId}
                  onChange={(e) => { setAttachOriginalId(e.target.value); setAttachTailoredId(''); }}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                >
                  <option value="">-- Select Original Resume --</option>
                  {originalResumes.map(r => (
                    <option key={r.id} value={r.id}>{r.filename} ({r.atsScore}/100)</option>
                  ))}
                </select>
              </div>

              {tailoredResumes.length > 0 && (
                <div>
                  <label className="text-gray-400 block mb-1">Or Link Existing Tailored Copy</label>
                  <select
                    value={attachTailoredId}
                    onChange={(e) => { setAttachTailoredId(e.target.value); if (e.target.value) setAttachOriginalId(''); }}
                    className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                  >
                    <option value="">-- Select Tailored Copy --</option>
                    {tailoredResumes.map(t => (
                      <option key={t.id} value={t.id}>{t.filename} — {t.company} ({t.tailoredScore}/100)</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-[#1f2430]">
              {attachTargetApp.opportunityId && onCreateTailoredForOpp && (
                <button
                  type="button"
                  onClick={() => {
                    const oppObj = { id: attachTargetApp.opportunityId, title: attachTargetApp.title, company: attachTargetApp.company, actualApplicationUrl: attachTargetApp.actualApplicationUrl };
                    setAttachTargetApp(null);
                    onCreateTailoredForOpp(oppObj);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-brand-emerald/30 text-brand-emerald font-semibold"
                >
                  Tailor New Copy
                </button>
              )}
              <div className="flex gap-2 ml-auto">
                <button type="button" onClick={() => setAttachTargetApp(null)} className="px-3 py-1.5 rounded-lg bg-[#141824] text-gray-300">Cancel</button>
                <button
                  type="button"
                  disabled={(!attachOriginalId && !attachTailoredId) || !onAttachResume}
                  onClick={async () => {
                    await onAttachResume(attachTargetApp.id, {
                      originalResumeId: attachOriginalId || undefined,
                      tailoredResumeId: attachTailoredId || undefined
                    });
                    setAttachTargetApp(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold disabled:opacity-50"
                >
                  Archive &amp; Link
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
