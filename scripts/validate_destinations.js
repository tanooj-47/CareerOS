import { verifyOpportunity } from '../server/services/linkVerifier.js';

async function validateDestinations() {
  console.log("======================================================================");
  console.log("  ORBIT — REAL APPLICATION DESTINATION & LINK VERIFICATION AUDIT      ");
  console.log("======================================================================\n");

  const testCases = [
    // 1. Direct ATS Greenhouse Live Job (Cloudflare)
    {
      company: "Cloudflare",
      title: "AI Security Research & Red Team Engineer",
      originalListingUrl: "https://boards.greenhouse.io/cloudflare/jobs/8097321?gh_jid=8097321",
      actualApplicationUrl: "https://boards.greenhouse.io/cloudflare/jobs/8097321?gh_jid=8097321#app",
      expectedType: "Direct ATS Live Job"
    },
    // 2. Direct ATS Greenhouse Live Job (Dropbox)
    {
      company: "Dropbox",
      title: "Application Security Engineer",
      originalListingUrl: "https://jobs.dropbox.com/listing/8328516?gh_jid=8328516",
      actualApplicationUrl: "https://jobs.dropbox.com/listing/8328516?gh_jid=8328516#app",
      expectedType: "Direct ATS / Company Branded Greenhouse Job"
    },
    // 3. Direct ATS Lever Live Job (Meesho)
    {
      company: "Meesho",
      title: "AM/ Manager - Risk & Decision Science",
      originalListingUrl: "https://jobs.lever.co/meesho/7d9af9b5-c1c7-48ec-bbb5-9b25e49f6596",
      actualApplicationUrl: "https://jobs.lever.co/meesho/7d9af9b5-c1c7-48ec-bbb5-9b25e49f6596/apply",
      expectedType: "Direct ATS Lever Live Apply Page"
    },
    // 4. Direct ATS Lever Live Job (CRED)
    {
      company: "CRED",
      title: "area collections manager chennai- flows",
      originalListingUrl: "https://jobs.lever.co/cred/af4cc539-ea8b-4405-8067-2d7d729c9759",
      actualApplicationUrl: "https://jobs.lever.co/cred/af4cc539-ea8b-4405-8067-2d7d729c9759/apply",
      expectedType: "Direct ATS Lever Live Apply Page"
    },
    // 5. Official Enterprise Portal (Google Careers)
    {
      company: "Google",
      title: "Software Engineering Intern (Summer 2026/2027)",
      originalListingUrl: "https://careers.google.com/jobs/results/?q=software+engineering+intern",
      actualApplicationUrl: "https://careers.google.com/jobs/results/?q=software+engineering+intern",
      expectedType: "Enterprise Portal Direct Search / Application"
    },
    // 6. Direct ATS Greenhouse Live Job (Elastic)
    {
      company: "Elastic",
      title: "ABM Regional Manager, EMEA",
      originalListingUrl: "https://jobs.elastic.co/jobs?gh_jid=8365321&gh_jid=8365321",
      actualApplicationUrl: "https://jobs.elastic.co/jobs?gh_jid=8365321&gh_jid=8365321#app",
      expectedType: "Direct Branded ATS Apply Endpoint"
    },
    // 7. Expired / Non-Existent Job ID on Amazon Jobs (Testing 404 detection)
    {
      company: "Amazon",
      title: "Expired Role (Non-existent ID)",
      originalListingUrl: "https://www.amazon.jobs/en/jobs/999999999",
      actualApplicationUrl: "https://www.amazon.jobs/en/jobs/999999999",
      expectedType: "Expired / Broken Job Link (Expected: BROKEN_LINK or 404)"
    },
    // 8. Fabricated Legacy Synthetic URL (Testing old 404 bug detection)
    {
      company: "Razorpay (Synthetic Legacy)",
      title: "Synthetic SDE1 (Old Bug Reproduction)",
      originalListingUrl: "https://razorpay.com/careers/sde1-core-payments-fabricated-slug",
      actualApplicationUrl: "https://razorpay.com/careers/sde1-core-payments-fabricated-slug",
      expectedType: "Fabricated Legacy Slug (Expected: BROKEN_LINK / 404)"
    },
    // 9. Redirected Opportunity (HTTP -> HTTPS or vanity -> ATS)
    {
      company: "Stripe",
      title: "Abuse Investigator",
      originalListingUrl: "http://stripe.com/jobs/search?gh_jid=8172510",
      actualApplicationUrl: "http://stripe.com/jobs/search?gh_jid=8172510#app",
      expectedType: "Redirected (HTTP -> HTTPS) Branded Endpoint"
    },
    // 10. Official Portal (TCS iON Hub)
    {
      company: "TCS",
      title: "TCS NQT National Drive",
      originalListingUrl: "https://learning.tcsionhub.in/hub/national-qualifier-test/",
      actualApplicationUrl: "https://learning.tcsionhub.in/hub/national-qualifier-test/",
      expectedType: "Official Portal"
    }
  ];

  let verifiedActiveCount = 0;
  let brokenCount = 0;
  let unknownCount = 0;
  let closedCount = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    console.log(`[TEST CASE ${i + 1}/10] ${tc.company} — "${tc.title}"`);
    console.log(`  Expected Category: ${tc.expectedType}`);
    console.log(`  Input URL:         ${tc.actualApplicationUrl}`);

    const res = await verifyOpportunity({
      title: tc.title,
      company: tc.company,
      actualApplicationUrl: tc.actualApplicationUrl,
      originalListingUrl: tc.originalListingUrl
    });

    console.log(`  Resolved Status:   ${res.status}`);
    console.log(`  HTTP Code:         ${res.httpCode}`);
    console.log(`  Destination URL:   ${res.destinationUrl}`);
    console.log(`  Destination Domain: ${res.destinationDomain}`);
    console.log(`  Redirect Count:    ${res.redirectChain?.length || 0}`);
    console.log(`  Verdict:           ${res.reason}`);
    console.log("----------------------------------------------------------------------\n");

    if (res.status === 'VERIFIED_ACTIVE') verifiedActiveCount++;
    else if (res.status === 'BROKEN_LINK') brokenCount++;
    else if (res.status === 'UNKNOWN') unknownCount++;
    else if (res.status === 'VERIFIED_CLOSED') closedCount++;
  }

  console.log("=== DESTINATION LINK VERIFICATION AUDIT SUMMARY ===");
  console.log(`Total URLs Probed:      ${testCases.length}`);
  console.log(`VERIFIED_ACTIVE:        ${verifiedActiveCount}`);
  console.log(`BROKEN_LINK (Safely Caught): ${brokenCount}`);
  console.log(`UNKNOWN / Bot Protected: ${unknownCount}`);
  console.log(`VERIFIED_CLOSED:        ${closedCount}`);
}

validateDestinations();
