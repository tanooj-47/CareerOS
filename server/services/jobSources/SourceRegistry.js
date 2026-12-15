import { GreenhouseAdapter } from './GreenhouseAdapter.js';
import { LeverAdapter } from './LeverAdapter.js';
import { OfficialEnterpriseAdapter } from './OfficialEnterpriseAdapter.js';
import { AshbyAdapter } from './AshbyAdapter.js';
import { SmartRecruitersAdapter } from './SmartRecruitersAdapter.js';
import { PublicFeedAdapter } from './PublicFeedAdapter.js';
import { WorkableAdapter } from './WorkableAdapter.js';
import { RecruiteeAdapter } from './RecruiteeAdapter.js';
import { BreezyAdapter } from './BreezyAdapter.js';
import { PinpointAdapter } from './PinpointAdapter.js';
import { RipplingAdapter } from './RipplingAdapter.js';
import { WorkdayAdapter } from './WorkdayAdapter.js';

export const PLATFORM_COVERAGE_MATRIX = [
  {
    platform: 'Greenhouse',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public JSON API',
    automatedIngestion: true,
    category: 'ATS Job Boards (Product, Fintech, AI/ML, Startups)',
    notes: 'Direct integration via boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true. Custom company board tokens supported.'
  },
  {
    platform: 'Lever',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public JSON API',
    automatedIngestion: true,
    category: 'ATS Job Boards (Startups, Product, Global)',
    notes: 'Direct integration via api.lever.co/v0/postings/{slug}?mode=json. Retired/migrated boards report HTTP 404 honestly.'
  },
  {
    platform: 'Ashby',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public Posting API',
    automatedIngestion: true,
    category: 'Modern Tech Startups & AI/SaaS ATS',
    notes: 'Direct integration via api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true.'
  },
  {
    platform: 'SmartRecruiters',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public Posting API',
    automatedIngestion: true,
    category: 'Enterprise, Engineering R&D & Global Tech',
    notes: 'Direct integration via api.smartrecruiters.com/v1/companies/{identifier}/postings.'
  },
  {
    platform: 'Remotive',
    integrationMode: 'PUBLIC_FEED',
    accessType: 'Permitted Public JSON Job Feed',
    automatedIngestion: true,
    category: 'Remote Software Startups & SMBs',
    notes: 'Direct integration via remotive.com/api/remote-jobs?category=software-dev.'
  },
  {
    platform: 'Arbeitnow',
    integrationMode: 'PUBLIC_FEED',
    accessType: 'Permitted Public JSON Job Feed',
    automatedIngestion: true,
    category: 'Startups, SMBs & European/Remote Engineering',
    notes: 'Direct integration via www.arbeitnow.com/api/job-board-api.'
  },
  {
    platform: 'Google / Amazon / Microsoft / TCS NQT',
    integrationMode: 'OFFICIAL_PORTAL',
    accessType: 'Permitted Official Enterprise Portal Links',
    automatedIngestion: true,
    category: 'Big Tech University & National Campus Drives',
    notes: 'Curated official portal entries with direct employer destination links (student internships & university graduate tracks).'
  },
  {
    platform: 'Workday & iCIMS Career Portals',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Restricted / Tenant-Specific Auth & Anti-Bot Portals',
    automatedIngestion: false,
    category: 'Enterprise & MNC Career Portals',
    notes: 'Not auto-scraped due to tenant-specific CSRF/session gates; provide official employer portal URLs for safe direct access.'
  },
  {
    platform: 'LinkedIn Jobs',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Auth & Terms-Restricted (Official Search Link)',
    automatedIngestion: false,
    category: 'Global Network / All Employer Tiers',
    searchTemplateUrl: 'https://www.linkedin.com/jobs/search/?keywords=Software%20Engineer%20Intern&location=India',
    notes: 'Requires authenticated partner API; Orbit provides safe official search redirect links and never scrapes logged-in sessions.'
  },
  {
    platform: 'Indeed',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Partner API / Bot-Gated (Official Search Link)',
    automatedIngestion: false,
    category: 'Broad Aggregator (SMB, Enterprise, Startups)',
    searchTemplateUrl: 'https://in.indeed.com/jobs?q=software+developer+fresher&l=India',
    notes: 'Protected against automated scraping; accessible safely via official search redirect.'
  },
  {
    platform: 'Naukri & Foundit',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Terms & Bot-Gated Indian Portals (Official Search Link)',
    automatedIngestion: false,
    category: 'Indian Tech, Consulting, Services & Product Firms',
    searchTemplateUrl: 'https://www.naukri.com/software-developer-jobs-in-india?experience=0',
    notes: 'No open public posting feed available; direct official search links provided without bypassing anti-bot rules.'
  },
  {
    platform: 'Internshala',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Portal Search Only (Anti-Bot / Login Gated)',
    automatedIngestion: false,
    category: 'Indian Student Internships & Startups',
    searchTemplateUrl: 'https://internshala.com/internships/computer-science-internship/',
    notes: 'Student application workflows are session-gated; link opens directly on Internshala.'
  },
  {
    platform: 'Wellfound / Cutshort / Instahyre / Hirist',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'Startup & Niche Platforms (Auth / WAF Gated)',
    automatedIngestion: false,
    category: 'Indian Startups, Fintech, SaaS & Product Engineering',
    searchTemplateUrl: 'https://wellfound.com/role/l/software-engineer/india',
    notes: 'No unauthenticated public API exposed; transparent redirect links provided rather than unauthorized scraping.'
  },
  {
    platform: 'Workable',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public Widget JSON API',
    automatedIngestion: true,
    category: 'Startups, SMBs & Mid-Market Tech',
    notes: 'Direct integration via apply.workable.com/api/v1/widget/accounts/{slug}.'
  },
  {
    platform: 'Recruitee',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public Offers JSON API',
    automatedIngestion: true,
    category: 'European & Global Startups / SMBs',
    notes: 'Direct integration via {slug}.recruitee.com/api/offers/.'
  },
  {
    platform: 'Breezy HR',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public JSON Feed',
    automatedIngestion: true,
    category: 'Early-Stage Startups & Small Companies',
    notes: 'Direct integration via {slug}.breezy.hr/json.'
  },
  {
    platform: 'Pinpoint',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public Postings JSON API',
    automatedIngestion: true,
    category: 'Mid-Sized & Scaling Tech Employers',
    notes: 'Direct integration via {slug}.pinpointhq.com/postings.json.'
  },
  {
    platform: 'Rippling ATS',
    integrationMode: 'OFFICIAL_API',
    accessType: 'Official Public ATS Board JSON API',
    automatedIngestion: true,
    category: 'Modern Startups & SaaS Companies',
    notes: 'Direct integration via api.rippling.com/platform/api/ats/v1/board/{slug}/jobs.'
  },
  {
    platform: 'Workday Public Career Boards',
    integrationMode: 'CONFIG_REQUIRED',
    accessType: 'Tenant & Site-Specific CXS JSON Endpoint',
    automatedIngestion: true,
    category: 'Enterprise & MNC Career Portals',
    notes: 'Supported when explicit tenant, site, and wdHost are configured; never guesses tenant IDs.'
  },
  {
    platform: 'Personio / Teamtailor / BambooHR / JazzHR / Jobvite / SAP SuccessFactors / Oracle Recruiting / ADP',
    integrationMode: 'CONFIG_REQUIRED',
    accessType: 'Company-Specific Career Feed / Auth-Gated Enterprise ATS',
    automatedIngestion: false,
    category: 'SMB to Enterprise ATS Ecosystem',
    notes: 'Requires company-specific XML/RSS URLs or partner credentials; Orbit detects career-page links without bypassing auth.'
  },
  {
    platform: 'Unstop',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'External Search (Indian Campus & Internships)',
    automatedIngestion: false,
    category: 'Indian Internships, Hackathons & Campus Hiring',
    searchTemplateUrl: 'https://unstop.com/internships?oppstatus=open&category=software-development',
    notes: 'External search link for Indian engineering internships & campus challenges.'
  },
  {
    platform: 'Cutshort',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'External Search (Indian Tech Startups)',
    automatedIngestion: false,
    category: 'Indian Startups & Product Engineering',
    searchTemplateUrl: 'https://cutshort.io/jobs/software-engineering-jobs',
    notes: 'External search link; login-gated matching.'
  },
  {
    platform: 'Hirist & Instahyre',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'External Search (Indian Product Tech)',
    automatedIngestion: false,
    category: 'Indian Tech & Fresher/SDE Hiring',
    searchTemplateUrl: 'https://www.hirist.tech/c/software-development-jobs?minexp=0&maxexp=1',
    notes: 'External search link; auth-gated Indian tech hiring.'
  },
  {
    platform: 'TimesJobs / Freshersworld / Apna',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'External Search (Indian Freshers & Graduates)',
    automatedIngestion: false,
    category: 'Indian Fresher & Entry-Level Jobs',
    searchTemplateUrl: 'https://www.freshersworld.com/jobs/jobsearch/software-engineer-jobs-for-freshers',
    notes: 'External search link; never ingested as unverified DB records.'
  },
  {
    platform: 'AICTE Internship Portal & National Career Service (NCS)',
    integrationMode: 'SEARCH_REDIRECT_ONLY',
    accessType: 'External Search (Official Indian Government Portals)',
    automatedIngestion: false,
    category: 'Indian Student Internships & National Employment',
    searchTemplateUrl: 'https://internship.aicte-india.org/',
    notes: 'Official Indian student internship & NCS portals (https://www.ncs.gov.in/) linked directly for safe access.'
  }
];

