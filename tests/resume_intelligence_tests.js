process.env.NODE_ENV = 'test';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PassThrough } from 'stream';
import { EventEmitter } from 'events';
import { IncomingMessage } from 'http';
import app from '../server/index.js';
import { resetDatabaseCache, getDbFilePath, getStoragePaths } from '../server/db.js';
import {
  exportEditorContentToPdf,
  exportEditorContentToDocx,
  extractDocumentText
} from '../server/services/documentService.js';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message || err);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// In-process Express dispatcher supporting JSON, multipart/form-data streams, and binary res.download
function dispatch(method, url, body = null, multipart = null) {
  return new Promise((resolve) => {
    const fakeSocket = new PassThrough();
    fakeSocket.remoteAddress = '127.0.0.1';

    let req;
    let multipartPayload = null;
    if (multipart) {
      const boundary = `----OrbitBoundary${Date.now()}${Math.round(Math.random() * 1e5)}`;
      const chunks = [];
      for (const field of (multipart.fields || [])) {
        chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n${field.value}\r\n`));
      }
      if (multipart.file) {
        const f = multipart.file;
        chunks.push(Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${f.fieldName || 'resumeFile'}"; filename="${f.filename}"\r\nContent-Type: ${f.contentType || 'application/octet-stream'}\r\n\r\n`
        ));
        chunks.push(f.buffer);
        chunks.push(Buffer.from('\r\n'));
      }
      chunks.push(Buffer.from(`--${boundary}--\r\n`));
      multipartPayload = Buffer.concat(chunks);

      req = new IncomingMessage(fakeSocket);
      req.method = method;
      req.url = url;
      req.headers = {
        'content-type': `multipart/form-data; boundary=${boundary}`,
        'content-length': String(multipartPayload.length)
      };
    } else {
      req = new EventEmitter();
      req.method = method;
      req.url = url;
      req.headers = { 'content-type': 'application/json' };
      req.body = body || {};
      req.socket = fakeSocket;
      req.connection = fakeSocket;
    }

    const res = new PassThrough();
    res.socket = fakeSocket;
    res.statusCode = 200;
    res.headers = {};
    const outChunks = [];
    let resolved = false;

    const finish = () => {
      if (resolved) return;
      resolved = true;
      const rawBuffer = Buffer.concat(outChunks);
      const text = rawBuffer.toString('utf-8');
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { parsed = text; }
      resolve({ status: res.statusCode, headers: res.headers, body: parsed, rawBuffer });
    };

    res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
    res.getHeader = (k) => res.headers[k.toLowerCase()];
    res.removeHeader = (k) => { delete res.headers[k.toLowerCase()]; };
    res.status = (code) => { res.statusCode = code; return res; };
    res.type = (t) => { res.setHeader('content-type', t); return res; };
    res.json = (obj) => {
      res.setHeader('content-type', 'application/json');
      outChunks.push(Buffer.from(JSON.stringify(obj), 'utf-8'));
      finish();
      return res;
    };
    res.send = (chunk) => {
      if (chunk !== undefined) {
        outChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(typeof chunk === 'object' ? JSON.stringify(chunk) : String(chunk)));
      }
      finish();
      return res;
    };
    res.download = (filePath, dlName) => {
      if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        return res.json({ error: 'File not found' });
      }
      res.setHeader('content-disposition', `attachment; filename="${dlName || path.basename(filePath)}"`);
      outChunks.push(fs.readFileSync(filePath));
      finish();
      return res;
    };
    res.sendFile = (filePath) => {
      if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        return res.json({ error: 'File not found' });
      }
      outChunks.push(fs.readFileSync(filePath));
      finish();
      return res;
    };
    const origEnd = res.end.bind(res);
    res.end = (chunk) => {
      if (chunk) outChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      origEnd();
      finish();
      return res;
    };

    app.handle(req, res);
    if (multipartPayload) {
      process.nextTick(() => {
        req.push(multipartPayload);
        req.push(null);
      });
    }
  });
}

