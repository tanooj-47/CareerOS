import { SourceRegistry } from '../server/services/jobSources/SourceRegistry.js';

async function validateAllSources() {
  console.log("======================================================================");
  console.log("  ORBIT — INDEPENDENT LIVE SOURCE INTEGRATION & REAL-NETWORK AUDIT    ");
  console.log("======================================================================\n");

  const registry = new SourceRegistry();
  const adapters = registry.getAdapters();
  const results = [];

  for (const adapter of adapters) {
    const startTime = Date.now();
    let httpStatus = null;
    let endpointUrl = "";
    
    if (adapter.type === 'greenhouse') {
      endpointUrl = `https://boards-api.greenhouse.io/v1/boards/${adapter.boardToken}/jobs`;
    } else if (adapter.type === 'lever') {
      endpointUrl = `https://api.lever.co/v0/postings/${adapter.companySlug}?mode=json`;
    } else {
      endpointUrl = adapter.config?.opportunities?.[0]?.originalListingUrl || "https://careers.company.com";
    }

    try {
      // First probe direct HTTP response
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(endpointUrl, {
        headers: { 'User-Agent': 'Orbit-Career-Discovery/2.0' },
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      httpStatus = res.status;
    } catch (e) {
      httpStatus = `ERROR: ${e.message}`;
    }

    // Now call the adapter's fetchJobs with liveOnly: true
    let jobs = [];
    let isSuccess = false;
    let rawError = null;

    try {
      jobs = await adapter.fetchJobs({ liveOnly: true });
      isSuccess = adapter.isLive !== false && jobs.length > 0;
      rawError = adapter.lastError;
    } catch (err) {
      isSuccess = false;
      rawError = err.message;
    }

    const duration = Date.now() - startTime;
    const activeCount = jobs.filter(j => j.verificationStatus === 'VERIFIED_ACTIVE').length;
    const withAppUrl = jobs.filter(j => !!j.actualApplicationUrl).length;
    const withMissingInfo = jobs.filter(j => !j.title || !j.company || !j.actualApplicationUrl || !j.location).length;

    const sourceReport = {
      sourceName: adapter.name,
      sourceType: adapter.type,
      company: adapter.company,
      endpoint: endpointUrl,
      httpStatus,
      success: isSuccess,
      retrievedCount: jobs.length,
      activeOpportunities: activeCount,
      withApplicationUrls: withAppUrl,
      withMissingInformation: withMissingInfo,
      lastSyncTime: adapter.lastSync || new Date().toISOString(),
      durationMs: duration,
      error: rawError,
      sampleJobs: jobs.slice(0, 3).map(j => ({
        id: j.id,
        title: j.title,
        location: j.location,
        applicationUrl: j.actualApplicationUrl,
        destinationDomain: j.destinationDomain
      }))
    };

    results.push(sourceReport);

    console.log(`SOURCE: ${sourceReport.sourceName} (${sourceReport.sourceType.toUpperCase()})`);
    console.log(`  Endpoint / Identifier: ${sourceReport.endpoint}`);
    console.log(`  HTTP Response:         ${sourceReport.httpStatus}`);
    console.log(`  Integration Succeeded: ${sourceReport.success ? 'YES' : 'NO'}`);
    console.log(`  Opportunities Retrieved: ${sourceReport.retrievedCount} (Active: ${sourceReport.activeOpportunities}, With App URL: ${sourceReport.withApplicationUrls})`);
    console.log(`  Missing Info Count:    ${sourceReport.withMissingInformation}`);
    console.log(`  Last Sync Time:        ${sourceReport.lastSyncTime} (${sourceReport.durationMs}ms)`);
    if (sourceReport.error) {
      console.log(`  Failure Diagnosis:     ${sourceReport.error}`);
    }
    if (sourceReport.sampleJobs.length > 0) {
      console.log(`  Sample Live Opportunities:`);
      sourceReport.sampleJobs.forEach((s, idx) => {
        console.log(`    ${idx + 1}. "${s.title}" (${s.location}) -> ${s.applicationUrl}`);
      });
    }
    console.log("----------------------------------------------------------------------\n");
  }

  // Summary
  console.log("=== LIVE SOURCE INTEGRATION AUDIT SUMMARY ===");
  const liveWorking = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  console.log(`Total Configured Sources: ${results.length}`);
  console.log(`Live Operational Sources: ${liveWorking.length}`);
  console.log(`Failed / Retired Sources: ${failed.length}`);
  console.log(`Total Live Vacancies Retrieved: ${liveWorking.reduce((acc, r) => acc + r.retrievedCount, 0)}`);
}

validateAllSources();