export const REGISTERED_SOURCES_CONFIG = [
  // 1. Live Greenhouse ATS Sources (Product, Infrastructure, Fintech, AI/ML, Startups)
  {
    id: 'src_greenhouse_cloudflare',
    name: 'Cloudflare Greenhouse Board',
    type: 'greenhouse',
    company: 'Cloudflare',
    companyType: 'Infrastructure / Cloud',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { boardToken: 'cloudflare' }
  },
  {
    id: 'src_greenhouse_stripe',
    name: 'Stripe Greenhouse Board',
    type: 'greenhouse',
    company: 'Stripe',
    companyType: 'Fintech / Global Product',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { boardToken: 'stripe' }
  },
  {
    id: 'src_greenhouse_dropbox',
    name: 'Dropbox Greenhouse Board',
    type: 'greenhouse',
    company: 'Dropbox',
    companyType: 'Cloud Storage / SaaS',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { boardToken: 'dropbox' }
  },
  {
    id: 'src_greenhouse_elastic',
    name: 'Elastic Greenhouse Board',
    type: 'greenhouse',
    company: 'Elastic',
    companyType: 'Enterprise Search / Distributed Systems',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { boardToken: 'elastic' }
  },
  {
    id: 'src_greenhouse_groww',
    name: 'Groww Greenhouse Board',
    type: 'greenhouse',
    company: 'Groww',
    companyType: 'Indian Fintech / Product Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { boardToken: 'groww' }
  },
  {
    id: 'src_greenhouse_figma',
    name: 'Figma Greenhouse Board',
    type: 'greenhouse',
    company: 'Figma',
    companyType: 'Product Design SaaS',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { boardToken: 'figma' }
  },
  {
    id: 'src_greenhouse_vercel',
    name: 'Vercel Greenhouse Board',
    type: 'greenhouse',
    company: 'Vercel',
    companyType: 'Developer Platform Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { boardToken: 'vercel' }
  },
  {
    id: 'src_greenhouse_discord',
    name: 'Discord Greenhouse Board',
    type: 'greenhouse',
    company: 'Discord',
    companyType: 'Real-Time Communications',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { boardToken: 'discord' }
  },
  {
    id: 'src_greenhouse_databricks',
    name: 'Databricks Greenhouse Board',
    type: 'greenhouse',
    company: 'Databricks',
    companyType: 'AI / Data Platform',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 180,
    config: { boardToken: 'databricks' }
  },
  {
    id: 'src_greenhouse_anthropic',
    name: 'Anthropic Greenhouse Board',
    type: 'greenhouse',
    company: 'Anthropic',
    companyType: 'AI/ML Research & Systems',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 180,
    config: { boardToken: 'anthropic' }
  },
  {
    id: 'src_greenhouse_razorpay',
    name: 'Razorpay Greenhouse Board (Migrated/Retired)',
    type: 'greenhouse',
    company: 'Razorpay',
    companyType: 'Indian Fintech',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 360,
    config: { boardToken: 'razorpay' }
  },

  // 2. Live Lever ATS Sources
  {
    id: 'src_lever_meesho',
    name: 'Meesho Lever Board',
    type: 'lever',
    company: 'Meesho',
    companyType: 'Indian E-Commerce Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { companySlug: 'meesho' }
  },
  {
    id: 'src_lever_cred',
    name: 'CRED Lever Board',
    type: 'lever',
    company: 'CRED',
    companyType: 'Indian Fintech Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 60,
    config: { companySlug: 'cred' }
  },
  {
    id: 'src_lever_spotify',
    name: 'Spotify Lever Board',
    type: 'lever',
    company: 'Spotify',
    companyType: 'Global Streaming Tech',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { companySlug: 'spotify' }
  },
  {
    id: 'src_lever_postman',
    name: 'Postman Lever Board (Migrated/Retired)',
    type: 'lever',
    company: 'Postman',
    companyType: 'API DevTools',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 360,
    config: { companySlug: 'postman' }
  },

  // 3. Live Ashby ATS Sources (Startups, AI & Developer SaaS)
  {
    id: 'src_ashby_linear',
    name: 'Linear Ashby Board',
    type: 'ashby',
    company: 'Linear',
    companyType: 'Product SaaS Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 90,
    config: { boardSlug: 'linear' }
  },
  {
    id: 'src_ashby_ramp',
    name: 'Ramp Ashby Board',
    type: 'ashby',
    company: 'Ramp',
    companyType: 'Fintech Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 90,
    config: { boardSlug: 'ramp' }
  },
  {
    id: 'src_ashby_posthog',
    name: 'PostHog Ashby Board',
    type: 'ashby',
    company: 'PostHog',
    companyType: 'Open-Source Product Analytics Startup',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 90,
    config: { boardSlug: 'posthog' }
  },

  // 4. Live SmartRecruiters Enterprise ATS Sources
  {
    id: 'src_smart_bosch',
    name: 'Bosch Group SmartRecruiters Board',
    type: 'smartrecruiters',
    company: 'Bosch Group',
    companyType: 'Global Engineering & R&D',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 180,
    config: { companyIdentifier: 'BoschGroup', limit: 35 }
  },

  // 5. Public Startup & Remote Job Feeds
  {
    id: 'src_feed_remotive',
    name: 'Remotive Software-Dev Public API',
    type: 'remotive',
    company: 'Remotive Network',
    companyType: 'Remote Startups & SMBs',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { feedKind: 'remotive', limit: 40 }
  },
  {
    id: 'src_feed_arbeitnow',
    name: 'Arbeitnow Public Job Board API',
    type: 'arbeitnow',
    company: 'Arbeitnow Startups',
    companyType: 'Startups & SMB Engineering',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: { feedKind: 'arbeitnow', limit: 50 }
  },

  // 6. Official Enterprise Portals
  {
    id: 'src_google_careers',
    name: 'Google Student & University Recruiting',
    type: 'official',
    company: 'Google',
    companyType: 'Big Tech',
    companyLogo: 'https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: {
      opportunities: [
        {
          id: 'opp_goog_int_2026',
          sourceJobId: 'GOOG-SWE-INT-26',
          title: 'Software Engineering Intern (Summer 2026/2027)',
          opportunityType: 'internship',
          seniorityLevel: 'Internship',
          location: 'Bengaluru / Hyderabad, India',
          workMode: 'Hybrid',
          experience: "Currently pursuing Bachelor's / Master's",
          experienceMinYears: 0,
          graduationBatchEligibility: ['2026', '2027'],
          ppoAvailable: true,
          compensation: null,
          skills: ['C++', 'Java', 'Python', 'Data Structures', 'Algorithms'],
          description: 'Google Software Engineering Interns work on core products and cloud services. Open to students graduating in 2026 or 2027.',
          originalListingUrl: 'https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern',
          actualApplicationUrl: 'https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern',
          destinationDomain: 'www.google.com',
          postedDate: null,
          deadline: null,
          verificationStatus: 'VERIFIED_ACTIVE'
        },
        {
          id: 'goog_swe_grad_2025',
          sourceJobId: 'GOOG-SWE-2025',
          title: 'Software Engineer (Early Career / University Graduate)',
          opportunityType: 'job',
          seniorityLevel: 'Graduate trainee',
          location: 'Bengaluru, India',
          workMode: 'Hybrid',
          experience: 'Fresher (0-1 yrs)',
          experienceMinYears: 0,
          graduationBatchEligibility: ['2024', '2025'],
          compensation: null,
          skills: ['Java', 'C++', 'Python', 'Distributed Systems', 'Algorithms'],
          description: 'Full-time university graduate role for 2024 and 2025 graduates building distributed services and search infrastructure.',
          originalListingUrl: 'https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineer%20university%20graduate',
          actualApplicationUrl: 'https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineer%20university%20graduate',
          destinationDomain: 'www.google.com',
          postedDate: null,
          deadline: null,
          verificationStatus: 'VERIFIED_ACTIVE'
        }
      ]
    }
  },
  {
    id: 'src_amazon_jobs',
    name: 'Amazon Student Programs',
    type: 'official',
    company: 'Amazon',
    companyType: 'Big Tech',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: {
      opportunities: [
        {
          id: 'opp_amzn_sde1_01',
          sourceJobId: 'AMZN-SDE1-IN',
          title: 'Software Development Engineer 1 (SDE-1)',
          opportunityType: 'job',
          seniorityLevel: 'Entry-level',
          location: 'Hyderabad / Bengaluru, India',
          workMode: 'Hybrid',
          experience: '0-2 years',
          experienceMinYears: 0,
          graduationBatchEligibility: ['2024', '2025', '2026'],
          compensation: null,
          skills: ['Java', 'C++', 'Distributed Systems', 'Data Structures', 'Algorithms', 'AWS'],
          description: 'Build reliable web services for Amazon e-commerce and AWS platforms.',
          originalListingUrl: 'https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer&country=IND',
          actualApplicationUrl: 'https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer&country=IND',
          destinationDomain: 'www.amazon.jobs',
          postedDate: null,
          deadline: null,
          verificationStatus: 'VERIFIED_ACTIVE'
        },
        {
          id: 'amzn_sde_intern_2027',
          sourceJobId: 'AMZN-INT-2027',
          title: 'Software Development Engineer Intern (Student Programs)',
          opportunityType: 'internship',
          seniorityLevel: 'Internship',
          location: 'Bengaluru / Hyderabad, India',
          workMode: 'Hybrid',
          experience: 'Pre-final Year Student',
          experienceMinYears: 0,
          graduationBatchEligibility: ['2027'],
          ppoAvailable: true,
          compensation: null,
          skills: ['Java', 'Python', 'C++', 'Data Structures', 'Algorithms', 'AWS'],
          description: 'Student internship program for pre-final year B.Tech/B.E. students graduating in 2027.',
          originalListingUrl: 'https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer+Intern&category=student-programs',
          actualApplicationUrl: 'https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer+Intern&category=student-programs',
          destinationDomain: 'www.amazon.jobs',
          postedDate: null,
          deadline: null,
          verificationStatus: 'VERIFIED_ACTIVE'
        }
      ]
    }
  },
  {
    id: 'src_microsoft_careers',
    name: 'Microsoft University Recruiting',
    type: 'official',
    company: 'Microsoft',
    companyType: 'Big Tech',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 120,
    config: {
      opportunities: [
        {
          id: 'opp_msft_int_2026',
          sourceJobId: 'MSFT-INT-2026',
          title: 'Software Engineering Intern (University Recruiting)',
          opportunityType: 'internship',
          seniorityLevel: 'Internship',
          location: 'Hyderabad / Bengaluru / Noida, India',
          workMode: 'Hybrid',
          experience: 'Intern / Student',
          experienceMinYears: 0,
          graduationBatchEligibility: ['2026', '2027'],
          ppoAvailable: true,
          compensation: null,
          skills: ['C#', 'C++', 'Python', 'Java', 'Data Structures', 'Algorithms', 'Azure'],
          description: 'Internship program for pre-final year students (2026/2027 batch) across Azure and Developer Division engineering teams.',
          originalListingUrl: 'https://careers.microsoft.com/v2/global/en/home.html',
          actualApplicationUrl: 'https://careers.microsoft.com/v2/global/en/home.html',
          destinationDomain: 'careers.microsoft.com',
          postedDate: null,
          deadline: null,
          verificationStatus: 'VERIFIED_ACTIVE'
        }
      ]
    }
  },
  {
    id: 'src_tcs_nqt',
    name: 'TCS National Qualifier Test (NQT)',
    type: 'official',
    company: 'TCS',
    companyType: 'IT Consulting & Services',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
    enabled: true,
    syncIntervalMinutes: 180,
    config: {
      opportunities: [
        {
          id: 'opp_tcs_nqt_01',
          sourceJobId: 'TCS-NQT-2026',
          title: 'TCS NQT National Drive (Ninja, Digital & Prime Tracks)',
          opportunityType: 'job',
          seniorityLevel: 'Graduate trainee',
          roleCategory: 'Software Engineering',
          location: 'Pan-India (Multiple Locations)',
          workMode: 'Onsite',
          experience: 'Fresher (0 yrs)',
          experienceMinYears: 0,
          graduationBatchEligibility: ['2025', '2026', '2027'],
          compensation: '3.36 - 11.5 LPA',
          salaryMin: 3.36,
          salaryMax: 11.5,
          salaryCurrency: 'LPA',
          skills: ['C++', 'Java', 'Python', 'SQL', 'Data Structures'],
          description: 'Nationwide campus hiring drive for B.E./B.Tech graduates across Ninja, Digital, and Prime tracks.',
          originalListingUrl: 'https://learning.tcsionhub.in/hub/national-qualifier-test/',
          actualApplicationUrl: 'https://learning.tcsionhub.in/hub/national-qualifier-test/',
          destinationDomain: 'learning.tcsionhub.in',
          postedDate: null,
          deadline: '2026-12-10',
          verificationStatus: 'UNKNOWN'
        }
      ]
    }
  }
];

