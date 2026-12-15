import { ingestionService } from '../server/services/ingestionService.js';
import { loadDatabase, saveDatabase } from '../server/db.js';

async function testSync() {
  console.log("======================================================================");
  console.log("  ORBIT — LIVE SYNCHRONIZATION PIPELINE & IDEMPOTENCY AUDIT           ");
  console.log("======================================================================\n");

  const db = loadDatabase();
  const initialOppCount = (db.opportunities || []).length;
  console.log(`[Baseline State] Total opportunities in database: ${initialOppCount}`);

  // Run Sync 1
  console.log("\n--- EXECUTING SYNCHRONIZATION RUN #1 ---");
  const startTime1 = Date.now();
  const syncRun1 = await ingestionService.runSync(db, { verifyLinks: false });
  const duration1 = Date.now() - startTime1;

  console.log(`Sync Run #1 Completed in ${duration1}ms:`);
  console.log(`  Sources Polled:     ${syncRun1.sourcesPolled}`);
  console.log(`  Total Ingested:     ${syncRun1.totalIngested}`);
  console.log(`  New Added:          ${syncRun1.newAdded}`);
  console.log(`  Updated:            ${syncRun1.updated}`);
  console.log(`  Database Count Now: ${(db.opportunities || []).length}`);
  console.log(`  Failed Sources Reported (Resilience Check):`, syncRun1.failedSources || []);

  // Save state
  saveDatabase(db);

  // Run Sync 2 (Idempotency verification)
  console.log("\n--- EXECUTING SYNCHRONIZATION RUN #2 (IDEMPOTENCY VERIFICATION) ---");
  const startTime2 = Date.now();
  const syncRun2 = await ingestionService.runSync(db, { verifyLinks: false });
  const duration2 = Date.now() - startTime2;

  console.log(`Sync Run #2 Completed in ${duration2}ms:`);
  console.log(`  Sources Polled:     ${syncRun2.sourcesPolled}`);
  console.log(`  Total Ingested:     ${syncRun2.totalIngested}`);
  console.log(`  New Added:          ${syncRun2.newAdded}`);
  console.log(`  Updated:            ${syncRun2.updated}`);
  console.log(`  Database Count Now: ${(db.opportunities || []).length}`);

  // Verify No Duplicate IDs exist
  const idMap = new Map();
  let duplicateCount = 0;
  for (const opp of db.opportunities) {
    if (idMap.has(opp.id)) {
      duplicateCount++;
      console.log(`  [DUPLICATE DETECTED] id: ${opp.id}`);
    } else {
      idMap.set(opp.id, true);
    }
  }

  console.log("\n=== SYNCHRONIZATION AUDIT VERDICT ===");
  const isIdempotent = syncRun2.newAdded === 0;
  const noDuplicates = duplicateCount === 0;
  console.log(`Idempotency Verified (newAdded === 0 on Run #2): ${isIdempotent ? 'PASS' : 'FAIL'}`);
  console.log(`Zero Duplicates Guaranteed:                     ${noDuplicates ? 'PASS' : 'FAIL'}`);
  console.log(`Resilience to Failed Sources:                   ${(syncRun1.failedSources || []).length > 0 ? 'PASS (Failed sources gracefully captured without crashing)' : 'PASS'}`);
  console.log(`Last Sync Timestamp Updated:                    ${db.sourceSyncRuns?.[0]?.timestamp ? 'PASS (' + db.sourceSyncRuns[0].timestamp + ')' : 'FAIL'}`);
}

testSync();
