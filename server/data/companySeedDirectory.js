import { EXPANDED_COMPANIES } from './expandedCompanies.js';

/**
 * Curated Verified Company Directory spanning Indian Startups, SaaS, Fintech, AI/ML,
 * Small & Mid-Sized Tech Firms, Product Companies, IT Services, and Global Remote Employers.
 * NOTE: `atsProvider` and `atsBoardId` are ONLY populated where genuinely known/verified;
 * otherwise left `null` for the Company Discovery Pipeline to probe or mark `AWAITING_ATS_ID`.
 */
export const BASE_SEED_DIRECTORY = [
  // Indian Startups, SaaS & Product Companies
  {
    name: 'Razorpay', officialWebsite: 'https://razorpay.com', careersPageUrl: 'https://razorpay.com/jobs/',
    country: 'India', hiringLocations: ['Bengaluru', 'India'], industry: 'Fintech',
    companySizeCategory: 'Large company', atsProvider: 'greenhouse', atsBoardId: 'razorpaysoftwareprivatelimited',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'BrowserStack', officialWebsite: 'https://www.browserstack.com', careersPageUrl: 'https://www.browserstack.com/careers',
    country: 'India', hiringLocations: ['Mumbai', 'Bengaluru', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'browserstack',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Postman', officialWebsite: 'https://www.postman.com', careersPageUrl: 'https://www.postman.com/company/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'San Francisco', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'postman',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Groww', officialWebsite: 'https://groww.in', careersPageUrl: 'https://groww.in/careers',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Large company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Zerodha', officialWebsite: 'https://zerodha.com', careersPageUrl: 'https://zerodha.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'CRED', officialWebsite: 'https://cred.club', careersPageUrl: 'https://careers.cred.club/',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Medium-sized company', atsProvider: 'lever', atsBoardId: 'cred',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Meesho', officialWebsite: 'https://www.meesho.com', careersPageUrl: 'https://www.meesho.io/jobs',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'E-Commerce',
    companySizeCategory: 'Large company', atsProvider: 'lever', atsBoardId: 'meesho',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Hasura', officialWebsite: 'https://hasura.io', careersPageUrl: 'https://hasura.io/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Small company', atsProvider: 'greenhouse', atsBoardId: 'hasura',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Appsmith', officialWebsite: 'https://www.appsmith.com', careersPageUrl: 'https://www.appsmith.com/careers',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Small company', atsProvider: 'ashby', atsBoardId: 'appsmith',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Sprinto', officialWebsite: 'https://sprinto.com', careersPageUrl: 'https://sprinto.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'Cybersecurity / SaaS',
    companySizeCategory: 'Small company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian SaaS Directory'
  },
  {
    name: 'Chargebee', officialWebsite: 'https://www.chargebee.com', careersPageUrl: 'https://www.chargebee.com/company/careers/',
    country: 'India', hiringLocations: ['Chennai', 'Bengaluru', 'Remote'], industry: 'SaaS / Fintech',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'chargebee',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Freshworks', officialWebsite: 'https://www.freshworks.com', careersPageUrl: 'https://www.freshworks.com/company/careers/',
    country: 'India', hiringLocations: ['Chennai', 'Bengaluru', 'Hyderabad'], industry: 'Enterprise SaaS',
    companySizeCategory: 'Large company', atsProvider: 'smartrecruiters', atsBoardId: 'Freshworks',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Zoho', officialWebsite: 'https://www.zoho.com', careersPageUrl: 'https://www.zoho.com/careers/',
    country: 'India', hiringLocations: ['Chennai', 'Tenkasi', 'Madurai'], industry: 'Enterprise SaaS',
    companySizeCategory: 'Enterprise', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Product Directory'
  },
  {
    name: 'Juspay', officialWebsite: 'https://juspay.in', careersPageUrl: 'https://juspay.in/careers',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Cashfree Payments', officialWebsite: 'https://www.cashfree.com', careersPageUrl: 'https://www.cashfree.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Fintech Directory'
  },
  {
    name: 'Setu', officialWebsite: 'https://setu.co', careersPageUrl: 'https://setu.co/careers',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'Fintech',
    companySizeCategory: 'Small company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Sarvam AI', officialWebsite: 'https://www.sarvam.ai', careersPageUrl: 'https://www.sarvam.ai/careers',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'AI/ML Startup',
    companySizeCategory: 'Early-stage startup', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian AI Startup Directory'
  },
  {
    name: 'Krutrim', officialWebsite: 'https://www.olakrutrim.com', careersPageUrl: 'https://www.olakrutrim.com/careers',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'AI/ML Startup',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian AI Startup Directory'
  },
  {
    name: 'Druva', officialWebsite: 'https://www.druva.com', careersPageUrl: 'https://www.druva.com/about/careers',
    country: 'India', hiringLocations: ['Pune', 'Sunnyvale'], industry: 'Cloud / Cybersecurity',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'druva',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'HackerRank', officialWebsite: 'https://www.hackerrank.com', careersPageUrl: 'https://www.hackerrank.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'EdTech / Developer Tools',
    companySizeCategory: 'Small company', atsProvider: 'greenhouse', atsBoardId: 'hackerrank',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Darwinbox', officialWebsite: 'https://darwinbox.com', careersPageUrl: 'https://darwinbox.com/careers',
    country: 'India', hiringLocations: ['Hyderabad', 'Bengaluru'], industry: 'Enterprise SaaS',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian SaaS Directory'
  },
  {
    name: 'Wingify', officialWebsite: 'https://wingify.com', careersPageUrl: 'https://wingify.com/careers/',
    country: 'India', hiringLocations: ['New Delhi', 'Remote'], industry: 'SaaS',
    companySizeCategory: 'Small company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian SaaS Directory'
  },
  {
    name: 'Ather Energy', officialWebsite: 'https://www.atherenergy.com', careersPageUrl: 'https://www.atherenergy.com/careers',
    country: 'India', hiringLocations: ['Bengaluru', 'Hosur'], industry: 'EV / Embedded & Software',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Product Directory'
  },
  {
    name: 'Smallcase', officialWebsite: 'https://www.smallcase.com', careersPageUrl: 'https://www.smallcase.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'Fintech',
    companySizeCategory: 'Small company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Plum', officialWebsite: 'https://www.plumhq.com', careersPageUrl: 'https://www.plumhq.com/careers',
    country: 'India', hiringLocations: ['Bengaluru', 'Remote'], industry: 'Healthcare Technology',
    companySizeCategory: 'Early-stage startup', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Porter', officialWebsite: 'https://porter.in', careersPageUrl: 'https://porter.in/careers',
    country: 'India', hiringLocations: ['Bengaluru', 'Mumbai'], industry: 'Logistics',
    companySizeCategory: 'Medium-sized company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Startup Directory'
  },
  {
    name: 'Delhivery', officialWebsite: 'https://www.delhivery.com', careersPageUrl: 'https://www.delhivery.com/careers/',
    country: 'India', hiringLocations: ['Gurugram', 'Bengaluru'], industry: 'Logistics',
    companySizeCategory: 'Large company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Tech Directory'
  },
  {
    name: 'PhysicsWallah', officialWebsite: 'https://www.pw.live', careersPageUrl: 'https://www.pw.live/careers',
    country: 'India', hiringLocations: ['Noida', 'Bengaluru'], industry: 'EdTech',
    companySizeCategory: 'Large company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian EdTech Directory'
  },
  {
    name: 'PhonePe', officialWebsite: 'https://www.phonepe.com', careersPageUrl: 'https://www.phonepe.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'Pune'], industry: 'Fintech',
    companySizeCategory: 'Large company', atsProvider: 'greenhouse', atsBoardId: 'phonepe',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Swiggy', officialWebsite: 'https://www.swiggy.com', careersPageUrl: 'https://careers.swiggy.com/',
    country: 'India', hiringLocations: ['Bengaluru'], industry: 'E-Commerce / Logistics',
    companySizeCategory: 'Large company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian Product Directory'
  },
  {
    name: 'TCS', officialWebsite: 'https://www.tcs.com', careersPageUrl: 'https://www.tcs.com/careers',
    country: 'India', hiringLocations: ['Pan-India', 'Nagpur', 'Pune', 'Bengaluru'], industry: 'IT Services / Consulting',
    companySizeCategory: 'Enterprise', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian IT Services Directory'
  },
  {
    name: 'Infosys', officialWebsite: 'https://www.infosys.com', careersPageUrl: 'https://www.infosys.com/careers/',
    country: 'India', hiringLocations: ['Bengaluru', 'Pune', 'Nagpur', 'Hyderabad'], industry: 'IT Services / Consulting',
    companySizeCategory: 'Enterprise', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian IT Services Directory'
  },
  {
    name: 'Persistent Systems', officialWebsite: 'https://www.persistent.com', careersPageUrl: 'https://www.persistent.com/careers/',
    country: 'India', hiringLocations: ['Nagpur', 'Pune', 'Bengaluru'], industry: 'IT Services / Product Engineering',
    companySizeCategory: 'Large company', atsProvider: null, atsBoardId: null,
    sourceDiscoveryMethod: 'Indian IT Services Directory'
  },

  // Global Startups, Early-Stage, Small & Mid-Sized Tech (with Verified Public ATS Boards)
  {
    name: 'PostHog', officialWebsite: 'https://posthog.com', careersPageUrl: 'https://posthog.com/careers',
    country: 'Global (Remote)', hiringLocations: ['Remote'], industry: 'Developer Tools / Analytics',
    companySizeCategory: 'Small company', atsProvider: 'ashby', atsBoardId: 'PostHog',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Linear', officialWebsite: 'https://linear.app', careersPageUrl: 'https://linear.app/careers',
    country: 'USA / Remote', hiringLocations: ['San Francisco', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Small company', atsProvider: 'ashby', atsBoardId: 'linear',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Supabase', officialWebsite: 'https://supabase.com', careersPageUrl: 'https://supabase.com/careers',
    country: 'Global (Remote)', hiringLocations: ['Remote'], industry: 'Developer Tools / Database',
    companySizeCategory: 'Small company', atsProvider: 'ashby', atsBoardId: 'supabase',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Vercel', officialWebsite: 'https://vercel.com', careersPageUrl: 'https://vercel.com/careers',
    country: 'USA / Remote', hiringLocations: ['San Francisco', 'Remote'], industry: 'Cloud / Developer Tools',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'vercel',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Grafana Labs', officialWebsite: 'https://grafana.com', careersPageUrl: 'https://grafana.com/about/careers/',
    country: 'Global (Remote)', hiringLocations: ['Remote', 'India', 'EMEA', 'US'], industry: 'Observability / Cloud',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'grafanalabs',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'GitLab', officialWebsite: 'https://about.gitlab.com', careersPageUrl: 'https://about.gitlab.com/jobs/',
    country: 'Global (Remote)', hiringLocations: ['Remote', 'India'], industry: 'Developer Tools / DevSecOps',
    companySizeCategory: 'Large company', atsProvider: 'greenhouse', atsBoardId: 'gitlab',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Modal', officialWebsite: 'https://modal.com', careersPageUrl: 'https://modal.com/careers',
    country: 'USA', hiringLocations: ['New York', 'San Francisco'], industry: 'AI/ML Infrastructure',
    companySizeCategory: 'Early-stage startup', atsProvider: 'ashby', atsBoardId: 'modal',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'LangChain', officialWebsite: 'https://www.langchain.com', careersPageUrl: 'https://www.langchain.com/careers',
    country: 'USA', hiringLocations: ['San Francisco'], industry: 'AI/ML Startup',
    companySizeCategory: 'Early-stage startup', atsProvider: 'ashby', atsBoardId: 'langchain',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Retool', officialWebsite: 'https://retool.com', careersPageUrl: 'https://retool.com/careers',
    country: 'USA / India', hiringLocations: ['San Francisco', 'Bengaluru', 'Remote'], industry: 'Developer Tools / SaaS',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'retool',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Weights & Biases', officialWebsite: 'https://wandb.ai', careersPageUrl: 'https://wandb.ai/careers',
    country: 'USA', hiringLocations: ['San Francisco', 'Remote'], industry: 'AI/ML Startup',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'wandb',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Anthropic', officialWebsite: 'https://www.anthropic.com', careersPageUrl: 'https://www.anthropic.com/careers',
    country: 'USA', hiringLocations: ['San Francisco', 'New York', 'London'], industry: 'AI/ML',
    companySizeCategory: 'Medium-sized company', atsProvider: 'greenhouse', atsBoardId: 'anthropic',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  },
  {
    name: 'Databricks', officialWebsite: 'https://www.databricks.com', careersPageUrl: 'https://www.databricks.com/company/careers',
    country: 'USA / India', hiringLocations: ['Bengaluru', 'San Francisco', 'Amsterdam'], industry: 'Data & AI',
    companySizeCategory: 'Enterprise', atsProvider: 'greenhouse', atsBoardId: 'databricks',
    sourceDiscoveryMethod: 'Verified ATS Directory'
  }
];

export const COMPANY_SEED_DIRECTORY = [
  ...BASE_SEED_DIRECTORY,
  ...EXPANDED_COMPANIES
];