export function instantiateAdapter(conf) {
  if (conf.type === 'greenhouse') return new GreenhouseAdapter(conf);
  if (conf.type === 'lever') return new LeverAdapter(conf);
  if (conf.type === 'ashby') return new AshbyAdapter(conf);
  if (conf.type === 'smartrecruiters') return new SmartRecruitersAdapter(conf);
  if (conf.type === 'workable') return new WorkableAdapter(conf);
  if (conf.type === 'recruitee') return new RecruiteeAdapter(conf);
  if (conf.type === 'breezy') return new BreezyAdapter(conf);
  if (conf.type === 'pinpoint') return new PinpointAdapter(conf);
  if (conf.type === 'rippling') return new RipplingAdapter(conf);
  if (conf.type === 'workday') return new WorkdayAdapter(conf);
  if (conf.type === 'remotive' || conf.type === 'arbeitnow') return new PublicFeedAdapter(conf);
  return new OfficialEnterpriseAdapter(conf);
}

export class SourceRegistry {
  constructor(configs = REGISTERED_SOURCES_CONFIG) {
    this.adapters = configs.map(conf => {
      const adapter = instantiateAdapter(conf);
      adapter.syncIntervalMinutes = conf.syncIntervalMinutes || 60;
      adapter.companyType = conf.companyType || adapter.companyType || 'Employer';
      return adapter;
    });
  }