async function runSuite() {
  console.log('=== STARTING RESUME INTELLIGENCE & TAILORING STUDIO TEST SUITE ===');

  resetDatabaseCache();
  const dbFile = getDbFilePath();
  if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
  const storage = getStoragePaths();
  if (fs.existsSync(storage.root)) {
    fs.rmSync(storage.root, { recursive: true, force: true });
  }
  getStoragePaths();

  try {
    const sampleStructured = {
      heading: {
        name: 'Tanooj Kumar',
        email: 'tanooj.kumar@iiitn.ac.in',
        phone: '+91 98765 43210',
        location: 'Nagpur, India',
        github: 'github.com/tanooj-47',
        linkedin: 'linkedin.com/in/tanooj-kumar'
      },
      summary: 'Undergraduate BTech CSE student experienced in C++, Python, JavaScript, Databases, and REST APIs.',
      education: [{
        institution: 'IIIT Nagpur',
        degree: 'BTech Computer Science and Engineering',
        graduationDate: 'June 2027',
        cgpa: '7.86'
      }],
      skills: {
        languages: ['C++', 'Python', 'Java', 'JavaScript', 'HTML', 'CSS'],
        frameworks: ['React', 'Node.js', 'Express'],
        databases: ['PostgreSQL', 'MongoDB', 'Databases'],
        tools: ['Git', 'Docker', 'REST APIs'],
        all: ['C++', 'Python', 'Java', 'JavaScript', 'HTML', 'CSS', 'React', 'Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'Databases', 'Git', 'Docker', 'REST APIs']
      },
      experience: [{
        id: 'exp_1',
        role: 'Backend Developer Intern',
        company: 'FinStack Labs',
        duration: 'May 2026 - Jul 2026',
        bullets: [
          'Built high-throughput REST APIs using Node.js and PostgreSQL serving 15,000+ daily requests.',
          'Worked on Redis caching module that reduced p95 query latency by 32%.'
        ]
      }],
      projects: [
        {
          id: 'proj_1',
          name: 'Frontend Portfolio Tracker',
          techStack: ['React', 'HTML', 'CSS'],
          duration: '2025',
          bullets: ['Designed responsive dashboard components for college projects.']
        },
        {
          id: 'proj_2',
          name: 'Distributed Rate Limiter Service',
          techStack: ['C++', 'Python', 'REST APIs', 'Databases'],
          duration: '2026',
          bullets: ['Engineered token-bucket API gateway handling 12k requests/sec with automated integration testing.']
        }
      ],
      certifications: ['AWS Academy Cloud Foundations'],
      achievements: ['LeetCode Knight rating 1920 (tanooj_kumar)']
    };

    const tempInputPdf = path.join(storage.root, 'temp_source_resume.pdf');
    const tempInputDocx = path.join(storage.root, 'temp_source_resume.docx');
    await exportEditorContentToPdf(sampleStructured, tempInputPdf);
    await exportEditorContentToDocx(sampleStructured, tempInputDocx);

    let origPdfId = null;
    let origPdfSha = null;
    let copyA = null;
    let copyB = null;
    let oppA = null;
    let oppB = null;
    let createdArchiveId = null;
    let createdAppId = null;

    // 1. Real PDF upload & extraction
    await test('Upload real PDF original resume via multipart/form-data and parse cleanly', async () => {
      const pdfBytes = fs.readFileSync(tempInputPdf);
      const res = await dispatch('POST', '/api/resume/upload', null, {
        fields: [
          { name: 'targetRole', value: 'Backend Developer' },
          { name: 'setAsDefault', value: 'true' }
        ],
        file: {
          fieldName: 'resumeFile',
          filename: 'Tanooj_Resume.pdf',
          contentType: 'application/pdf',
          buffer: pdfBytes
        }
      });
      const data = res.body;
      assert(res.status === 200 && data.success, `Upload failed: ${JSON.stringify(data)}`);
      assert(data.parsingStatus === 'PARSED', `Expected PARSED, got ${data.parsingStatus}`);
      assert(data.resume.fileType === 'pdf', 'Expected pdf fileType');
      assert(data.resume.isDefault === true, 'Expected Master Default true');
      assert(data.resume.sha256 && data.resume.sha256.length === 64, 'Missing sha256 digest');
      assert(data.resume.parsedContent.heading.email.includes('tanooj.kumar@iiitn.ac.in'), 'Failed to parse email from PDF');
      assert(data.resume.parsedContent.heading.phone.includes('98765'), `Failed to parse phone from PDF, got ${data.resume.parsedContent.heading.phone}`);
      assert(data.resume.parsedContent.extractedSignals.institution === 'IIIT Nagpur', `Expected institution IIIT Nagpur, got ${data.resume.parsedContent.extractedSignals.institution}`);
      assert(data.resume.parsedContent.extractedSignals.degree.includes('BTech Computer Science'), `Failed to parse degree, got ${data.resume.parsedContent.extractedSignals.degree}`);
      assert(data.resume.parsedContent.extractedSignals.cgpa === '7.86', `Expected CGPA 7.86, got ${data.resume.parsedContent.extractedSignals.cgpa}`);
      assert(data.resume.skillsExtracted.includes('C++') && data.resume.skillsExtracted.includes('Python'), 'Failed to extract C++/Python from PDF');
      assert(data.analysis?.scoreBreakdown?.length === 8, 'Expected 8-dimension ATS breakdown');
      assert(data.analysis?.disclaimer?.includes("CareerOS's estimated ATS compatibility assessment"), 'Missing ATS estimate disclaimer');

      origPdfId = data.resume.id;
      origPdfSha = data.resume.sha256;
    });

    // 2. Real DOCX upload & extraction
    await test('Upload real DOCX original resume and parse structured sections without losing PDF original', async () => {
      const docxBytes = fs.readFileSync(tempInputDocx);
      const res = await dispatch('POST', '/api/resume/upload', null, {
        fields: [
          { name: 'targetRole', value: 'Full-Stack Developer' },
          { name: 'setAsDefault', value: 'false' }
        ],
        file: {
          fieldName: 'resumeFile',
          filename: 'Tanooj_Resume_Alt.docx',
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          buffer: docxBytes
        }
      });
      const data = res.body;
      assert(res.status === 200 && data.parsingStatus === 'PARSED', 'DOCX parse failed');
      assert(data.resume.fileType === 'docx', 'Expected docx fileType');
      assert(data.resume.skillsExtracted.includes('React'), 'DOCX skills missing React');

      const listRes = await dispatch('GET', '/api/resume');
      assert(listRes.body.originalResumes.length >= 2, 'Originals should remain immutable side-by-side');
    });

    // 3. Missing fields + No fabrication check
    await test('Sparse resume missing contact/CGPA/projects displays "Not found in resume" instead of fabricating', async () => {
      const res = await dispatch('POST', '/api/resume/upload', {
        filename: 'Minimal_Resume.txt',
        resumeText: 'Jane Doe\nSUMMARY\nInterested in software engineering with Python.',
        setAsDefault: false
      });
      const data = res.body;
      assert(res.status === 200, 'Text upload failed');
      const sig = data.resume.parsedContent.extractedSignals;
      assert(sig.email === 'Not found in resume', `Expected "Not found in resume" for email, got ${sig.email}`);
      assert(sig.phone === 'Not found in resume', `Expected "Not found in resume" for phone, got ${sig.phone}`);
      assert(sig.cgpa === 'Not found in resume', `Expected "Not found in resume" for cgpa, got ${sig.cgpa}`);
      assert(sig.degree === 'Not found in resume', `Expected "Not found in resume" for degree, got ${sig.degree}`);
      assert(!data.resume.skillsExtracted.includes('Kubernetes'), 'Must not invent unmentioned skills');
    });

    // 4. Malformed PDF & Invalid Extension handling
    await test('Malformed PDF and unsupported .exe are handled gracefully without crashing server', async () => {
      const badRes = await dispatch('POST', '/api/resume/upload', null, {
        fields: [],
        file: {
          fieldName: 'resumeFile',
          filename: 'broken_scan.pdf',
          contentType: 'application/pdf',
          buffer: Buffer.from('CORRUPT_BINARY_NOT_A_PDF')
        }
      });
      assert(badRes.status === 200 && badRes.body.parsingStatus === 'FAILED', `Expected graceful FAILED parsingStatus, got ${badRes.body.parsingStatus}`);

      const exeRes = await dispatch('POST', '/api/resume/upload', null, {
        fields: [],
        file: {
          fieldName: 'resumeFile',
          filename: 'malware.exe',
          contentType: 'application/octet-stream',
          buffer: Buffer.from('MZ...')
        }
      });
      assert(exeRes.status === 400, `Unsupported .exe should return 400, got ${exeRes.status}`);
    });

    // 5. Independent tailored working copies + Original immutability
    await test('Create two independent tailored copies from same original and edit one without affecting original or sibling', async () => {
      const oppsRes = await dispatch('GET', '/api/opportunities?limit=20');
      assert(oppsRes.body.opportunities.length >= 2, 'Need >= 2 opportunities for isolation test');
      oppA = oppsRes.body.opportunities[0];
      oppB = oppsRes.body.opportunities[1];

      const rA = await dispatch('POST', '/api/resume/tailor', {
        originalResumeId: origPdfId,
        opportunityId: oppA.id,
        exportFormat: 'pdf'
      });
      assert(rA.status === 201 && rA.body.tailoredResume.opportunityId === oppA.id, 'Copy A creation/association failed');
      copyA = rA.body.tailoredResume;

      const rB = await dispatch('POST', '/api/resume/tailor', {
        originalResumeId: origPdfId,
        opportunityId: oppB.id,
        exportFormat: 'docx'
      });
      assert(rB.status === 201 && rB.body.tailoredResume.opportunityId === oppB.id, 'Copy B creation/association failed');
      copyB = rB.body.tailoredResume;

      assert(copyA.id !== copyB.id && copyA.storagePath !== copyB.storagePath, 'Tailored copies must have distinct IDs and physical files');
      assert(typeof copyA.jobAnalysis.eligibilityStatus === 'string', 'Must retain independent eligibilityStatus');
      assert(Array.isArray(copyA.jobAnalysis.unverifiedSkillGaps), 'Must identify unverifiedSkillGaps separately');

      const updatedSummary = `Targeted Backend summary specifically written for ${oppA.company} role.`;
      const editedContentA = { ...copyA.editorContent, summary: updatedSummary };
      const patchRes = await dispatch('PATCH', `/api/resume/tailored/${copyA.id}`, {
        editorContent: editedContentA,
        lifecycleStatus: 'Ready to Apply'
      });
      assert(patchRes.body.success && patchRes.body.tailoredResume.currentVersion === 2, 'Expected version increment to v2 on Copy A edit');
      copyA = patchRes.body.tailoredResume;

      const origDownloadRes = await dispatch('GET', `/api/resume/originals/${origPdfId}/download`);
      const downloadedSha = crypto.createHash('sha256').update(origDownloadRes.rawBuffer).digest('hex');
      assert(downloadedSha === origPdfSha, 'CRITICAL: Original file bytes changed after tailoring/editing!');

      const checkB = await dispatch('GET', `/api/resume/tailored/${copyB.id}`);
      assert(checkB.body.tailoredResume.editorContent.summary !== updatedSummary, 'CRITICAL: Copy B mutated when Copy A was edited!');
    });

    // 6. PDF & DOCX export reflects latest saved edits cleanly
    await test('Exporting tailored resume in PDF and DOCX generates non-empty valid files reflecting latest edits', async () => {
      const pdfExportRes = await dispatch('GET', `/api/resume/tailored/${copyA.id}/download?format=pdf`);
      assert(pdfExportRes.status === 200, 'PDF download failed');
      assert(pdfExportRes.rawBuffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Exported tailored file is not a valid PDF');
      const verifyTmpPdf = path.join(storage.root, 'verify_export_a.pdf');
      fs.writeFileSync(verifyTmpPdf, pdfExportRes.rawBuffer);
      const extPdf = await extractDocumentText(verifyTmpPdf, 'pdf');
      assert(extPdf.text.includes(oppA.company), 'Exported PDF did not reflect updated edited summary text!');

      const docxExportRes = await dispatch('GET', `/api/resume/tailored/${copyA.id}/download?format=docx`);
      assert(docxExportRes.status === 200, 'DOCX download failed');
      assert(docxExportRes.rawBuffer[0] === 0x50 && docxExportRes.rawBuffer[1] === 0x4b, 'Exported tailored file is not a valid DOCX ZIP');
      const verifyTmpDocx = path.join(storage.root, 'verify_export_a.docx');
      fs.writeFileSync(verifyTmpDocx, docxExportRes.rawBuffer);
      const extDocx = await extractDocumentText(verifyTmpDocx, 'docx');
      assert(extDocx.text.includes(oppA.company), 'Exported DOCX did not reflect updated edited summary text!');
    });

    // 7. Job-association guard + Saved != Applied + Confirm Submission + Immutable Archive + Delete safety
    await test('Application lifecycle: Saved != Applied, cross-job guard works, Confirm Submission freezes immutable archive and moves out of active workspace', async () => {
      const badConfirm = await dispatch('POST', '/api/applications/confirm-submission', {
        tailoredResumeId: copyA.id,
        opportunityId: oppB.id
      });
      assert(badConfirm.status === 409, `Expected 409 Conflict when submitting Copy A for Job B, got ${badConfirm.status}`);

      const saveTrack = await dispatch('POST', '/api/applications', {
        opportunityId: oppA.id,
        company: oppA.company,
        title: oppA.title,
        stage: 'Saved',
        actualApplicationUrl: oppA.actualApplicationUrl
      });
      assert(saveTrack.body.stage === 'Saved' && !saveTrack.body.submittedResumeArchiveId, 'Saving opportunity must NOT mark Applied or create archive');

      const confirmRes = await dispatch('POST', '/api/applications/confirm-submission', {
        tailoredResumeId: copyA.id,
        opportunityId: oppA.id,
        applicationId: saveTrack.body.id,
        appliedDate: '2026-11-26',
        notes: 'Submitted via employer portal.'
      });
      assert(confirmRes.body.success && confirmRes.body.application.stage === 'Applied', 'Confirm submission failed to set stage Applied');
      assert(confirmRes.body.application.submittedResumeArchiveId === confirmRes.body.archive.id, 'Archive ID mismatch on application');
      createdArchiveId = confirmRes.body.archive.id;
      createdAppId = confirmRes.body.application.id;

      const activeTailoredList = await dispatch('GET', '/api/resume/tailored?active=true');
      assert(!activeTailoredList.body.tailoredResumes.some(t => t.id === copyA.id), 'Confirmed tailored copy must leave active workspace');

      const dupConfirm = await dispatch('POST', '/api/applications/confirm-submission', {
        tailoredResumeId: copyA.id,
        opportunityId: oppA.id,
        applicationId: createdAppId
      });
      assert(dupConfirm.body.deduplicated === true && dupConfirm.body.archive.id === createdArchiveId, 'Duplicate confirm created second archive');

      const archDown = await dispatch('GET', `/api/resume/archives/${createdArchiveId}/download`);
      assert(archDown.status === 200, 'Archive download failed');
      const archTmp = path.join(storage.root, 'verify_arch.pdf');
      fs.writeFileSync(archTmp, archDown.rawBuffer);
      const archTextPreMutation = await extractDocumentText(archTmp, 'pdf');
      assert(archTextPreMutation.text.includes(oppA.company), 'Archive missing submitted content');

      // Mutate Copy A later -> Archived snapshot MUST stay immutable!
      await dispatch('PATCH', `/api/resume/tailored/${copyA.id}`, {
        editorContent: { ...copyA.editorContent, summary: 'COMPLETELY DIFFERENT MUTATED LATER SUMMARY' }
      });
      const archAfterEdit = await dispatch('GET', `/api/resume/archives/${createdArchiveId}`);
      assert(!archAfterEdit.body.archive.immutableContentSnapshot.summary.includes('MUTATED LATER'), 'CRITICAL: Post-submission edit mutated archived snapshot!');

      for (const st of ['Interview', 'Rejected', 'Withdrawn']) {
        const stRes = await dispatch('PATCH', `/api/applications/${createdAppId}`, { stage: st });
        assert(stRes.body.stage === st && stRes.body.submittedResumeArchiveId === createdArchiveId, `Archive lost on status ${st}`);
      }

      const legacyApp = await dispatch('POST', '/api/applications', {
        title: 'Legacy App',
        company: 'LegacyCorp',
        stage: 'Applied'
      });
      assert(!legacyApp.body.submittedResumeArchiveId, 'Legacy app without resume must stay unrecorded');

      await dispatch('DELETE', `/api/applications/${createdAppId}`);
      const archStillThere = await dispatch('GET', `/api/resume/archives/${createdArchiveId}`);
      const origStillThere = await dispatch('GET', `/api/resume/originals/${origPdfId}/download`);
      assert(archStillThere.status === 200 && origStillThere.status === 200, 'Deleting application must preserve both original resume and archived snapshot');
    });

    // 8. Dashboard /api/stats real resumeMetrics verification
    await test('GET /api/stats returns live non-hardcoded resumeMetrics', async () => {
      const st = await dispatch('GET', '/api/stats');
      assert(st.body.resumeMetrics && st.body.resumeMetrics.originalCount >= 2, 'Dashboard missing live originalCount');
      assert(typeof st.body.resumeMetrics.averageAtsScore === 'number', 'Dashboard missing live averageAtsScore');
      assert(st.body.resumeMetrics.submittedArchiveCount >= 1, 'Dashboard missing submittedArchiveCount');
    });
  } finally {
    if (fs.existsSync(storage.root)) {
      fs.rmSync(storage.root, { recursive: true, force: true });
    }
  }

  console.log(`\n=== RESUME INTELLIGENCE TEST SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runSuite().catch(err => {
  console.error('Fatal suite error:', err);
  process.exit(1);
});
