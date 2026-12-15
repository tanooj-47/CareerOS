import React, { useState, useEffect } from 'react';
import {
  RotateCcw, Calendar, Upload, FileText, Download, Trash2,
  Play, CheckCircle2, AlertTriangle, RefreshCw, Sparkles, Clock
} from 'lucide-react';

export default function RevisionCenterPanel({
  showToast,
  onRefreshAnalytics,
  initialTopicKey = null,
  onClearInitialTopicKey
}) {
  const [data, setData] = useState(null);
  const [activeBucket, setActiveBucket] = useState('due'); // 'due' | 'upcoming' | 'completed' | 'notes'
  const [loading, setLoading] = useState(true);

  // Personal study notes upload form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTopicKeys, setNoteTopicKeys] = useState([]);
  const [noteSubtopics, setNoteSubtopics] = useState('');
  const [noteRawText, setNoteRawText] = useState('');
  const [uploadingNote, setUploadingNote] = useState(false);
  const [previewNote, setPreviewNote] = useState(null);

  // Interactive Revision Interview Session
  const [activeSession, setActiveSession] = useState(null);
  const [revAnswer, setRevAnswer] = useState('');
  const [revFollowUp, setRevFollowUp] = useState('');
  const [revConfidence, setRevConfidence] = useState(4);
  const [submittingTurn, setSubmittingTurn] = useState(false);

  const tzOffset = new Date().getTimezoneOffset();

  const loadRevisions = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/prep/revisions?timezoneOffsetMinutes=${tzOffset}`);
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRevisions();
  }, []);

  useEffect(() => {
    if (initialTopicKey) {
      handleStartRevision({ topicKey: initialTopicKey });
      onClearInitialTopicKey && onClearInitialTopicKey();
    }
  }, [initialTopicKey]);

  const handleUploadNoteFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNote(true);
    try {
      const form = new FormData();
      form.append('noteFile', file);
      if (noteTitle) form.append('title', noteTitle);
      form.append('topicKeys', JSON.stringify(noteTopicKeys));
      form.append('subtopics', noteSubtopics);

      const res = await fetch('/api/prep/notes', { method: 'POST', body: form });
      const resJson = await res.json();
      if (res.ok && resJson.note) {
        showToast && showToast(`Stored personal notes "${resJson.note.title}" (${resJson.note.extractionStatus}).`);
        setNoteTitle('');
        setNoteSubtopics('');
        await loadRevisions();
      } else {
        showToast && showToast(resJson.error || 'Note upload failed');
      }
    } finally {
      setUploadingNote(false);
      e.target.value = '';
    }
  };

  const handleSaveTextNote = async (e) => {
    e.preventDefault();
    if (!noteRawText.trim()) return;
    setUploadingNote(true);
    try {
      const res = await fetch('/api/prep/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: noteTitle || 'Study Notes',
          topicKeys: noteTopicKeys,
          subtopics: noteSubtopics.split(',').map(s => s.trim()).filter(Boolean),
          rawText: noteRawText
        })
      });
      const json = await res.json();
      if (res.ok && json.note) {
        showToast && showToast(`Saved markdown study note "${json.note.title}".`);
        setNoteTitle('');
        setNoteRawText('');
        setNoteSubtopics('');
        await loadRevisions();
      } else {
        showToast && showToast(json.error || 'Failed to save notes');
      }
    } finally {
      setUploadingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    await fetch(`/api/prep/notes/${noteId}`, { method: 'DELETE' });
    if (previewNote?.id === noteId) setPreviewNote(null);
    await loadRevisions();
    showToast && showToast('Deleted study note.');
  };

  const handleStartRevision = async ({ scheduleId = null, topicKey = null }) => {
    const res = await fetch('/api/prep/revisions/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheduleId, topicKey })
    });
    const json = await res.json();
    if (res.ok && json.session) {
      setActiveSession(json.session);
      setRevAnswer('');
      setRevFollowUp('');
      onRefreshAnalytics && onRefreshAnalytics();
    } else {
      showToast && showToast(json.error || 'Could not start revision session');
    }
  };

  const handleSubmitRevisionTurn = async (e) => {
    e.preventDefault();
    if (!activeSession || !revAnswer.trim()) return;
    setSubmittingTurn(true);
    try {
      const res = await fetch(`/api/prep/revisions/session/${activeSession.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answer: revAnswer,
          followUpAnswer: revFollowUp || null,
          confidenceRating: revConfidence,
          timezoneOffsetMinutes: tzOffset
        })
      });
      const json = await res.json();
      if (res.ok && json.session) {
        setActiveSession(json.session);
        setRevAnswer('');
        setRevFollowUp('');
        if (json.completed) {
          showToast && showToast(json.session.finalReport?.summaryVerdict || 'Revision session completed!');
          await loadRevisions();
          onRefreshAnalytics && onRefreshAnalytics();
        }
      } else {
        showToast && showToast(json.error || 'Submission error');
      }
    } finally {
      setSubmittingTurn(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-gray-400">Loading 3-day spaced revision engine...</div>;
  }

  const dueCombined = [...(data?.overdue || []), ...(data?.dueToday || [])];
  const upcoming = data?.upcoming || [];
  const completed = data?.completed || [];
  const needsExtra = data?.needsAdditional || [];
  const notes = data?.studyNotes || [];
  const catalog = data?.topicsCatalog || [];

  const renderScheduleCard = (r, badgeLabel, badgeClass) => (
    <div key={r.id} className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${badgeClass}`}>{badgeLabel}</span>
          <span className="text-[10px] font-mono text-gray-400 uppercase">{r.track} • Cycle #{r.cycleNumber}</span>
        </div>
        <div className="font-bold text-white text-sm">{r.topicTitle}</div>
        <div className="text-[11px] text-gray-400 font-mono">
          Learned: <strong className="text-gray-200">{r.learnedLocalDate}</strong> → Scheduled Revision: <strong className="text-brand-emerald">{r.dueLocalDate}</strong>
        </div>
        <div className="text-[10px] text-gray-500">{r.triggerReason}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {r.score !== null && r.score !== undefined && (
          <span className="px-2 py-1 rounded bg-[#161c2c] font-mono text-sky-300">Score: {r.score}%</span>
        )}
        <button
          onClick={() => handleStartRevision({ scheduleId: r.id, topicKey: r.topicKey })}
          className="px-3.5 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Start Revision</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#111420] border border-amber-800/40">
          <div className="text-[10px] text-amber-300 uppercase font-mono">Due Today + Overdue</div>
          <div className="text-xl font-bold text-white mt-0.5">{dueCombined.length}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430]">
          <div className="text-[10px] text-sky-300 uppercase font-mono">Upcoming (+3d Window)</div>
          <div className="text-xl font-bold text-white mt-0.5">{upcoming.length}</div>
        </div>
        <button
          type="button"
          onClick={() => setActiveBucket('needs_extra')}
          className="text-left p-3.5 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-rose-600/50 transition-colors"
        >
          <div className="text-[10px] text-rose-300 uppercase font-mono">Needs Extra Practice</div>
          <div className="text-xl font-bold text-white mt-0.5">{needsExtra.length}</div>
        </button>
        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430]">
          <div className="text-[10px] text-brand-emerald uppercase font-mono">Completed Revisions</div>
          <div className="text-xl font-bold text-white mt-0.5">{completed.length}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430]">
          <div className="text-[10px] text-indigo-300 uppercase font-mono">Uploaded Study Notes</div>
          <div className="text-xl font-bold text-white mt-0.5">{notes.length}</div>
        </div>
      </div>

      {/* Interactive Multi-Turn Revision Interview Session */}
      {activeSession && (
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#131928] to-[#0d111a] border border-brand-emerald/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1f293d]">
            <div>
              <span className="text-[10px] font-mono text-brand-emerald uppercase">
                Intelligent Revision Interview • {activeSession.track.toUpperCase()}
              </span>
              <h3 className="text-base font-bold text-white">{activeSession.topicTitle}</h3>
              {activeSession.usedPersonalNotes?.length > 0 && (
                <div className="text-[11px] text-sky-300 mt-0.5">
                  Grounded in your uploaded notes: {activeSession.usedPersonalNotes.map(n => n.filename).join(', ')}
                </div>
              )}
            </div>
            <button onClick={() => setActiveSession(null)} className="px-3 py-1 rounded bg-[#182032] text-xs text-gray-300">
              Close Session
            </button>
          </div>

          {/* Prior Turn Evaluations */}
          {activeSession.turns?.map((t, i) => (
            <div key={i} className="p-3 rounded-xl bg-[#0c1018] border border-[#1d273b] text-xs space-y-1.5">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-sky-300">Q{i + 1}: {t.questionType} ({t.groundedIn})</span>
                <span className="text-brand-emerald font-bold">{t.score}% ({t.correctnessRating})</span>
              </div>
              <div className="text-gray-400">Your answer evaluated: {t.depthRating}</div>
              {t.missingConcepts?.length > 0 && (
                <div className="text-amber-300">Gap probed: {t.missingConcepts.join(', ')}</div>
              )}
              <div className="text-gray-300 bg-[#121826] p-2 rounded">
                <strong className="text-brand-emerald">Ideal Explanation: </strong>{t.explanation}
              </div>
            </div>
          ))}

          {activeSession.status === 'completed' && activeSession.finalReport ? (
            <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-700/40 space-y-2 text-xs">
              <div className="text-base font-bold text-brand-emerald">
                Revision Report — Score: {activeSession.finalReport.overallScore}%
              </div>
              <p className="text-gray-200">{activeSession.finalReport.summaryVerdict}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-2.5 rounded bg-[#0c1118]">
                  <strong className="text-emerald-300 block mb-1">Concepts Understood</strong>
                  <div className="text-gray-300">{activeSession.finalReport.conceptsUnderstood.join(', ') || 'None fully confirmed yet'}</div>
                </div>
                <div className="p-2.5 rounded bg-[#140e13]">
                  <strong className="text-rose-300 block mb-1">Misconceptions / Weak Areas</strong>
                  <div className="text-gray-300">{activeSession.finalReport.weakAreas.join(', ') || 'None flagged'}</div>
                </div>
              </div>
              {activeSession.finalReport.recommendedNextRevision && (
                <div className="text-[11px] font-mono text-sky-300">
                  Next Scheduled Revision: {activeSession.finalReport.recommendedNextRevision.dueLocalDate} ({activeSession.finalReport.recommendedNextRevision.reason})
                </div>
              )}
            </div>
          ) : (
            (() => {
              const curQ = activeSession.questionQueue?.[activeSession.currentIndex];
              if (!curQ) return null;
              return (
                <form onSubmit={handleSubmitRevisionTurn} className="space-y-3 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-mono text-gray-400">
                    <span>Question {activeSession.currentIndex + 1} of {activeSession.questionQueue.length} • {curQ.questionType}</span>
                    <span className="text-sky-300">Source: {curQ.groundedIn}</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0a0d14] border border-[#1f2637] text-sm text-white leading-relaxed">
                    {curQ.prompt}
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={revAnswer}
                    onChange={(e) => setRevAnswer(e.target.value)}
                    placeholder="Explain the core mechanism, edge case/counterexample, complexity, and trade-offs cleanly (answer is evaluated live before revealing model explanation)..."
                    className="w-full bg-[#090c12] border border-[#232b3e] rounded-xl p-3 text-white font-mono"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="text-gray-400 flex items-center gap-2">
                      <span>Self-Confidence (1-5):</span>
                      <input type="number" min={1} max={5} value={revConfidence} onChange={(e) => setRevConfidence(e.target.value)} className="w-16 bg-[#161a26] border border-[#242c40] rounded px-2 py-1 text-white" />
                    </label>
                    <button
                      type="submit"
                      disabled={submittingTurn}
                      className="px-4 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {submittingTurn ? 'Evaluating Recall...' : 'Submit Revision Answer'}
                    </button>
                  </div>
                </form>
              );
            })()
          )}
        </div>
      )}

      {/* Bucket Tabs */}
      <div className="bg-[#141824] p-1 rounded-xl border border-[#1f2430] flex flex-wrap gap-1 w-fit text-xs">
        {[
          { id: 'due', label: `Due & Overdue (${dueCombined.length})` },
          { id: 'needs_extra', label: `Extra Practice (${needsExtra.length})` },
          { id: 'upcoming', label: `Upcoming (+3d) (${upcoming.length})` },
          { id: 'completed', label: `Completed (${completed.length})` },
          { id: 'notes', label: `Personal Study Notes (${notes.length})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveBucket(tab.id)}
            className={`px-3 py-1.5 rounded-lg font-medium ${activeBucket === tab.id ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300 hover:text-white'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bucket Contents */}
      {activeBucket === 'due' && (
        <div className="space-y-3">
          {dueCombined.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
              No overdue or due-today revisions right now. Complete topics in DSA / CS / System Design to automatically schedule revisions 3 calendar days ahead!
            </div>
          ) : (
            dueCombined.map(r => renderScheduleCard(
              r,
              r.daysUntilDue < 0 ? `OVERDUE (${Math.abs(r.daysUntilDue)}d)` : 'DUE TODAY',
              r.daysUntilDue < 0 ? 'bg-rose-950/60 text-rose-300 border border-rose-700/40' : 'bg-amber-950/60 text-amber-300 border border-amber-700/40'
            ))
          )}
        </div>
      )}

      {activeBucket === 'needs_extra' && (
        <div className="space-y-3">
          {needsExtra.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
              No weak-score reinforcement revisions pending right now.
            </div>
          ) : (
            needsExtra.map(r => renderScheduleCard(
              r,
              r.daysUntilDue <= 0 ? 'EXTRA PRACTICE DUE' : `EXTRA PRACTICE IN ${r.daysUntilDue}D`,
              'bg-rose-950/60 text-rose-300 border border-rose-700/40'
            ))
          )}
        </div>
      )}

      {activeBucket === 'upcoming' && (
        <div className="space-y-3">
          {upcoming.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
              No upcoming revisions queued yet. Completing any topic schedules its revision exactly 3 local calendar days later.
            </div>
          ) : (
            upcoming.map(r => renderScheduleCard(r, `IN ${r.daysUntilDue} DAY(S)`, 'bg-sky-950/60 text-sky-300 border border-sky-700/40'))
          )}
        </div>
      )}

      {activeBucket === 'completed' && (
        <div className="space-y-3">
          {completed.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
              No completed revision sessions recorded yet.
            </div>
          ) : (
            completed.map(r => renderScheduleCard(r, 'COMPLETED', 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/40'))
          )}
        </div>
      )}

      {activeBucket === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Upload / Link Study Notes Form */}
          <form onSubmit={handleSaveTextNote} className="lg:col-span-5 p-4 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-brand-emerald" />
              <span>Upload / Associate Study Notes</span>
            </h3>
            <p className="text-[11px] text-gray-400">
              Upload `.pdf`, `.docx`, `.txt`, `.md` or paste notes cleanly. Parsed notes supplement curriculum material during "Start Revision" interviews.
            </p>
            <div>
              <label className="text-gray-400 block mb-1">Note Title</label>
              <input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="e.g. Dynamic Programming Space Opt Notes" className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Associate Curriculum Topics</label>
              <div className="max-h-32 overflow-y-auto p-2 rounded-lg bg-[#0d1018] border border-[#1c2233] space-y-1">
                {catalog.map(c => {
                  const checked = noteTopicKeys.includes(c.topicKey);
                  return (
                    <label key={c.topicKey} className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNoteTopicKeys(prev => checked ? prev.filter(x => x !== c.topicKey) : [...prev, c.topicKey])}
                      />
                      <span className="truncate">[{c.track.toUpperCase()}] {c.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Subtopics (optional comma-separated)</label>
              <input value={noteSubtopics} onChange={(e) => setNoteSubtopics(e.target.value)} placeholder="0/1 Knapsack, Backward loop" className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Upload File (PDF, DOCX, TXT, MD)</label>
              <input type="file" accept=".pdf,.docx,.txt,.md" disabled={uploadingNote} onChange={handleUploadNoteFile} className="w-full text-[11px] text-gray-300" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Or Paste Markdown / Study Text</label>
              <textarea rows={3} value={noteRawText} onChange={(e) => setNoteRawText(e.target.value)} placeholder="Key invariants, trade-offs, mistakes..." className="w-full bg-[#0d1018] border border-[#232a3d] rounded-lg p-2 text-white font-mono" />
            </div>
            <button type="submit" disabled={uploadingNote} className="w-full py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50">
              {uploadingNote ? 'Processing...' : 'Save Text / Markdown Notes'}
            </button>
          </form>

          {/* Stored Notes List & Preview */}
          <div className="lg:col-span-7 space-y-3">
            {notes.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
                No study notes uploaded yet.
              </div>
            ) : (
              notes.map(n => (
                <div key={n.id} className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-white">{n.title}</div>
                      <div className="text-[10px] font-mono text-gray-400">{n.originalFilename} ({n.fileType?.toUpperCase()}) • {n.extractionStatus}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => setPreviewNote(previewNote?.id === n.id ? null : n)} className="px-2 py-1 rounded bg-[#161a26] border border-[#242c40] text-sky-300">
                        {previewNote?.id === n.id ? 'Hide Text' : 'Preview'}
                      </button>
                      <a href={`/api/prep/notes/${n.id}/download`} className="px-2 py-1 rounded bg-[#161a26] border border-[#242c40] text-brand-emerald">
                        Download
                      </a>
                      <button onClick={() => handleDeleteNote(n.id)} className="px-2 py-1 rounded bg-rose-950/30 border border-rose-800/40 text-rose-300">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {n.extractedKeywords?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {n.extractedKeywords.slice(0, 8).map((kw, i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded bg-[#161d2e] text-[10px] text-sky-300 font-mono">{kw}</span>
                      ))}
                    </div>
                  )}
                  <div className="text-[11px] text-gray-400">{n.extractionMessage}</div>
                  {previewNote?.id === n.id && (
                    <pre className="p-3 rounded-lg bg-[#090c12] border border-[#1f2637] text-[11px] text-gray-200 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono">
                      {n.extractedText || 'No readable text extracted.'}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
