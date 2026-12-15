import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  validateUploadFile,
  buildScopedStorageKey,
  verifyStorageOwnership,
  getStorageProvider
} from '../server/services/storageService.js';

async function runTests() {
  console.log('=== STARTING PHASE 2 DATABASE & STORAGE TESTS ===');

  // 1. Upload validation (magic bytes, size, MIME)
  const fakePdfExe = Buffer.from('MZ\x90\x00not a real pdf');
  assert.throws(
    () => validateUploadFile({ buffer: fakePdfExe, mimeType: 'application/pdf', filename: 'evil.pdf' }),
    /Invalid PDF file signature/
  );

  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const metaPdf = validateUploadFile({ buffer: validPdf, mimeType: 'application/pdf', filename: 'resume.pdf' });
  assert.ok(metaPdf.sha256.length === 64);

  const validDocx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const metaDocx = validateUploadFile({
    buffer: validDocx,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    filename: 'resume.docx'
  });
  assert.strictEqual(metaDocx.sizeBytes, 6);

  assert.throws(
    () => validateUploadFile({ buffer: Buffer.alloc(11 * 1024 * 1024, 0x25), mimeType: 'application/pdf', filename: 'big.pdf' }),
    /exceeds maximum/
  );
  console.log('[PASS] 1. File signature, MIME, and size validation enforced');

  // 2. Scoped storage keys & cross-user ownership checks
  const keyA = buildScopedStorageKey({ userId: 'usr_A', category: 'originals', filename: '../secret resume.pdf' });
  assert.ok(keyA.startsWith('usr_A/originals/'));
  assert.strictEqual(verifyStorageOwnership(keyA, 'usr_A'), true);
  assert.strictEqual(verifyStorageOwnership(keyA, 'usr_B'), false);
  assert.strictEqual(verifyStorageOwnership('usr_A/../usr_B/file.pdf', 'usr_A'), false);
  console.log('[PASS] 2. Unique scoped storage keys & ownership isolation verified');

  // 3. LocalStorageProvider round-trip & path traversal guard
  process.env.ORBIT_STORAGE_PROVIDER = 'local';
  const tmpDir = path.resolve(process.cwd(), 'server', 'uploads_test_phase2');
  process.env.ORBIT_UPLOADS_DIR = tmpDir;
  const storage = getStorageProvider();
  await storage.putObject({ storageKey: keyA, buffer: validPdf, contentType: 'application/pdf' });
  const loaded = await storage.getObject(keyA);
  assert.ok(loaded && loaded.equals(validPdf));
  await assert.rejects(() => storage.getObject('../../.env'), /Invalid storage key|Path traversal/);
  await storage.deleteObject(keyA);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('[PASS] 3. LocalStorageProvider put/get/delete and traversal guard verified');

  // 4. Optional live PostgreSQL reconciliation check if DATABASE_URL is present
  if (process.env.DATABASE_URL) {
    const { initPgPool, closePgPool } = await import('../server/db/postgresPool.js');
    const pool = await initPgPool();
    const res = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM opportunities) AS opps,
        (SELECT COUNT(*)::int FROM companies) AS cmps,
        (SELECT COUNT(*)::int FROM applications WHERE user_id = 'usr_101') AS apps
    `);
    assert.ok(res.rows[0].opps >= 6635);
    assert.ok(res.rows[0].cmps >= 1056);
    assert.ok(res.rows[0].apps >= 3);
    await closePgPool();
    console.log('[PASS] 4. Live Neon PostgreSQL counts verified:', res.rows[0]);
  }

  console.log('\nPHASE 2 SUITE COMPLETE: ALL CHECKS PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
