import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import DetailDrawer from './components/DetailDrawer.jsx';

import Dashboard from './pages/Dashboard.jsx';
import Jobs from './pages/Jobs.jsx';
import Internships from './pages/Internships.jsx';
import RemoteJobs from './pages/RemoteJobs.jsx';
import Companies from './pages/Companies.jsx';
import Recruiters from './pages/Recruiters.jsx';
import MassHiring from './pages/MassHiring.jsx';
import Applications from './pages/Applications.jsx';
import ResumeIntelligence from './pages/ResumeIntelligence.jsx';
import GitHubPortfolio from './pages/GitHubPortfolio.jsx';
import InterviewPrep from './pages/InterviewPrep.jsx';
import AptitudePractice from './pages/AptitudePractice.jsx';
import CareerRoadmaps from './pages/CareerRoadmaps.jsx';
import ProfileSettings from './pages/ProfileSettings.jsx';
import SourceCoverageModal from './components/SourceCoverageModal.jsx';
import ApplyPrepModal from './components/ApplyPrepModal.jsx';
import AuthGate from './components/AuthGate.jsx';

export default function App() {
  const [currentSpace, setCurrentSpace] = useState('jobs'); // 'jobs' | 'prep' | 'tools'
  const [activeTab, setActiveTab] = useState('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [darkMode, setDarkMode] = useState(true);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [internships, setInternships] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [recruiters, setRecruiters] = useState([]);
  const [massHiring, setMassHiring] = useState([]);
  const [applications, setApplications] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [profile, setProfile] = useState(null);
  const [dsaQuestions, setDsaQuestions] = useState([]);
  const [interviewQuestions, setInterviewQuestions] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [tailoredResumes, setTailoredResumes] = useState([]);
  const [submittedArchives, setSubmittedArchives] = useState([]);
  const [resumeRoleTaxonomy, setResumeRoleTaxonomy] = useState([]);
  const [pendingTailorOpportunity, setPendingTailorOpportunity] = useState(null);
  const [templates, setTemplates] = useState([]);

  // Detail Drawer state
  const [drawerItem, setDrawerItem] = useState(null);
  const [drawerType, setDrawerType] = useState('job');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCoverageOpen, setIsCoverageOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [applyPrepState, setApplyPrepState] = useState({ isOpen: false, mode: 'prep', opportunity: null });
  const [authChecked, setAuthChecked] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [ownerInitialized, setOwnerInitialized] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSyncSources = async () => {
    try {
      setIsSyncing(true);
      showToast('Syncing real-time vacancies from Greenhouse, Lever, and official portals...');
      const res = await fetch('/api/opportunities/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || `Source sync unavailable (${res.status})`);
        return;
      }
      const added = data.syncRun?.newAdded ?? data.newAdded ?? 0;
      const updated = data.syncRun?.updatedCount ?? 0;
      showToast(`Sync complete! Added ${added} new, updated ${updated} opportunities.`);
      await refreshAllData();
    } catch (e) {
      console.error('Sync failed:', e);
      showToast('Failed to sync opportunities: ' + e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Initial Data Fetch (staggered in small waves to avoid spiking free-tier backend memory)
  const refreshAllData = async () => {
    try {
      const fetchJson = async (url, fallback = {}) => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const r = await fetch(url);
            if (r.ok) return await r.json();
            if (r.status < 500 || attempt === 1) return fallback;
          } catch {
            if (attempt === 1) return fallback;
          }
          await new Promise(res => setTimeout(res, 700));
        }
        return fallback;
      };

      const [statsRes, profRes, appRes, recsRes, resumeRes, remRes] = await Promise.all([
        fetchJson('/api/stats', null),
        fetchJson('/api/profile', null),
        fetchJson('/api/applications', {}),
        fetchJson('/api/recommendations', null),
        fetchJson('/api/resume', {}),
        fetchJson('/api/reminders', {})
      ]);

      if (statsRes) setStats(statsRes);
      if (profRes) setProfile(profRes);
      setApplications(appRes.applications || []);
      if (recsRes) setRecommendations(recsRes);
      setResumes(resumeRes.originalResumes || resumeRes.resumes || []);
      setTailoredResumes(resumeRes.tailoredResumes || []);
      setSubmittedArchives(resumeRes.submittedResumeArchives || []);
      setResumeRoleTaxonomy(resumeRes.roleTaxonomy || []);
      setReminders(remRes.reminders || []);

      const [jobsRes, internRes, compRes, recRes, massRes] = await Promise.all([
        fetchJson('/api/jobs?compact=1', {}),
        fetchJson('/api/internships?compact=1', {}),
        fetchJson('/api/companies', {}),
        fetchJson('/api/recruiters', {}),
        fetchJson('/api/mass-hiring', {})
      ]);

      setJobs(jobsRes.jobs || []);
      setInternships(internRes.internships || []);
      setCompanies(compRes.companies || []);
      setRecruiters(recRes.recruiters || []);
      setMassHiring(massRes.drives || []);

      const [dsaRes, iqRes, rmRes, tplRes] = await Promise.all([
        fetchJson('/api/prep/dsa', {}),
        fetchJson('/api/prep/interview', {}),
        fetchJson('/api/roadmaps', {}),
        fetchJson('/api/resume/templates', [])
      ]);

      setDsaQuestions(dsaRes.questions || []);
      setInterviewQuestions(iqRes.questions || []);
      setRoadmaps(rmRes.roadmaps || []);
      setTemplates(Array.isArray(tplRes) ? tplRes : []);
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) {
          setBackendAvailable(false);
          return;
        }
        const data = await r.json();
        setBackendAvailable(true);
        setOwnerInitialized(Boolean(data?.ownerInitialized));
        if (data?.authenticated && data?.user) {
          setAuthUser(data.user);
          refreshAllData();
        }
      })
      .catch(() => {
        setBackendAvailable(false);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthUser(null);
    setApplications([]);
    setResumes([]);
    setTailoredResumes([]);
    setProfile(null);
  };

  // Handlers
  const handleToggleSave = async (id, type) => {
    try {
      const endpoint = type === 'job' ? `/api/jobs/${id}/save` : `/api/internships/${id}/save`;
      const res = await fetch(endpoint, { method: 'PATCH' });
      const data = await res.json();
      
      if (type === 'job') {
        setJobs(jobs.map(j => j.id === id ? { ...j, isSaved: data.isSaved } : j));
      } else {
        setInternships(internships.map(i => i.id === id ? { ...i, isSaved: data.isSaved } : i));
      }
      if (drawerItem && drawerItem.id === id) {
        setDrawerItem({ ...drawerItem, isSaved: data.isSaved });
      }

      showToast(data.isSaved ? 'Opportunity saved to your bookmarks!' : 'Opportunity removed from bookmarks.');
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleApplyNow = async (item, target, tailoredResumeId = null) => {
    const destUrl = target?.targetUrl || item.actualApplicationUrl || item.originalListingUrl;
    if (!destUrl) {
      showToast('Application link could not be verified.');
      return;
    }
    try {
      window.open(destUrl, '_blank', 'noopener,noreferrer');
    } catch {}
    try {
      await fetch('/api/applications/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityId: item.opportunityId || (item.source !== 'application' ? item.id : null),
          applicationId: item.source === 'application' ? item.id : (item.linkedApplicationId || null),
          title: item.title,
          company: item.company,
          targetUrl: destUrl,
          tailoredResumeId,
          source: item.source
        })
      });
    } catch {}
    setApplyPrepState({ isOpen: true, mode: 'confirm', opportunity: item });
  };

  const handleOpenApplyPrep = (item) => {
    setApplyPrepState({ isOpen: true, mode: 'prep', opportunity: item });
  };

  const handleConfirmAppliedFromModal = async ({ opportunity, tailoredResumeId, originalResumeId, appliedDate, notes, targetUrl }) => {
    const resolvedOppId = opportunity.opportunityId || (opportunity.source !== 'application' ? opportunity.id : null);
    if (tailoredResumeId && resolvedOppId) {
      const res = await fetch('/api/applications/confirm-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tailoredResumeId,
          opportunityId: resolvedOppId,
          appliedDate,
          notes
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to confirm application.');
        return;
      }
      showToast(`Application confirmed for ${opportunity.company} with archived tailored resume!`);
      await refreshAllData();
      return;
    }

    const createRes = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        opportunityId: resolvedOppId,
        title: opportunity.title,
        company: opportunity.company,
        stage: 'Applied',
        appliedDate,
        deadline: opportunity.deadline || '',
        actualApplicationUrl: targetUrl || opportunity.actualApplicationUrl || opportunity.originalListingUrl || '',
        notes: notes || ''
      })
    });
    const appData = await createRes.json();
    const createdAppId = appData.id || appData.application?.id;
    if (createRes.ok && createdAppId && originalResumeId) {
      await fetch(`/api/applications/${createdAppId}/attach-resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ originalResumeId })
      });
    }
    showToast(`Application recorded for ${opportunity.company} in Applied stage!`);
    await refreshAllData();
  };

  const handleSaveReadyToApply = async (opportunity) => {
    await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        opportunityId: opportunity.id,
        title: opportunity.title,
        company: opportunity.company,
        stage: 'Ready to Apply',
        deadline: opportunity.deadline || '',
        actualApplicationUrl: opportunity.actualApplicationUrl || opportunity.originalListingUrl || ''
      })
    });
    showToast(`Saved ${opportunity.company} as Ready to Apply.`);
    await refreshAllData();
  };

  const handleDismissReminder = async (reminderId) => {
    setReminders(prev => prev.filter(r => r.id !== reminderId));
    try {
      await fetch('/api/reminders/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reminderId })
      });
    } catch {}
  };

  const handleDownloadResumeFile = async (kind, id, format, filename) => {
    const endpoint = kind === 'tailored'
      ? `/api/resume/tailored/${id}/download?format=${format}`
      : `/api/resume/originals/${id}/download?format=${format}`;
    const res = await fetch(endpoint);
    if (!res.ok) {
      showToast('Failed to download resume file.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleTrackApplication = async (item, type) => {
    try {
      const compText = item.compensation ||
        (type === 'job' && item.salaryMax ? `${item.salaryMin} - ${item.salaryMax} LPA` :
          item.stipendMax ? `₹${item.stipendMin?.toLocaleString()} - ₹${item.stipendMax?.toLocaleString()} / mo` : 'Not disclosed');

      const newApp = {
        opportunityId: item.id,
        opportunityType: type,
        title: item.title,
        company: item.company,
        logo: item.companyLogo,
        location: item.location || 'Location not specified',
        compensation: compText,
        actualApplicationUrl: item.actualApplicationUrl || item.originalListingUrl || null,
        deadline: item.deadline || null,
        stage: 'Saved',
        appliedDate: null,
        nextAction: 'Review requirements and submit on portal',
        notes: `Tracked from ${type === 'job' ? 'Jobs' : 'Internships'} directory.`
      };

      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newApp)
      });
      const created = await res.json();
      setApplications(prev => {
        const exists = prev.some(a => a.id === created.id);
        return exists ? prev.map(a => a.id === created.id ? created : a) : [created, ...prev];
      });
      showToast(created.deduplicated
        ? `Updated existing tracker entry for ${created.title} at ${created.company}.`
        : `Added ${created.title} at ${created.company} to your Application Pipeline!`);
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateApplication = async (id, payload) => {
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const updated = await res.json();
      setApplications(applications.map(a => a.id === id ? updated : a));
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateApplication = async (payload) => {
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const created = await res.json();
      setApplications([created, ...applications]);
      showToast('Created new application tracking entry!');
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteApplication = async (id) => {
    try {
      await fetch(`/api/applications/${id}`, { method: 'DELETE' });
      setApplications(applications.filter(a => a.id !== id));
      showToast('Application tracking record removed.');
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateCompanyNotes = async (id, personalNotes) => {
    try {
      await fetch(`/api/companies/${id}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalNotes })
      });
      setCompanies(companies.map(c => c.id === id ? { ...c, personalNotes } : c));
      showToast('Company notes saved.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateRecruiterOutreach = async (id, payload) => {
    try {
      const res = await fetch(`/api/recruiters/${id}/outreach`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const updated = await res.json();
      setRecruiters(recruiters.map(r => r.id === id ? updated : r));
      showToast('Recruiter outreach status updated.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddRecruiter = async (payload) => {
    try {
      const res = await fetch('/api/recruiters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const created = await res.json();
      setRecruiters([created, ...recruiters]);
      showToast(`Added recruiter contact ${created.name}!`);
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateDriveStatus = async (id, personalStatus) => {
    try {
      const res = await fetch(`/api/mass-hiring/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalStatus })
      });
      const updated = await res.json();
      setMassHiring(massHiring.map(d => d.id === id ? updated : d));
      showToast(`Drive status updated to ${personalStatus}.`);
    } catch (e) {
      console.error(e);
    }
  };

  const refreshResumeDataOnly = async () => {
    try {
      const [resumeRes, statsRes, appRes] = await Promise.all([
        fetch('/api/resume').then(r => r.json()),
        fetch('/api/stats').then(r => r.json()),
        fetch('/api/applications').then(r => r.json())
      ]);
      setResumes(resumeRes.originalResumes || resumeRes.resumes || []);
      setTailoredResumes(resumeRes.tailoredResumes || []);
      setSubmittedArchives(resumeRes.submittedResumeArchives || []);
      setResumeRoleTaxonomy(resumeRes.roleTaxonomy || []);
      setStats(statsRes);
      setApplications(appRes.applications || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUploadResume = async (payload) => {
    try {
      const res = await fetch('/api/resume/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.resume) {
        await refreshResumeDataOnly();
        showToast(`Resume evaluated! Estimated ATS Score: ${data.resume.atsScore}/100.`);
      } else if (data.error) {
        showToast(data.error);
      }
      return data;
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  const handleStartTailorForOpportunity = (opportunity) => {
    setPendingTailorOpportunity(opportunity);
    setIsDrawerOpen(false);
    setCurrentSpace('tools');
    setActiveTab('resume');
  };

  const handleConfirmSubmission = async (payload) => {
    try {
      const res = await fetch('/api/applications/confirm-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to confirm submission');
        return false;
      }
      await refreshResumeDataOnly();
      showToast(data.deduplicated
        ? 'Application submission snapshot already archived.'
        : `Confirmed submission! "${data.archive.submittedFilename}" archived into Applied Jobs.`);
      return true;
    } catch (e) {
      showToast('Failed to confirm submission: ' + e.message);
      return false;
    }
  };

  const handleAttachResumeToApplication = async (applicationId, payload) => {
    try {
      const res = await fetch(`/api/applications/${applicationId}/attach-resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to attach resume snapshot');
        return;
      }
      await refreshResumeDataOnly();
      showToast(`Attached immutable resume snapshot "${data.archive.submittedFilename}" cleanly.`);
    } catch (e) {
      showToast('Failed to attach resume: ' + e.message);
    }
  };

  const handleToggleDsaSolved = async (id) => {
    try {
      const res = await fetch(`/api/prep/dsa/${id}/toggle`, { method: 'PATCH' });
      const updated = await res.json();
      setDsaQuestions(dsaQuestions.map(q => q.id === id ? updated : q));
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleInterviewSolved = async (id) => {
    try {
      const res = await fetch(`/api/prep/interview/${id}/toggle`, { method: 'PATCH' });
      const updated = await res.json();
      setInterviewQuestions(interviewQuestions.map(q => q.id === id ? updated : q));
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleMilestone = async (roadmapId, milestoneId) => {
    try {
      const res = await fetch(`/api/roadmaps/${roadmapId}/milestones/${milestoneId}`, { method: 'PATCH' });
      const updated = await res.json();
      setRoadmaps(roadmaps.map(r => r.id === roadmapId ? updated : r));
      fetch('/api/stats').then(r => r.json()).then(setStats);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveProfile = async (newProfile) => {
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProfile)
      });
      const data = await res.json();
      setProfile(data.profile);
      showToast('Career profile preferences updated successfully!');
      await refreshAllData();
    } catch (e) {
      console.error(e);
    }
  };

  const openItemDetail = (item, type = 'job') => {
    setDrawerItem(item);
    setDrawerType(type);
    setIsDrawerOpen(true);
    if (item?.id && item.hasFullDescription && !item.description) {
      const endpoint = (type === 'internship' || item.opportunityType === 'internship')
        ? `/api/internships/${item.id}`
        : `/api/jobs/${item.id}`;
      fetch(endpoint)
        .then(r => (r.ok ? r.json() : null))
        .then(full => {
          if (full && full.id === item.id) {
            setDrawerItem(prev => (prev && prev.id === full.id ? { ...prev, ...full } : prev));
          }
        })
        .catch(() => {});
    }
  };

  // Nav title mapping
  const tabTitles = {
    dashboard: 'Career Command Center',
    jobs: 'Engineering Jobs Directory',
    internships: 'Internship Discovery',
    remote: 'Remote Engineering Roles',
    companies: 'Company Intelligence',
    recruiters: 'HR & Recruiter Contacts',
    'mass-hiring': 'Mass Recruitment Drives',
    applications: 'Application Tracker Pipeline',
    'interview-prep': 'Technical Interview & DSA Bank',
    aptitude: 'Aptitude Practice Hub',
    roadmaps: 'Career Roadmaps',
    resume: 'Resume Intelligence & ATS',
    github: 'GitHub & Portfolio Audit',
    profile: 'Career Profile Settings'
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#07090f] text-gray-300 flex items-center justify-center text-xs">
        Verifying CareerOS session...
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthGate
        ownerInitialized={ownerInitialized}
        backendAvailable={backendAvailable}
        onAuthenticated={(user) => {
          setAuthUser(user);
          refreshAllData();
        }}
      />
    );
  }

  return (
    <div className={`flex min-h-screen ${darkMode ? 'dark bg-[#090a0f] text-[#f0f3f6]' : 'bg-gray-50 text-gray-900'}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#161a26] border border-brand-emerald text-white text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 animate-in slide-in-from-bottom duration-200">
          <span className="w-2 h-2 rounded-full bg-brand-emerald animate-pulse"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sidebar */}
      <Sidebar
        currentSpace={currentSpace}
        setCurrentSpace={setCurrentSpace}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        profile={profile}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={{
          totalJobs: stats?.totalJobs,
          totalInternships: stats?.totalInternships,
          totalCompanies: stats?.totalCompanies,
          totalRecruiters: stats?.totalRecruiters,
          totalMassDrives: stats?.totalMassDrives,
          totalApplications: stats?.totalApplications,
          dsaCount: stats?.dsaStats?.total,
          resumeScore: stats?.resumeHealth?.atsScore
        }}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          globalSearch={globalSearch}
          setGlobalSearch={setGlobalSearch}
          activeTabTitle={tabTitles[activeTab] || 'CareerOS'}
          currentSpace={currentSpace}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => showToast('Next deadline: TCS NQT registration on Dec 10, 2026.')}
        />

        <div className="px-3 sm:px-6 pt-2 flex items-center justify-end gap-2 text-[11px] text-gray-400">
          {authUser?.isDemo && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
              DEMO WORKSPACE (SYNTHETIC DATA)
            </span>
          )}
          <span className="truncate max-w-[200px]">{authUser?.displayName || authUser?.email}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1 rounded bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200"
          >
            Sign Out
          </button>
        </div>

        <main className="flex-1 p-3 sm:p-6 max-w-7xl w-full mx-auto min-w-0">
          {activeTab === 'dashboard' && (
            <Dashboard
              stats={stats}
              recommendations={recommendations}
              profile={profile}
              jobs={jobs}
              internships={internships}
              reminders={reminders}
              onNavigateTab={(tab) => {
                if (['dashboard', 'jobs', 'internships', 'remote', 'companies', 'recruiters', 'mass-hiring', 'applications'].includes(tab)) {
                  setCurrentSpace('jobs');
                } else if (['interview-prep', 'aptitude', 'roadmaps'].includes(tab)) {
                  setCurrentSpace('prep');
                } else {
                  setCurrentSpace('tools');
                }
                setActiveTab(tab);
              }}
              onOpenItem={openItemDetail}
              onToggleSave={handleToggleSave}
              onSyncSources={handleSyncSources}
              onOpenSourceCoverage={() => setIsCoverageOpen(true)}
              onApplyNow={handleApplyNow}
              onOpenApplyPrep={handleOpenApplyPrep}
              onCreateTailoredResume={handleStartTailorForOpportunity}
              onDismissReminder={handleDismissReminder}
              isSyncing={isSyncing}
              lastSyncTime={stats?.lastSyncTime}
            />
          )}

          {activeTab === 'jobs' && (
            <Jobs
              jobs={jobs}
              onOpenItem={openItemDetail}
              onToggleSave={handleToggleSave}
              onTrackApplication={handleTrackApplication}
              onCreateTailoredResume={handleStartTailorForOpportunity}
              onApplyNow={handleApplyNow}
              onOpenApplyPrep={handleOpenApplyPrep}
              onSyncSources={handleSyncSources}
              onOpenSourceCoverage={() => setIsCoverageOpen(true)}
              isSyncing={isSyncing}
              lastSyncTime={stats?.lastSyncTime}
            />
          )}

          {activeTab === 'internships' && (
            <Internships
              internships={internships}
              onOpenItem={openItemDetail}
              onToggleSave={handleToggleSave}
              onTrackApplication={handleTrackApplication}
              onCreateTailoredResume={handleStartTailorForOpportunity}
              onApplyNow={handleApplyNow}
              onOpenApplyPrep={handleOpenApplyPrep}
              onSyncSources={handleSyncSources}
              onOpenSourceCoverage={() => setIsCoverageOpen(true)}
              isSyncing={isSyncing}
              lastSyncTime={stats?.lastSyncTime}
            />
          )}

          {activeTab === 'remote' && (
            <RemoteJobs
              jobs={jobs}
              internships={internships}
              onOpenItem={openItemDetail}
              onToggleSave={handleToggleSave}
              onTrackApplication={handleTrackApplication}
              onCreateTailoredResume={handleStartTailorForOpportunity}
              onApplyNow={handleApplyNow}
              onOpenApplyPrep={handleOpenApplyPrep}
              onOpenSourceCoverage={() => setIsCoverageOpen(true)}
            />
          )}

          {activeTab === 'companies' && (
            <Companies
              companies={companies}
              onSelectCompany={openItemDetail}
              onUpdateNotes={handleUpdateCompanyNotes}
            />
          )}

          {activeTab === 'recruiters' && (
            <Recruiters
              recruiters={recruiters}
              onUpdateOutreach={handleUpdateRecruiterOutreach}
              onAddRecruiter={handleAddRecruiter}
              onRevealEmail={() => showToast('Full recruiter contacts unlocked.')}
            />
          )}

          {activeTab === 'mass-hiring' && (
            <MassHiring
              drives={massHiring}
              onUpdateStatus={handleUpdateDriveStatus}
            />
          )}

          {activeTab === 'applications' && (
            <Applications
              applications={applications}
              originalResumes={resumes}
              tailoredResumes={tailoredResumes}
              onUpdateApplication={handleUpdateApplication}
              onCreateApplication={handleCreateApplication}
              onDeleteApplication={handleDeleteApplication}
              onAttachResume={handleAttachResumeToApplication}
              onCreateTailoredForOpp={handleStartTailorForOpportunity}
              showToast={showToast}
            />
          )}

          {activeTab === 'interview-prep' && (
            <InterviewPrep
              dsaQuestions={dsaQuestions}
              interviewQuestions={interviewQuestions}
              onToggleDsaSolved={handleToggleDsaSolved}
              onToggleInterviewSolved={handleToggleInterviewSolved}
              showToast={showToast}
            />
          )}

          {activeTab === 'aptitude' && (
            <AptitudePractice />
          )}

          {activeTab === 'roadmaps' && (
            <CareerRoadmaps
              roadmaps={roadmaps}
              onToggleMilestone={handleToggleMilestone}
            />
          )}

          {activeTab === 'resume' && (
            <ResumeIntelligence
              resumes={resumes}
              tailoredResumes={tailoredResumes}
              jobs={jobs}
              internships={internships}
              templates={templates}
              roleTaxonomy={resumeRoleTaxonomy}
              activeTargetRole={profile?.preferredRoles?.[0]}
              pendingTailorOpportunity={pendingTailorOpportunity}
              onClearPendingOpportunity={() => setPendingTailorOpportunity(null)}
              onUploadFileOrText={handleUploadResume}
              onRefreshResumeData={refreshResumeDataOnly}
              onConfirmSubmission={handleConfirmSubmission}
              showToast={showToast}
            />
          )}

          {activeTab === 'github' && (
            <GitHubPortfolio
              initialUsername={profile?.githubUsername || 'tanooj-47'}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileSettings
              profile={profile}
              onSaveProfile={handleSaveProfile}
            />
          )}
        </main>
      </div>

      {/* Slide-over Item Detail Drawer */}
      <DetailDrawer
        item={drawerItem}
        type={drawerType}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onToggleSave={handleToggleSave}
        onTrackApplication={handleTrackApplication}
        onCreateTailoredResume={handleStartTailorForOpportunity}
        onApplyNow={handleApplyNow}
        onOpenApplyPrep={handleOpenApplyPrep}
      />

      <ApplyPrepModal
        isOpen={applyPrepState.isOpen}
        mode={applyPrepState.mode}
        opportunity={applyPrepState.opportunity}
        tailoredResumes={tailoredResumes}
        originalResumes={resumes}
        onClose={() => setApplyPrepState({ isOpen: false, mode: 'prep', opportunity: null })}
        onOpenExternalApplication={handleApplyNow}
        onConfirmApplied={handleConfirmAppliedFromModal}
        onSaveReadyToApply={handleSaveReadyToApply}
        onCreateTailoredResume={handleStartTailorForOpportunity}
        onDownloadResume={handleDownloadResumeFile}
        showToast={showToast}
      />

      <SourceCoverageModal
        isOpen={isCoverageOpen}
        onClose={() => setIsCoverageOpen(false)}
        onSyncSources={handleSyncSources}
        isSyncing={isSyncing}
        showToast={showToast}
      />
    </div>
  );
}
