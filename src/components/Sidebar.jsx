import React from 'react';
import {
  Compass, Briefcase, GraduationCap, Building2, Users, Calendar,
  CheckSquare, FileText, Github, BrainCircuit, BookOpen, Map,
  User, Sparkles, Layers, ChevronRight, Zap, X
} from 'lucide-react';

export default function Sidebar({ currentSpace, setCurrentSpace, activeTab, setActiveTab, counts = {}, profile = null, mobileOpen = false, onCloseMobile }) {
  // Navigation groupings by space
  const spaces = [
    { id: 'jobs', name: 'Opportunities', icon: Briefcase },
    { id: 'prep', name: 'Prep & Practice', icon: BrainCircuit },
    { id: 'tools', name: 'Career AI & Tools', icon: Sparkles }
  ];

  const jobsNav = [
    { id: 'dashboard', name: 'Command Center', icon: Compass },
    { id: 'jobs', name: 'Jobs', icon: Briefcase, count: counts.totalJobs },
    { id: 'internships', name: 'Internships', icon: GraduationCap, count: counts.totalInternships },
    { id: 'remote', name: 'Remote Roles', icon: Zap },
    { id: 'companies', name: 'Companies', icon: Building2, count: counts.totalCompanies },
    { id: 'recruiters', name: 'HR & Recruiters', icon: Users, count: counts.totalRecruiters },
    { id: 'mass-hiring', name: 'Mass Hiring Drives', icon: Calendar, count: counts.totalMassDrives },
    { id: 'applications', name: 'Application Pipeline', icon: CheckSquare, count: counts.totalApplications }
  ];

  const prepNav = [
    { id: 'interview-prep', name: 'Interview & DSA Prep', icon: BrainCircuit, count: counts.dsaCount },
    { id: 'aptitude', name: 'Aptitude Practice', icon: BookOpen },
    { id: 'roadmaps', name: 'Career Roadmaps', icon: Map }
  ];

  const toolsNav = [
    { id: 'resume', name: 'Resume Intelligence & ATS', icon: FileText, badge: counts.resumeScore ? `${counts.resumeScore}/100` : null },
    { id: 'github', name: 'GitHub & Portfolio Scan', icon: Github },
    { id: 'profile', name: 'Career Profile', icon: User }
  ];

  const selectTab = (tab) => {
    setActiveTab(tab);
    onCloseMobile && onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
        />
      )}
      <aside className={`${mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden md:flex'} w-64 bg-[#0d0f17] border-r border-[#1f2430] flex-col h-screen shrink-0 md:sticky top-0 select-none`}>
        {/* Brand Header */}
        <div className="p-4 border-b border-[#1f2430] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-emerald to-emerald-400 flex items-center justify-center font-bold text-black shadow-md shadow-emerald-500/20">
              <Layers className="w-4 h-4 text-black" />
            </div>
            <div>
              <div className="font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
                <span>ORBIT</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20">PRO</span>
              </div>
              <p className="text-[11px] text-gray-400">Career Command Center</p>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Navigation Menu"
              className="md:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#161a26]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

      {/* Space Switcher */}
      <div className="p-3 border-b border-[#1f2430]">
        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold px-2 mb-1.5">
          Workspaces
        </div>
        <div className="grid grid-cols-3 gap-1 bg-[#141824] p-1 rounded-lg border border-[#1f2430]">
          {spaces.map(s => {
            const Icon = s.icon;
            const isActive = currentSpace === s.id;
            return (
              <button
                key={s.id}
                onClick={() => {
                  setCurrentSpace(s.id);
                  if (s.id === 'jobs') setActiveTab('dashboard');
                  else if (s.id === 'prep') setActiveTab('interview-prep');
                  else if (s.id === 'tools') setActiveTab('resume');
                }}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md text-[10px] font-medium transition-all ${
                  isActive
                    ? 'bg-brand-emerald text-black shadow-sm font-semibold'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-[#1c2233]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 mb-0.5" />
                <span className="truncate max-w-full">{s.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Nav Items List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-6">
        {/* Current Space Nav */}
        <div>
          <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2 flex items-center justify-between">
            <span>
              {currentSpace === 'jobs' && 'Opportunities & Pipeline'}
              {currentSpace === 'prep' && 'Preparation & Quizzes'}
              {currentSpace === 'tools' && 'Intelligence & Tools'}
            </span>
          </div>
          <div className="space-y-0.5">
            {(currentSpace === 'jobs' ? jobsNav : currentSpace === 'prep' ? prepNav : toolsNav).map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all group ${
                    isActive
                      ? 'bg-brand-emerald/15 text-brand-emerald font-semibold border border-brand-emerald/30 shadow-sm'
                      : 'text-gray-300 hover:bg-[#161a26] hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-brand-emerald' : 'text-gray-400 group-hover:text-gray-200'}`} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
                      {item.badge}
                    </span>
                  )}
                  {item.count !== undefined && !item.badge && (
                    <span className="text-[11px] font-mono text-gray-400 px-1.5 py-0.2 rounded bg-[#191e2b]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Links across spaces */}
        <div>
          <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">
            Quick Switches
          </div>
          <div className="space-y-0.5 text-xs">
            {currentSpace !== 'jobs' && (
              <button
                onClick={() => { setCurrentSpace('jobs'); selectTab('jobs'); }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-gray-400 hover:text-gray-200 hover:bg-[#161a26]"
              >
                <div className="flex items-center space-x-2">
                  <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                  <span>Browse Jobs</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              </button>
            )}
            {currentSpace !== 'prep' && (
              <button
                onClick={() => { setCurrentSpace('prep'); selectTab('interview-prep'); }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-gray-400 hover:text-gray-200 hover:bg-[#161a26]"
              >
                <div className="flex items-center space-x-2">
                  <BrainCircuit className="w-3.5 h-3.5 text-gray-400" />
                  <span>Interview Prep Bank</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              </button>
            )}
            {currentSpace !== 'tools' && (
              <button
                onClick={() => { setCurrentSpace('tools'); selectTab('resume'); }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-gray-400 hover:text-gray-200 hover:bg-[#161a26]"
              >
                <div className="flex items-center space-x-2">
                  <FileText className="w-3.5 h-3.5 text-gray-400" />
                  <span>ATS Resume Review</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* User Footer Profile */}
      <div className="p-3 border-t border-[#1f2430] bg-[#0a0c13]">
        <button
          onClick={() => { setCurrentSpace('tools'); selectTab('profile'); }}
          className="w-full flex items-center space-x-2.5 p-1.5 rounded-lg hover:bg-[#161a26] transition-colors text-left"
        >
          <div className="w-8 h-8 rounded-full bg-brand-emerald/20 border border-brand-emerald/40 flex items-center justify-center text-xs font-bold text-brand-emerald">
            {(profile?.name || 'TK').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-white truncate">{profile?.name || 'Candidate'}</div>
            <div className="text-[11px] text-gray-400 truncate">
              {profile?.graduationMonth ? `${profile.graduationMonth} ` : ''}{profile?.graduationYear || '2027'} · {profile?.institution || 'CSE'}
            </div>
          </div>
        </button>
      </div>
      </aside>
    </>
  );
}