  registerCustomSources(customConfigs = []) {
    for (const conf of customConfigs) {
      if (!conf || !conf.id || this.adapters.some(a => a.id === conf.id)) continue;
      const adapter = instantiateAdapter(conf);
      adapter.syncIntervalMinutes = conf.syncIntervalMinutes || 120;
      adapter.companyType = conf.companyType || 'Custom Company Board';
      adapter.isCustom = true;
      this.adapters.push(adapter);
    }
  }

  getAdapters() {
    return this.adapters;
  }

  getEnabledAdapters() {
    return this.adapters.filter(a => a.enabled);
  }

  getSourcesSummary(sourceHealth = {}, opportunities = []) {
    return this.adapters.map(a => {
      const h = sourceHealth[a.id] || {};
      const activeCount = opportunities.filter(o =>
        (o.source || '').toLowerCase().includes((a.company || '').toLowerCase()) ||
        (a.type === 'remotive' && o.sourceType === 'remotive') ||
        (a.type === 'arbeitnow' && o.sourceType === 'arbeitnow')
      ).filter(o => !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus)).length;

      return {
        id: a.id,
        name: a.name,
        type: a.type,
        company: a.company,
        companyType: a.companyType || 'Employer',
        enabled: a.enabled,
        isCustom: Boolean(a.isCustom),
        syncIntervalMinutes: a.syncIntervalMinutes || 60,
        lastSync: h.lastAttemptAt || a.lastSync || null,
        lastSuccessAt: h.lastSuccessAt || (a.isLive ? a.lastSync : null),
        lastError: h.lastError ?? a.lastError ?? null,
        consecutiveFailures: h.consecutiveFailures || 0,
        nextScheduledSyncAt: h.nextAllowedSyncAt || null,
        syncCount: a.syncCount || h.lastFetchedCount || 0,
        activeOpportunityCount: activeCount,
        isLive: Boolean(h.lastSuccessAt || a.isLive)
      };
    });
  }

  getCoverageReport(sourceHealth = {}, opportunities = []) {
    return {
      integratedAdapters: this.getSourcesSummary(sourceHealth, opportunities),
      platformMatrix: PLATFORM_COVERAGE_MATRIX,
      totalActiveOpportunities: opportunities.filter(
        o => !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus)
      ).length
    };
  }
}
