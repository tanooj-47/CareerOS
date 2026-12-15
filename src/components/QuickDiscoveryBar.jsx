import React from 'react';
import { Sparkles, ExternalLink } from 'lucide-react';

export const QUICK_SECTIONS = [
  { id: 'All', label: 'All Active' },
  { id: 'latest_internships', label: 'Latest Internships' },
  { id: 'startups_hiring', label: 'Startups Hiring' },
  { id: 'small_companies_hiring', label: 'Small Companies Hiring' },
  { id: 'fresher_opportunities', label: 'Fresher Opportunities' },
  { id: 'batch_2027', label: '2027 Graduate Opportunities' },
  { id: 'remote_internships', label: 'Remote Internships' },
  { id: 'aiml_internships', label: 'AI/ML Internships' },
  { id: 'backend_fullstack_internships', label: 'Backend & Full-Stack Internships' },
  { id: 'lesser_known_companies', label: 'Lesser-Known Companies Hiring' }
];

export const COMPANY_SIZES = [
  'All',
  'Early-stage startup',
  'Small company',
  'Medium-sized company',
  'Large company',
  'Enterprise',
  'Unknown size'
];

const EXTERNAL_SEARCH_PORTALS = [
  { name: 'Internshala (External Search)', url: 'https://internshala.com/internships/computer-science-internship/' },
  { name: 'Wellfound India (External Search)', url: 'https://wellfound.com/role/l/software-engineer/india' },
  { name: 'Cutshort (External Search)', url: 'https://cutshort.io/jobs/software-engineering-jobs' },
  { name: 'Unstop Internships (External Search)', url: 'https://unstop.com/internships?oppstatus=open&category=software-development' },
  { name: 'Naukri Freshers (External Search)', url: 'https://www.naukri.com/software-developer-jobs-in-india?experience=0' },
  { name: 'Hirist (External Search)', url: 'https://www.hirist.tech/c/software-development-jobs?minexp=0&maxexp=1' },
  { name: 'AICTE Internships (External Search)', url: 'https://internship.aicte-india.org/' },
  { name: 'NCS India (External Search)', url: 'https://www.ncs.gov.in/' },
  { name: 'LinkedIn India (External Search)', url: 'https://www.linkedin.com/jobs/search/?keywords=Software%20Engineer%20Intern&location=India' },
  { name: 'Indeed India (External Search)', url: 'https://in.indeed.com/jobs?q=software+developer+fresher&l=India' }
];

export default function QuickDiscoveryBar({
  quickSection = 'All',
  onSelectQuickSection,
  companySizeFilter = 'All',
  onSelectCompanySize
}) {
  return (
    <div className="space-y-3">
      {/* Quick Discovery Sections */}
      <div className="p-3 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-brand-emerald flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Discovery Sections (Database-Filtered)</span>
          </div>
          <select
            value={companySizeFilter}
            onChange={e => onSelectCompanySize?.(e.target.value)}
            className="bg-[#0d1018] border border-[#242c40] rounded-lg px-2.5 py-1 text-[11px] text-gray-200"
          >
            {COMPANY_SIZES.map(sz => (
              <option key={sz} value={sz}>Company Size: {sz}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SECTIONS.map(sec => (
            <button
              key={sec.id}
              onClick={() => onSelectQuickSection?.(sec.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                quickSection === sec.id
                  ? 'bg-brand-emerald text-black border-brand-emerald font-semibold'
                  : 'bg-[#0d1018] border-[#1f2430] text-gray-300 hover:text-white'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>
      </div>

      {/* External Search Portals (explicitly labeled External Search, never fake-ingested) */}
      <div className="p-2.5 rounded-xl bg-[#0d1018] border border-[#1c2233] flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="text-gray-400 font-semibold mr-1">Indian & Global External Search Portals:</span>
        {EXTERNAL_SEARCH_PORTALS.map(p => (
          <a
            key={p.name}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="px-2 py-0.5 rounded bg-[#141824] border border-[#242c40] text-sky-300 hover:border-sky-400 inline-flex items-center gap-1"
          >
            {p.name} <ExternalLink className="w-2.5 h-2.5" />
          </a>
        ))}
      </div>
    </div>
  );
}
