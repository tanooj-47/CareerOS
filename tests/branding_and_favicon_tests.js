import assert from 'assert';
import fs from 'fs';
import path from 'path';

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.strictEqual(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} is not a valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

function run() {
  console.log('=== STARTING CAREEROS BRANDING & FAVICON TESTS ===');

  const publicDir = path.resolve(process.cwd(), 'public');
  const expectedPngs = [
    ['favicon-16x16.png', 16, 16],
    ['favicon-32x32.png', 32, 32],
    ['apple-touch-icon.png', 180, 180],
    ['icon-192.png', 192, 192],
    ['icon-512.png', 512, 512]
  ];
  for (const [name, w, h] of expectedPngs) {
    const p = path.join(publicDir, name);
    assert.ok(fs.existsSync(p), `Missing ${name}`);
    const dims = readPngDimensions(p);
    assert.strictEqual(dims.width, w, `${name} width mismatch`);
    assert.strictEqual(dims.height, h, `${name} height mismatch`);
  }

  for (const svgName of ['favicon.svg', 'career-os-symbol.svg', 'career-os-logo.svg']) {
    const p = path.join(publicDir, svgName);
    assert.ok(fs.existsSync(p), `Missing ${svgName}`);
    const content = fs.readFileSync(p, 'utf8');
    assert.ok(content.includes('<svg') && content.includes('</svg>'), `${svgName} invalid SVG`);
  }

  const icoBuf = fs.readFileSync(path.join(publicDir, 'favicon.ico'));
  assert.ok(icoBuf.length > 100 && icoBuf.readUInt16LE(0) === 0 && icoBuf.readUInt16LE(2) === 1, 'Invalid favicon.ico');
  console.log('[PASS] 1. All CareerOS SVG, PNG (16/32/180/192/512), and ICO assets valid');

  const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.name, 'CareerOS');
  assert.strictEqual(manifest.short_name, 'CareerOS');
  assert.strictEqual(manifest.background_color, '#080D24');

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('<title>CareerOS'), 'index.html title must be CareerOS');
  assert.ok(indexHtml.includes('/favicon.svg') && indexHtml.includes('/favicon.ico') && indexHtml.includes('/apple-touch-icon.png') && indexHtml.includes('/manifest.webmanifest'));
  console.log('[PASS] 2. index.html metadata, favicons, and manifest.webmanifest verified');

  const sidebar = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Sidebar.jsx'), 'utf8');
  const authGate = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthGate.jsx'), 'utf8');
  assert.ok(sidebar.includes('Career') && sidebar.includes('/career-os-symbol.svg') && !sidebar.includes('>ORBIT<'));
  assert.ok(authGate.includes('CareerOS') && authGate.includes('/career-os-symbol.svg'));
  console.log('[PASS] 3. Sidebar & AuthGate CareerOS branding verified');

  const readme = fs.readFileSync(path.resolve(process.cwd(), 'README.md'), 'utf8');
  assert.ok(readme.includes('CareerOS') && readme.includes('CAREEROS_SYSTEM_ARCHITECTURE.md'));
  for (const doc of [
    'CAREEROS_SYSTEM_ARCHITECTURE.md',
    'CAREEROS_DATABASE_DESIGN.md',
    'CAREEROS_API_DOCUMENTATION.md',
    'CAREEROS_SECURITY_DESIGN.md',
    'CAREEROS_DEPLOYMENT_GUIDE.md',
    'CAREEROS_INTERVIEW_PREPARATION.md'
  ]) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), doc)), `Missing renamed doc ${doc}`);
  }
  console.log('[PASS] 4. README and all 6 CAREEROS_*.md documentation files verified');

  console.log('\nBRANDING & FAVICON SUITE COMPLETE: 4 PASSED, 0 FAILED');
}

run();
