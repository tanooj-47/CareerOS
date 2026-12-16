import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { loadDatabase, saveDatabase, getStoragePaths } from '../db.js';
import {
  ALLOWED_RESUME_EXTENSIONS,
  sanitizeFilenameBase,
  sanitizeDownloadFilename,
  safeResolveStoragePath,
  validateResumeFile,
  extractDocumentText,
  renderPlainTextFromEditorContent,
  exportEditorContentToPdf,
  exportEditorContentToDocx
} from '../services/documentService.js';
import {
  ROLE_KEYWORD_TAXONOMY,
  RESUME_TEMPLATES,
  parseResumeStructured,
  evaluateGeneralAts
} from '../services/resumeService.js';
import {
  analyzeResumeAgainstJob,
  applyTailoringSuggestionToContent,
  parseCustomJobDescription
} from '../services/resumeTailoringService.js';
import { isSafeUrl } from '../services/linkVerifier.js';
import {
  getStorageProvider,
  buildScopedStorageKey,
  verifyStorageOwnership
} from '../services/storageService.js';

function createDiskUploadMiddleware() {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const { originalsDir } = getStoragePaths();
      cb(null, originalsDir);
    },
    filename: (req, file, cb) => {
      const safeOrig = sanitizeDownloadFilename(file.originalname || 'resume.pdf');
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `${unique}-${safeOrig}`);
    }
  });

  return multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }
  });
}

function getMimeType(fileType) {
  if (fileType === 'pdf') return 'application/pdf';
  if (fileType === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return 'text/plain; charset=utf-8';
}

function buildEffectiveContent(originalResume) {
  const base = JSON.parse(JSON.stringify(originalResume.parsedContent || {}));
  const overrides = originalResume.manualOverrides || {};
  if (!base.heading) base.heading = {};
  if (overrides.name) base.heading.name = overrides.name;
  if (overrides.email) base.heading.email = overrides.email;
  if (overrides.phone) base.heading.phone = overrides.phone;
  if (overrides.location) base.heading.location = overrides.location;
  if (overrides.linkedin) base.heading.linkedin = overrides.linkedin;
  if (overrides.github) base.heading.github = overrides.github;
  if (overrides.portfolio) base.heading.portfolio = overrides.portfolio;
  if (overrides.summary !== undefined) base.summary = overrides.summary;
  if (Array.isArray(overrides.skills)) {
    base.skills = {
      ...(typeof base.skills === 'object' && !Array.isArray(base.skills) ? base.skills : {}),
      all: overrides.skills
    };
  }
  if (Array.isArray(overrides.education)) base.education = overrides.education;
  if (Array.isArray(overrides.experience)) base.experience = overrides.experience;
  if (Array.isArray(overrides.projects)) base.projects = overrides.projects;
  if (Array.isArray(overrides.certifications)) base.certifications = overrides.certifications;
  if (Array.isArray(overrides.achievements)) base.achievements = overrides.achievements;
  if (overrides.degree || overrides.institution || overrides.graduationDate || overrides.cgpa) {
    base.extractedSignals = {
      ...(base.extractedSignals || {}),
      ...(overrides.degree ? { degree: overrides.degree } : {}),
      ...(overrides.institution ? { institution: overrides.institution } : {}),
      ...(overrides.graduationDate ? { graduationDate: overrides.graduationDate } : {}),
      ...(overrides.cgpa ? { cgpa: overrides.cgpa } : {})
    };
  }
  return base;
}

export function registerResumeRoutes(app, logActivity) {
  const upload = createDiskUploadMiddleware();

  // Single upload handler wrapped cleanly to catch Multer errors (oversize / malformed form)
  const handleMultipartUpload = (fieldName) => (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: `File upload failed: ${err.message}` });
      }
      next();
    });
  };

  // -------------------------------------------------------------
  // 1. RESUME WORKSPACE OVERVIEW
  // -------------------------------------------------------------
  app.get('/api/resume', (req, res) => {
    const db = loadDatabase();
    const originals = db.originalResumes || [];
    const tailored = db.tailoredResumes || [];
    const analyses = db.resumeAnalyses || [];
    const archives = db.submittedResumeArchives || [];

    // Attach latest analysis per original cleanly
    const enrichedOriginals = originals.map(orig => {
      const latestAnl = analyses.find(a => a.resumeId === orig.id && a.analysisType === 'general');
      return {
        ...orig,
        latestAnalysis: latestAnl || null
      };
    });

    res.json({
      originalResumes: enrichedOriginals,
      resumes: enrichedOriginals, // backwards-compatible field
      resumeAnalyses: analyses,
      tailoredResumes: tailored,
      submittedResumeArchives: archives,
      roleTaxonomy: Object.keys(ROLE_KEYWORD_TAXONOMY)
    });
  });

  app.get('/api/resume/templates', (req, res) => {
    res.json(RESUME_TEMPLATES);
  });

  // -------------------------------------------------------------
  // 2. IMMUTABLE ORIGINAL RESUME LIBRARY
  // -------------------------------------------------------------
  app.post('/api/resume/upload', handleMultipartUpload('resumeFile'), async (req, res) => {
    try {
      const db = loadDatabase();
      const { originalsDir } = getStoragePaths();
      const targetRole = req.body.targetRole || db.profile?.preferredRoles?.[0] || "Software Development Engineer (SDE)";
      const displayName = (req.body.title || req.body.name || '').trim();

      let filename = '';
      let storedRelPath = '';
      let storedAbsPath = '';
      let fileType = 'txt';
      let fileSize = 0;
      let sha256 = '';
      let extractedText = '';
      let parsingStatus = 'PARSED';
      let parsingWarnings = [];
      let parsingError = null;
      let pageCount = 1;

      if (req.file) {
        filename = sanitizeDownloadFilename(req.file.originalname || 'Uploaded_Resume.pdf');
        const ext = path.extname(filename).toLowerCase();
        if (!ALLOWED_RESUME_EXTENSIONS.has(ext)) {
          try { fs.unlinkSync(req.file.path); } catch {}
          return res.status(400).json({ error: `Unsupported file format "${ext}". Supported formats: PDF, DOCX, TXT.` });
        }

        const validation = validateResumeFile(req.file.path, filename, req.file.mimetype);
        if (!validation.valid) {
          try { fs.unlinkSync(req.file.path); } catch {}
          return res.status(400).json({ error: validation.error });
        }

        fileType = validation.fileType;
        fileSize = validation.fileSize;
        sha256 = validation.sha256;
        storedAbsPath = req.file.path;
        storedRelPath = path.relative(originalsDir, storedAbsPath);
        if (validation.warning) parsingWarnings.push(validation.warning);

        const extraction = await extractDocumentText(storedAbsPath, fileType);
        extractedText = extraction.text || '';
        parsingStatus = extraction.parsingStatus || (extraction.ok ? 'PARSED' : 'FAILED');
        pageCount = extraction.pageCount || 1;
        if (Array.isArray(extraction.warnings)) parsingWarnings.push(...extraction.warnings);
        if (!extraction.ok) {
          parsingError = extraction.error || 'Could not extract readable text from uploaded document.';
          parsingStatus = 'FAILED';
        }
      } else if (req.body.resumeText && typeof req.body.resumeText === 'string') {
        extractedText = req.body.resumeText.trim();
        if (!extractedText) {
          return res.status(400).json({ error: 'Provided resume text is empty.' });
        }
        filename = sanitizeDownloadFilename(req.body.filename || 'Manual_Resume.txt');
        fileType = 'txt';
        const storedName = `${Date.now()}-${Math.round(Math.random() * 1e6)}-${filename}`;
        storedAbsPath = path.join(originalsDir, storedName);
        fs.writeFileSync(storedAbsPath, extractedText, 'utf-8');
        storedRelPath = storedName;
        const buf = Buffer.from(extractedText, 'utf-8');
        fileSize = buf.length;
        sha256 = crypto.createHash('sha256').update(buf).digest('hex');
        pageCount = Math.max(1, Math.ceil(extractedText.split('\n').length / 42));
      } else {
        return res.status(400).json({ error: 'No resume file or text provided.' });
      }

      const parsedContent = parseResumeStructured(extractedText, { pageCount });
      const atsAnalysis = parsingStatus === 'FAILED'
        ? {
            assessmentLabel: "CareerOS Estimated ATS Compatibility Assessment",
            disclaimer: "This score is CareerOS's estimated ATS compatibility assessment. Document could not be parsed reliably.",
            targetRole,
            atsScore: 0,
            scoreBreakdown: [],
            matchedKeywords: [],
            missingKeywords: [],
            qualityFindings: [{
              category: 'Malformed Document',
              severity: 'high',
              title: 'Document Parsing Failed',
              detail: parsingError || 'File is corrupted or image-only without extractable text.',
              whyItMatters: 'ATS software cannot index unreadable or corrupted PDF/DOCX binaries.'
            }],
            recommendations: [{
              id: 'rec_reupload_valid',
              category: 'Formatting',
              priority: 'high',
              title: 'Export a fresh single-column text-selectable PDF or DOCX and re-upload',
              reason: 'The uploaded file did not contain valid extractable text streams.',
              canAutoApplyToWorkingCopy: false
            }]
          }
        : evaluateGeneralAts(parsedContent, targetRole, extractedText);

      const resumeId = `orig_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const isDefault = (db.originalResumes || []).length === 0 || req.body.setAsDefault === true || req.body.setAsDefault === 'true';

      if (isDefault) {
        for (const r of (db.originalResumes || [])) {
          r.isDefault = false;
          r.isPrimary = false;
        }
      }

      const analysisId = `anl_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const analysisRecord = {
        id: analysisId,
        resumeId,
        analysisType: 'general',
        opportunityId: null,
        targetRole,
        overallScore: atsAnalysis.atsScore,
        scoreBreakdown: atsAnalysis.scoreBreakdown,
        matchedKeywords: atsAnalysis.matchedKeywords,
        missingKeywords: atsAnalysis.missingKeywords,
        qualityFindings: atsAnalysis.qualityFindings,
        recommendations: atsAnalysis.recommendations,
        disclaimer: atsAnalysis.disclaimer,
        createdAt: new Date().toISOString()
      };

      let storageKey = null;
      let storageProvider = 'local';
      if (storedAbsPath && fs.existsSync(storedAbsPath) && (process.env.ORBIT_STORAGE_PROVIDER || 'local').toLowerCase() === 's3') {
        storageKey = buildScopedStorageKey({
          userId: req.user?.id || 'usr_101',
          category: 'originals',
          filename
        });
        await getStorageProvider().putObject({
          storageKey,
          buffer: fs.readFileSync(storedAbsPath),
          contentType: getMimeType(fileType)
        });
        storageProvider = 's3';
        try { fs.unlinkSync(storedAbsPath); } catch {}
      }

      const originalRecord = {
        id: resumeId,
        userId: db.profile?.id || 'usr_101',
        name: displayName || filename,
        filename,
        storagePath: storedRelPath,
        storageKey,
        storageProvider,
        fileType,
        fileSize,
        sha256,
        pageCount,
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: `v1.0`,
        isDefault,
        isPrimary: isDefault,
        immutable: true,
        parsingStatus,
        parsingWarnings,
        parsingError,
        targetRole,
        atsScore: atsAnalysis.atsScore,
        parsedContent,
        manualOverrides: {},
        extractedProfile: parsedContent.extractedSignals,
        profileExtracted: parsedContent.extractedSignals, // backwards compatibility
        skillsExtracted: parsedContent.skills?.all || [],
        matchedSkills: atsAnalysis.matchedKeywords,
        missingSkills: atsAnalysis.missingKeywords,
        suggestions: atsAnalysis.recommendations.map(r => `${r.title} — ${r.reason}`),
        rawTextPreview: extractedText.slice(0, 12000)
      };

      db.originalResumes.unshift(originalRecord);
      db.resumes = db.originalResumes;
      db.resumeAnalyses.unshift(analysisRecord);

      logActivity(
        db,
        parsingStatus === 'FAILED' ? 'Upload Failed Parse' : 'Uploaded Original',
        'resume',
        `Stored immutable original "${filename}" (${fileType.toUpperCase()}) — ${parsingStatus === 'FAILED' ? 'Parsing failed cleanly' : `Estimated ATS ${atsAnalysis.atsScore}/100`}`
      );
      saveDatabase(db);

      res.status(200).json({
        success: true,
        parsingStatus,
        warning: parsingError || (parsingWarnings[0] || null),
        resume: { ...originalRecord, latestAnalysis: analysisRecord },
        analysis: analysisRecord
      });
    } catch (err) {
      console.error('Resume upload error:', err);
      res.status(500).json({ error: 'Failed to process resume upload: ' + err.message });
    }
  });

  // Replace / upload updated revision as a new immutable original version (never deletes existing archives or tailored copies)
  app.post('/api/resume/originals/:id/replace', handleMultipartUpload('resumeFile'), async (req, res) => {
    try {
      const db = loadDatabase();
      const { originalsDir } = getStoragePaths();
      const orig = (db.originalResumes || []).find(r => r.id === req.params.id);
      if (!orig) {
        if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
        return res.status(404).json({ error: 'Original resume not found' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Replacement PDF or DOCX file is required.' });
      }

      const filename = sanitizeDownloadFilename(req.file.originalname || orig.filename);
      const validation = validateResumeFile(req.file.path, filename, req.file.mimetype);
      if (!validation.valid) {
        try { fs.unlinkSync(req.file.path); } catch {}
        return res.status(400).json({ error: validation.error });
      }

      const extraction = await extractDocumentText(req.file.path, validation.fileType);
      const extractedText = extraction.text || '';
      const parsingStatus = extraction.parsingStatus || (extraction.ok ? 'PARSED' : 'FAILED');
      const parsedContent = parseResumeStructured(extractedText, { pageCount: extraction.pageCount || 1 });
      const targetRole = req.body.targetRole || orig.targetRole || 'Software Development Engineer (SDE)';
      const atsAnalysis = parsingStatus === 'FAILED'
        ? { atsScore: 0, scoreBreakdown: [], matchedKeywords: [], missingKeywords: [], qualityFindings: [], recommendations: [], disclaimer: "Parsing failed." }
        : evaluateGeneralAts(parsedContent, targetRole, extractedText);

      // Update metadata pointer to newly uploaded original revision while keeping all existing tailored copies/archives untouched
      const revNum = (parseFloat(String(orig.version || 'v1.0').replace(/^v/i, '')) || 1) + 1;
      orig.filename = filename;
      orig.name = req.body.name || filename;
      orig.storagePath = path.relative(originalsDir, req.file.path);
      orig.fileType = validation.fileType;
      orig.fileSize = validation.fileSize;
      orig.sha256 = validation.sha256;
      orig.pageCount = extraction.pageCount || 1;
      orig.version = `v${Math.floor(revNum)}.0`;
      orig.updatedAt = new Date().toISOString();
      orig.parsingStatus = parsingStatus;
      orig.parsingWarnings = [...(validation.warning ? [validation.warning] : []), ...(extraction.warnings || [])];
      orig.parsingError = extraction.ok ? null : extraction.error;
      orig.parsedContent = parsedContent;
      orig.extractedProfile = parsedContent.extractedSignals;
      orig.profileExtracted = parsedContent.extractedSignals;
      orig.skillsExtracted = parsedContent.skills?.all || [];
      orig.atsScore = atsAnalysis.atsScore;
      orig.matchedSkills = atsAnalysis.matchedKeywords;
      orig.missingSkills = atsAnalysis.missingKeywords;
      orig.suggestions = atsAnalysis.recommendations.map(r => `${r.title} — ${r.reason}`);
      orig.rawTextPreview = extractedText.slice(0, 12000);

      const analysisRecord = {
        id: `anl_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
        resumeId: orig.id,
        analysisType: 'general',
        opportunityId: null,
        targetRole,
        overallScore: atsAnalysis.atsScore,
        scoreBreakdown: atsAnalysis.scoreBreakdown,
        matchedKeywords: atsAnalysis.matchedKeywords,
        missingKeywords: atsAnalysis.missingKeywords,
        qualityFindings: atsAnalysis.qualityFindings,
        recommendations: atsAnalysis.recommendations,
        disclaimer: atsAnalysis.disclaimer,
        createdAt: new Date().toISOString()
      };
      db.resumeAnalyses.unshift(analysisRecord);
      db.resumes = db.originalResumes;
      saveDatabase(db);

      res.json({ success: true, resume: { ...orig, latestAnalysis: analysisRecord }, analysis: analysisRecord });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update original resume: ' + err.message });
    }
  });

  // Update Original metadata, Set Default, or Manual Correction Overrides (NEVER edits the immutable physical file)
  app.patch('/api/resume/originals/:id', (req, res) => {
    const db = loadDatabase();
    const orig = (db.originalResumes || []).find(r => r.id === req.params.id);
    if (!orig) return res.status(404).json({ error: 'Original resume not found' });

    const { name, isDefault, targetRole, manualOverrides } = req.body;
    if (name && typeof name === 'string') {
      orig.name = name.trim();
    }
    if (isDefault === true) {
      for (const r of db.originalResumes) {
        r.isDefault = r.id === orig.id;
        r.isPrimary = r.id === orig.id;
      }
    }
    if (targetRole) orig.targetRole = targetRole;
    if (manualOverrides && typeof manualOverrides === 'object') {
      orig.manualOverrides = { ...(orig.manualOverrides || {}), ...manualOverrides };
    }

    orig.updatedAt = new Date().toISOString();

    // Re-evaluate general ATS against effective content (extracted + manual corrections)
    const effectiveContent = buildEffectiveContent(orig);
    const analysis = evaluateGeneralAts(effectiveContent, orig.targetRole || 'Software Development Engineer (SDE)', orig.rawTextPreview || '');
    orig.atsScore = analysis.atsScore;
    orig.matchedSkills = analysis.matchedKeywords;
    orig.missingSkills = analysis.missingKeywords;
    orig.suggestions = analysis.recommendations.map(r => `${r.title} — ${r.reason}`);

    const analysisRecord = {
      id: `anl_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
      resumeId: orig.id,
      analysisType: 'general',
      opportunityId: null,
      targetRole: orig.targetRole,
      overallScore: analysis.atsScore,
      scoreBreakdown: analysis.scoreBreakdown,
      matchedKeywords: analysis.matchedKeywords,
      missingKeywords: analysis.missingKeywords,
      qualityFindings: analysis.qualityFindings,
      recommendations: analysis.recommendations,
      disclaimer: analysis.disclaimer,
      createdAt: new Date().toISOString()
    };
    db.resumeAnalyses.unshift(analysisRecord);
    db.resumes = db.originalResumes;
    saveDatabase(db);

    res.json({ success: true, resume: { ...orig, latestAnalysis: analysisRecord }, analysis: analysisRecord });
  });

  app.post('/api/resume/originals/:id/analyze', (req, res) => {
    const db = loadDatabase();
    const orig = (db.originalResumes || []).find(r => r.id === req.params.id);
    if (!orig) return res.status(404).json({ error: 'Original resume not found' });

    const targetRole = req.body.targetRole || orig.targetRole || 'Software Development Engineer (SDE)';
    orig.targetRole = targetRole;

    const effectiveContent = buildEffectiveContent(orig);
    const analysis = evaluateGeneralAts(effectiveContent, targetRole, orig.rawTextPreview || '');
    orig.atsScore = analysis.atsScore;
    orig.matchedSkills = analysis.matchedKeywords;
    orig.missingSkills = analysis.missingKeywords;
    orig.suggestions = analysis.recommendations.map(r => `${r.title} — ${r.reason}`);
    orig.updatedAt = new Date().toISOString();

    const analysisRecord = {
      id: `anl_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
      resumeId: orig.id,
      analysisType: 'general',
      opportunityId: null,
      targetRole,
      overallScore: analysis.atsScore,
      scoreBreakdown: analysis.scoreBreakdown,
      matchedKeywords: analysis.matchedKeywords,
      missingKeywords: analysis.missingKeywords,
      qualityFindings: analysis.qualityFindings,
      recommendations: analysis.recommendations,
      disclaimer: analysis.disclaimer,
      createdAt: new Date().toISOString()
    };
    db.resumeAnalyses.unshift(analysisRecord);
    saveDatabase(db);

    res.json({ success: true, resume: { ...orig, latestAnalysis: analysisRecord }, analysis: analysisRecord });
  });

  app.get('/api/resume/originals/:id/preview', (req, res) => {
    const db = loadDatabase();
    const orig = (db.originalResumes || []).find(r => r.id === req.params.id);
    if (!orig) return res.status(404).json({ error: 'Original resume not found' });

    const { originalsDir } = getStoragePaths();
    let absPath = null;
    try {
      absPath = safeResolveStoragePath(originalsDir, orig.storagePath);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }

    const fileExists = absPath && fs.existsSync(absPath);
    if (req.query.inline === '1' && fileExists) {
      res.setHeader('Content-Type', getMimeType(orig.fileType));
      res.setHeader('Content-Disposition', `inline; filename="${sanitizeDownloadFilename(orig.filename)}"`);
      return res.sendFile(absPath);
    }

    res.json({
      id: orig.id,
      filename: orig.filename,
      fileType: orig.fileType,
      fileExists,
      parsedContent: orig.parsedContent,
      manualOverrides: orig.manualOverrides || {},
      effectiveContent: buildEffectiveContent(orig),
      rawTextPreview: orig.rawTextPreview || renderPlainTextFromEditorContent(orig.parsedContent)
    });
  });

  app.get('/api/resume/originals/:id/download', async (req, res) => {
    const db = loadDatabase();
    const orig = (db.originalResumes || []).find(r => r.id === req.params.id);
    if (!orig) return res.status(404).json({ error: 'Original resume not found' });

    const { originalsDir } = getStoragePaths();
    try {
      const absPath = safeResolveStoragePath(originalsDir, orig.storagePath);
      if (absPath && fs.existsSync(absPath)) {
        return res.download(absPath, sanitizeDownloadFilename(orig.filename));
      }
      if (orig.storageKey && verifyStorageOwnership(orig.storageKey, req.user?.id || 'usr_101')) {
        const buf = await getStorageProvider().getObject(orig.storageKey);
        if (buf) {
          res.setHeader('Content-Type', getMimeType(orig.fileType));
          res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDownloadFilename(orig.filename)}"`);
          return res.send(buf);
        }
      }
      return res.status(404).json({ error: 'Original file binary not found on storage.' });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  // Only explicit user-requested deletion removes an OriginalResume; submitted archives & applications stay preserved
  app.delete('/api/resume/originals/:id', async (req, res) => {
    const db = loadDatabase();
    const idx = (db.originalResumes || []).findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Original resume not found' });

    const removed = db.originalResumes[idx];
    if (removed.storageKey && verifyStorageOwnership(removed.storageKey, req.user?.id || 'usr_101')) {
      try {
        await getStorageProvider().deleteObject(removed.storageKey);
      } catch (err) {
        return res.status(502).json({ error: `Failed to delete file from object storage: ${err.message}` });
      }
    }

    db.originalResumes.splice(idx, 1);
    if (removed.isDefault && db.originalResumes.length > 0) {
      db.originalResumes[0].isDefault = true;
      db.originalResumes[0].isPrimary = true;
    }
    db.resumes = db.originalResumes;

    // Remove only original disk file; NEVER touch tailored or archive snapshots
    if (removed.storagePath) {
      try {
        const { originalsDir } = getStoragePaths();
        const absPath = safeResolveStoragePath(originalsDir, removed.storagePath);
        if (absPath && fs.existsSync(absPath)) fs.unlinkSync(absPath);
      } catch {}
    }

    logActivity(db, 'Deleted Original', 'resume', `User explicitly deleted original resume: ${removed.filename}`);
    saveDatabase(db);
    res.json({ success: true, removedId: removed.id });
  });

  // -------------------------------------------------------------
  // 3. JOB-SPECIFIC RESUME TAILORING STUDIO
  // -------------------------------------------------------------
  app.get('/api/resume/tailored', (req, res) => {
    const db = loadDatabase();
    const all = db.tailoredResumes || [];
    const activeOnly = req.query.active === 'true';
    const opportunityId = req.query.opportunityId;

    let results = [...all];
    if (activeOnly) results = results.filter(t => t.activeInWorkspace !== false && t.lifecycleStatus !== 'Applied' && t.lifecycleStatus !== 'Archived');
    if (opportunityId) results = results.filter(t => t.opportunityId === opportunityId);

    res.json({ total: results.length, tailoredResumes: results });
  });

  app.get('/api/resume/tailored/:id', (req, res) => {
    const db = loadDatabase();
    const item = (db.tailoredResumes || []).find(t => t.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Tailored resume not found' });

    const versions = (db.tailoredResumeVersions || [])
      .filter(v => v.tailoredResumeId === item.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);

    const opportunity = (db.opportunities || []).find(o => o.id === item.opportunityId) || item.opportunitySnapshot || null;
    res.json({ tailoredResume: item, versions, opportunity });
  });

  // Extract Job Description from a safe public HTTP/HTTPS URL (honest failure if blocked/inaccessible)
  app.post('/api/resume/jd/extract-url', async (req, res) => {
    try {
      const { url } = req.body || {};
      const safeCheck = url ? isSafeUrl(url) : { safe: false, reason: 'URL is required.' };
      if (!safeCheck.safe) {
        return res.status(400).json({ accessible: false, error: safeCheck.reason || 'Please provide a valid public http(s) job posting URL.' });
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      let resp;
      try {
        resp = await fetch(url, {
          headers: { 'User-Agent': 'OrbitCareerAssistant/1.0 (+https://localhost)' },
          redirect: 'follow',
          signal: controller.signal
        });
      } finally {
        clearTimeout(timer);
      }
      if (!resp.ok) {
        return res.status(422).json({
          accessible: false,
          error: `Job posting URL returned HTTP ${resp.status} and could not be accessed automatically. Please paste the job description text instead.`
        });
      }
      const html = await resp.text();
      // Try JSON-LD JobPosting first, then readable text extraction
      let extractedTitle = '';
      let extractedCompany = '';
      let extractedText = '';

      const jsonLdMatch = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
      if (jsonLdMatch) {
        try {
          const ld = JSON.parse(jsonLdMatch[1]);
          const jobObj = Array.isArray(ld) ? ld.find(x => x['@type'] === 'JobPosting') : (ld['@type'] === 'JobPosting' ? ld : null);
          if (jobObj) {
            extractedTitle = jobObj.title || '';
            extractedCompany = jobObj.hiringOrganization?.name || '';
            extractedText = String(jobObj.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          }
        } catch {}
      }

      if (!extractedTitle) {
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch) extractedTitle = titleMatch[1].replace(/\s+/g, ' ').trim();
      }
      if (!extractedText) {
        extractedText = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{2,}/g, '\n')
          .trim()
          .slice(0, 8000);
      }

      if (extractedText.length < 120) {
        return res.status(422).json({
          accessible: false,
          error: 'This page appears to require client-side JavaScript or login to view the job description. Please paste the job description text instead.'
        });
      }

      const parsed = parseCustomJobDescription({
        title: extractedTitle,
        company: extractedCompany,
        description: extractedText,
        url
      });
      return res.json({ accessible: true, customJob: parsed });
    } catch (err) {
      return res.status(422).json({
        accessible: false,
        error: `Could not retrieve content from this URL (${err.message}). Please paste the job description text instead.`
      });
    }
  });

  // Extract Job Description from an uploaded document (.txt, .md, .pdf, .docx)
  app.post('/api/resume/jd/extract-file', handleMultipartUpload('jdFile'), async (req, res) => {
    const uploadedPath = req.file?.path;
    try {
      if (!req.file) return res.status(400).json({ error: 'No job description document uploaded.' });
      const ext = path.extname(req.file.originalname || '').toLowerCase().replace('.', '');
      if (!['pdf', 'docx', 'txt', 'md'].includes(ext)) {
        return res.status(400).json({ error: 'Unsupported JD file type. Please upload PDF, DOCX, TXT, or MD.' });
      }
      const extracted = await extractDocumentText(req.file.path, ext);
      if (!extracted.text || extracted.text.trim().length < 40) {
        return res.status(422).json({ error: 'Could not extract readable job description text from this file.' });
      }
      const parsed = parseCustomJobDescription({
        title: req.body?.title || '',
        company: req.body?.company || '',
        rawText: extracted.text
      });
      res.json({ accessible: true, customJob: parsed });
    } catch (err) {
      res.status(500).json({ error: 'Failed to parse job description file: ' + err.message });
    } finally {
      if (uploadedPath && fs.existsSync(uploadedPath)) {
        try { fs.unlinkSync(uploadedPath); } catch {}
      }
    }
  });

  app.post('/api/resume/tailor', async (req, res) => {
    try {
      const db = loadDatabase();
      const { originalsDir, tailoredDir } = getStoragePaths();

      const { originalResumeId, opportunityId, customJob, exportFormat } = req.body;
      let opportunity = null;
      if (opportunityId) {
        opportunity = (db.opportunities || []).find(o => o.id === opportunityId);
        if (!opportunity) {
          return res.status(404).json({ error: 'Selected job opportunity not found.' });
        }
      } else if (customJob && (customJob.description || customJob.rawText)) {
        opportunity = parseCustomJobDescription(customJob);
      } else {
        return res.status(400).json({ error: 'Provide either opportunityId or a customJob description to create a tailored resume.' });
      }

      const originals = db.originalResumes || [];
      const original = originalResumeId
        ? originals.find(r => r.id === originalResumeId)
        : (originals.find(r => r.isDefault) || originals[0]);

      if (!original) {
        return res.status(400).json({ error: 'Please upload at least one original resume to the Resume Library before tailoring.' });
      }

      // Build independent deep copy of structured content (never mutates original!)
      const editorContent = buildEffectiveContent(original);

      // Generate independent physical working file copy in tailoredDir
      const origBase = sanitizeFilenameBase(original.name || original.filename);
      const compBase = sanitizeFilenameBase(opportunity.company);
      const roleBase = sanitizeFilenameBase(opportunity.title);
      const chosenFormat = ['pdf', 'docx'].includes((exportFormat || '').toLowerCase())
        ? exportFormat.toLowerCase()
        : (original.fileType === 'docx' ? 'docx' : 'pdf');

      const tailoredId = `tail_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const tailoredFilename = `${origBase}_${compBase}_${roleBase}.${chosenFormat}`;
      const diskFilename = `${tailoredId}-${tailoredFilename}`;
      const tailoredAbsPath = path.join(tailoredDir, diskFilename);

      // Copy exact source file if matching original format, otherwise render ATS-friendly initial working copy
      let copiedFromOriginal = false;
      if (original.storagePath && original.fileType === chosenFormat) {
        try {
          const origAbs = safeResolveStoragePath(originalsDir, original.storagePath);
          if (origAbs && fs.existsSync(origAbs)) {
            fs.copyFileSync(origAbs, tailoredAbsPath);
            copiedFromOriginal = true;
          }
        } catch {}
      }
      if (!copiedFromOriginal) {
        if (chosenFormat === 'docx') await exportEditorContentToDocx(editorContent, tailoredAbsPath);
        else await exportEditorContentToPdf(editorContent, tailoredAbsPath);
      }

      const jobAnalysis = analyzeResumeAgainstJob(editorContent, opportunity, db.profile);
      const now = new Date().toISOString();

      const versionId = `ver_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const versionRecord = {
        id: versionId,
        tailoredResumeId: tailoredId,
        versionNumber: 1,
        contentSnapshot: JSON.parse(JSON.stringify(editorContent)),
        exportedFilePath: diskFilename,
        atsScore: jobAnalysis.tailoredScore,
        note: `Created independent copy from original "${original.filename}" for ${opportunity.company} — ${opportunity.title}`,
        createdAt: now
      };

      const tailoredRecord = {
        id: tailoredId,
        userId: db.profile?.id || 'usr_101',
        originalResumeId: original.id,
        originalFilename: original.filename,
        opportunityId: opportunity.id,
        applicationId: null,
        jobTitle: opportunity.title,
        company: opportunity.company,
        opportunitySnapshot: {
          id: opportunity.id,
          title: opportunity.title,
          company: opportunity.company,
          description: opportunity.description || '',
          requirements: opportunity.requirements || [],
          responsibilities: opportunity.responsibilities || [],
          skills: opportunity.skills || [],
          preferredSkills: opportunity.preferredSkills || [],
          location: opportunity.location || 'Location not specified',
          workMode: opportunity.workMode || 'Unspecified',
          experience: opportunity.experience || null,
          graduationBatchEligibility: opportunity.graduationBatchEligibility || [],
          actualApplicationUrl: opportunity.actualApplicationUrl || opportunity.originalListingUrl || null,
          originalListingUrl: opportunity.originalListingUrl || null,
          source: opportunity.source || null,
          isCustomJob: Boolean(opportunity.isCustomJob)
        },
        filename: tailoredFilename,
        storagePath: diskFilename,
        fileType: chosenFormat,
        editorContent,
        originalContentSnapshot: JSON.parse(JSON.stringify(editorContent)),
        originalScore: jobAnalysis.tailoredScore,
        tailoredScore: jobAnalysis.tailoredScore,
        scoreDelta: 0,
        jobAnalysis,
        lifecycleStatus: 'Analyzed',
        approvalStatus: 'Draft',
        activeInWorkspace: true,
        currentVersion: 1,
        createdAt: now,
        updatedAt: now
      };

      db.tailoredResumes.unshift(tailoredRecord);
      db.tailoredResumeVersions.unshift(versionRecord);
      db.resumeAnalyses.unshift({
        id: `anl_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
        resumeId: tailoredId,
        analysisType: 'job_specific',
        opportunityId: opportunity.id,
        targetRole: opportunity.title,
        overallScore: jobAnalysis.tailoredScore,
        scoreBreakdown: [],
        matchedKeywords: jobAnalysis.matchedSkills,
        missingKeywords: jobAnalysis.missingRequiredSkills,
        qualityFindings: [],
        recommendations: jobAnalysis.recommendations,
        createdAt: now
      });

      logActivity(db, 'Tailored Copy Created', 'resume', `Created job-specific resume "${tailoredFilename}" from ${original.filename}`);
      saveDatabase(db);

      res.status(201).json({
        success: true,
        tailoredResume: tailoredRecord,
        version: versionRecord
      });
    } catch (err) {
      console.error('Create tailored resume error:', err);
      res.status(500).json({ error: 'Failed to create tailored resume copy: ' + err.message });
    }
  });

  app.patch('/api/resume/tailored/:id', async (req, res) => {
    try {
      const db = loadDatabase();
      const { tailoredDir } = getStoragePaths();
      const tailored = (db.tailoredResumes || []).find(t => t.id === req.params.id);
      if (!tailored) return res.status(404).json({ error: 'Tailored resume not found' });

      const { editorContent, lifecycleStatus, fileType, versionNote } = req.body;
      const opportunity = (db.opportunities || []).find(o => o.id === tailored.opportunityId) || tailored.opportunitySnapshot || {};

      let contentEdited = false;
      if (editorContent && typeof editorContent === 'object') {
        tailored.editorContent = JSON.parse(JSON.stringify(editorContent));
        contentEdited = true;
      }
      if (lifecycleStatus) tailored.lifecycleStatus = lifecycleStatus;
      if (fileType && ['pdf', 'docx'].includes(fileType.toLowerCase())) {
        tailored.fileType = fileType.toLowerCase();
        const baseNoExt = tailored.filename.replace(/\.[^/.]+$/, '');
        tailored.filename = `${baseNoExt}.${tailored.fileType}`;
      }

      tailored.updatedAt = new Date().toISOString();

      if (contentEdited || req.body.reanalyze) {
        const analysis = analyzeResumeAgainstJob(tailored.editorContent, opportunity, db.profile);
        if (tailored.originalScore === undefined) tailored.originalScore = tailored.tailoredScore ?? analysis.tailoredScore;
        tailored.tailoredScore = analysis.tailoredScore;
        tailored.scoreDelta = analysis.tailoredScore - tailored.originalScore;
        tailored.jobAnalysis = analysis;

        // Re-export physical file strictly reflecting latest saved editorContent
        const nextExt = tailored.fileType === 'docx' ? 'docx' : 'pdf';
        const diskName = `${tailored.id}-v${tailored.currentVersion + 1}-${sanitizeDownloadFilename(tailored.filename.replace(/\.[^/.]+$/, '') + '.' + nextExt)}`;
        const destAbs = path.join(tailoredDir, diskName);

        if (nextExt === 'docx') await exportEditorContentToDocx(tailored.editorContent, destAbs);
        else await exportEditorContentToPdf(tailored.editorContent, destAbs);

        tailored.storagePath = diskName;
        tailored.currentVersion = (tailored.currentVersion || 1) + 1;
        if (!lifecycleStatus && tailored.lifecycleStatus === 'Analyzed') {
          tailored.lifecycleStatus = 'Editing';
        }

        const versionRec = {
          id: `ver_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
          tailoredResumeId: tailored.id,
          versionNumber: tailored.currentVersion,
          contentSnapshot: JSON.parse(JSON.stringify(tailored.editorContent)),
          exportedFilePath: diskName,
          atsScore: analysis.tailoredScore,
          note: versionNote || `Saved edits v${tailored.currentVersion}`,
          createdAt: tailored.updatedAt
        };
        db.tailoredResumeVersions.unshift(versionRec);
      }

      saveDatabase(db);
      res.json({ success: true, tailoredResume: tailored });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update tailored resume: ' + err.message });
    }
  });

  app.post('/api/resume/tailored/:id/apply-suggestion', async (req, res) => {
    try {
      const db = loadDatabase();
      const { tailoredDir } = getStoragePaths();
      const tailored = (db.tailoredResumes || []).find(t => t.id === req.params.id);
      if (!tailored) return res.status(404).json({ error: 'Tailored resume not found' });

      const { suggestionId, suggestion } = req.body;
      const targetSuggestion = suggestion
        || (tailored.jobAnalysis?.recommendations || []).find(r => r.id === suggestionId);

      if (!targetSuggestion || !targetSuggestion.canAutoApply) {
        return res.status(400).json({ error: 'Suggestion cannot be auto-applied or was not found.' });
      }

      const opportunity = (db.opportunities || []).find(o => o.id === tailored.opportunityId) || tailored.opportunitySnapshot || {};
      const updatedContent = applyTailoringSuggestionToContent(tailored.editorContent, targetSuggestion);
      const analysis = analyzeResumeAgainstJob(updatedContent, opportunity, db.profile);

      if (tailored.originalScore === undefined) tailored.originalScore = tailored.tailoredScore ?? analysis.tailoredScore;
      tailored.editorContent = updatedContent;
      tailored.tailoredScore = analysis.tailoredScore;
      tailored.scoreDelta = analysis.tailoredScore - tailored.originalScore;
      tailored.jobAnalysis = analysis;
      tailored.lifecycleStatus = 'Editing';
      tailored.currentVersion = (tailored.currentVersion || 1) + 1;
      tailored.updatedAt = new Date().toISOString();

      const nextExt = tailored.fileType === 'docx' ? 'docx' : 'pdf';
      const diskName = `${tailored.id}-v${tailored.currentVersion}-${sanitizeDownloadFilename(tailored.filename.replace(/\.[^/.]+$/, '') + '.' + nextExt)}`;
      const destAbs = path.join(tailoredDir, diskName);

      if (nextExt === 'docx') await exportEditorContentToDocx(updatedContent, destAbs);
      else await exportEditorContentToPdf(updatedContent, destAbs);
      tailored.storagePath = diskName;

      db.tailoredResumeVersions.unshift({
        id: `ver_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
        tailoredResumeId: tailored.id,
        versionNumber: tailored.currentVersion,
        contentSnapshot: JSON.parse(JSON.stringify(updatedContent)),
        exportedFilePath: diskName,
        atsScore: analysis.tailoredScore,
        note: `Applied approved recommendation: ${targetSuggestion.title}`,
        createdAt: tailored.updatedAt
      });

      saveDatabase(db);
      res.json({ success: true, tailoredResume: tailored });
    } catch (err) {
      res.status(500).json({ error: 'Failed to apply recommendation: ' + err.message });
    }
  });

  app.post('/api/resume/tailored/:id/analyze', (req, res) => {
    const db = loadDatabase();
    const tailored = (db.tailoredResumes || []).find(t => t.id === req.params.id);
    if (!tailored) return res.status(404).json({ error: 'Tailored resume not found' });

    const opportunity = (db.opportunities || []).find(o => o.id === tailored.opportunityId) || tailored.opportunitySnapshot || {};
    const analysis = analyzeResumeAgainstJob(tailored.editorContent, opportunity, db.profile);
    tailored.tailoredScore = analysis.tailoredScore;
    tailored.jobAnalysis = analysis;
    tailored.updatedAt = new Date().toISOString();
    saveDatabase(db);

    res.json({ success: true, tailoredResume: tailored, analysis });
  });

  app.get('/api/resume/tailored/:id/download', async (req, res) => {
    try {
      const db = loadDatabase();
      const { tailoredDir } = getStoragePaths();
      const tailored = (db.tailoredResumes || []).find(t => t.id === req.params.id);
      if (!tailored) return res.status(404).json({ error: 'Tailored resume not found' });

      const requestedFormat = (req.query.format || tailored.fileType || 'pdf').toLowerCase();
      if (!['pdf', 'docx'].includes(requestedFormat)) {
        return res.status(400).json({ error: 'Unsupported export format. Choose pdf or docx.' });
      }

      const baseName = tailored.filename.replace(/\.[^/.]+$/, '');
      const exportName = sanitizeDownloadFilename(`${baseName}.${requestedFormat}`);
      const exportDiskName = `${tailored.id}-export-v${tailored.currentVersion || 1}.${requestedFormat}`;
      const absOut = path.join(tailoredDir, exportDiskName);

      // Generate directly from latest saved editorContent so download never serves stale bytes
      if (requestedFormat === 'docx') {
        await exportEditorContentToDocx(tailored.editorContent, absOut);
      } else {
        await exportEditorContentToPdf(tailored.editorContent, absOut);
      }

      if (!fs.existsSync(absOut) || fs.statSync(absOut).size === 0) {
        return res.status(500).json({ error: 'Export failed: file could not be generated.' });
      }

      res.download(absOut, exportName);
    } catch (err) {
      res.status(500).json({ error: 'Failed to export tailored resume: ' + err.message });
    }
  });

  // -------------------------------------------------------------
  // 4. APPLICATION SUBMISSION CONFIRMATION & IMMUTABLE RESUME ARCHIVE
  // -------------------------------------------------------------
  app.post('/api/applications/confirm-submission', async (req, res) => {
    try {
      const db = loadDatabase();
      const { originalsDir, archivesDir } = getStoragePaths();
      const { tailoredResumeId, originalResumeId, opportunityId, applicationId, notes, appliedDate, exportFormat } = req.body;

      let tailored = tailoredResumeId ? (db.tailoredResumes || []).find(t => t.id === tailoredResumeId) : null;
      if (tailoredResumeId && !tailored) {
        return res.status(404).json({ error: 'Tailored resume not found.' });
      }

      // Guard: Prevent cross-associating a tailored resume built for one job to a different opportunity
      if (tailored && opportunityId && tailored.opportunityId && tailored.opportunityId !== opportunityId) {
        return res.status(409).json({
          error: `Tailored resume "${tailored.filename}" is bound to opportunity ${tailored.opportunityId} and cannot be submitted for ${opportunityId}.`
        });
      }

      const targetOppId = opportunityId || tailored?.opportunityId || null;
      const opportunity = targetOppId ? (db.opportunities || []).find(o => o.id === targetOppId) : null;

      let original = null;
      const resolvedOriginalId = originalResumeId || tailored?.originalResumeId || null;
      if (resolvedOriginalId) {
        original = (db.originalResumes || []).find(r => r.id === resolvedOriginalId) || null;
      }

      if (!tailored && !original) {
        return res.status(400).json({ error: 'Select a tailored resume or an original resume to confirm application submission.' });
      }

      // Find existing application record (if already tracked/bookmarked) or create one cleanly
      db.applications = db.applications || [];
      let appRecord = applicationId ? db.applications.find(a => a.id === applicationId) : null;
      if (!appRecord && targetOppId) {
        appRecord = db.applications.find(a => a.opportunityId === targetOppId) || null;
      }

      const nowIso = new Date().toISOString();
      const dateStr = (appliedDate && appliedDate.trim()) ? appliedDate.trim() : nowIso.split('T')[0];

      // Prevent duplicate archive creation for the same application & exact submitted tailored version
      if (appRecord && appRecord.submittedResumeArchiveId) {
        const existingArchive = (db.submittedResumeArchives || []).find(ar => ar.id === appRecord.submittedResumeArchiveId);
        if (existingArchive && (!tailored || (existingArchive.tailoredResumeId === tailored.id && existingArchive.submittedVersionNumber === tailored.currentVersion))) {
          return res.status(200).json({
            success: true,
            deduplicated: true,
            application: appRecord,
            archive: existingArchive,
            tailoredResume: tailored
          });
        }
      }

      // Build immutable archive file + deep-frozen content snapshot
      const archiveId = `arch_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const chosenFormat = ['pdf', 'docx'].includes((exportFormat || '').toLowerCase())
        ? exportFormat.toLowerCase()
        : (tailored?.fileType || original?.fileType || 'pdf');
      const finalExt = chosenFormat === 'docx' ? 'docx' : (chosenFormat === 'txt' ? 'txt' : 'pdf');

      const baseDisplay = sanitizeFilenameBase(tailored?.filename || original?.filename || 'Submitted_Resume');
      const submittedFilename = `${baseDisplay}_v${tailored?.currentVersion || 1}.${finalExt}`;
      const archiveDiskName = `${archiveId}-${submittedFilename}`;
      const archiveAbsPath = path.join(archivesDir, archiveDiskName);

      const frozenSnapshot = tailored
        ? JSON.parse(JSON.stringify(tailored.editorContent || {}))
        : JSON.parse(JSON.stringify(buildEffectiveContent(original)));

      if (tailored) {
        if (finalExt === 'docx') await exportEditorContentToDocx(frozenSnapshot, archiveAbsPath);
        else await exportEditorContentToPdf(frozenSnapshot, archiveAbsPath);
      } else if (original) {
        // Attach original source copy cleanly as an independent archive snapshot (NEVER move original)
        let copied = false;
        if (original.storagePath) {
          try {
            const srcAbs = safeResolveStoragePath(originalsDir, original.storagePath);
            if (srcAbs && fs.existsSync(srcAbs)) {
              fs.copyFileSync(srcAbs, archiveAbsPath);
              copied = true;
            }
          } catch {}
        }
        if (!copied) {
          await exportEditorContentToPdf(frozenSnapshot, archiveAbsPath);
        }
      }

      const atsScoreAtSubmission = tailored
        ? tailored.tailoredScore
        : (opportunity ? analyzeResumeAgainstJob(frozenSnapshot, opportunity, db.profile).tailoredScore : (original?.atsScore ?? null));

      const archiveRecord = {
        id: archiveId,
        userId: db.profile?.id || 'usr_101',
        applicationId: null, // populated once appRecord created/updated below
        opportunityId: targetOppId,
        tailoredResumeId: tailored?.id || null,
        submittedVersionNumber: tailored?.currentVersion || 1,
        originalResumeId: original?.id || tailored?.originalResumeId || null,
        originalFilename: original?.filename || tailored?.originalFilename || 'Original Resume Deleted / Unknown',
        submittedFilename,
        fileType: finalExt,
        immutableContentSnapshot: frozenSnapshot,
        immutableFilePath: archiveDiskName,
        atsScoreAtSubmission,
        eligibilityStatusAtSubmission: tailored?.jobAnalysis?.eligibilityStatus || 'UNKNOWN',
        submittedAt: nowIso
      };

      const jobTitle = tailored?.jobTitle || opportunity?.title || appRecord?.title || 'Application Role';
      const company = tailored?.company || opportunity?.company || appRecord?.company || 'Company';
      const employerUrl = tailored?.opportunitySnapshot?.actualApplicationUrl || opportunity?.actualApplicationUrl || opportunity?.originalListingUrl || appRecord?.actualApplicationUrl || null;
      const listingUrl = tailored?.opportunitySnapshot?.originalListingUrl || opportunity?.originalListingUrl || appRecord?.jobDescriptionUrl || employerUrl;

      if (!appRecord) {
        appRecord = {
          id: `app_${Date.now()}`,
          opportunityId: targetOppId,
          opportunityType: opportunity?.opportunityType || 'job',
          title: jobTitle,
          company,
          logo: opportunity?.companyLogo || null,
          location: tailored?.opportunitySnapshot?.location || opportunity?.location || 'Location not specified',
          compensation: opportunity?.compensation || 'Not disclosed',
          actualApplicationUrl: employerUrl,
          applicationUrl: employerUrl,
          jobDescriptionUrl: listingUrl,
          recruiterContact: '',
          stage: 'Applied',
          appliedDate: dateStr,
          deadline: opportunity?.deadline || null,
          interviewDate: null,
          nextAction: 'Track application progress and follow up if no response in 7 days',
          notes: notes || `Submitted confirmed application with ${submittedFilename}.`,
          reminders: [],
          timeline: [{
            date: dateStr,
            status: 'Applied',
            note: `Confirmed submission on employer site with resume ${submittedFilename} (v${archiveRecord.submittedVersionNumber})`
          }]
        };
        db.applications.unshift(appRecord);
      } else {
        const prevStage = appRecord.stage;
        appRecord.stage = 'Applied';
        appRecord.appliedDate = dateStr;
        if (targetOppId && !appRecord.opportunityId) appRecord.opportunityId = targetOppId;
        if (employerUrl) {
          appRecord.actualApplicationUrl = employerUrl;
          appRecord.applicationUrl = employerUrl;
        }
        if (listingUrl) appRecord.jobDescriptionUrl = listingUrl;
        if (notes) appRecord.notes = appRecord.notes ? `${appRecord.notes}\n${notes}` : notes;
        appRecord.timeline = appRecord.timeline || [];
        appRecord.timeline.unshift({
          date: dateStr,
          status: 'Applied',
          note: prevStage !== 'Applied'
            ? `Confirmed submission (${prevStage} -> Applied) with resume ${submittedFilename} (v${archiveRecord.submittedVersionNumber})`
            : `Confirmed submission with resume ${submittedFilename} (v${archiveRecord.submittedVersionNumber})`
        });
      }

      archiveRecord.applicationId = appRecord.id;
      appRecord.tailoredResumeId = tailored?.id || null;
      appRecord.submittedResumeArchiveId = archiveRecord.id;
      appRecord.originalResumeId = archiveRecord.originalResumeId;
      appRecord.originalResumeFilename = archiveRecord.originalFilename;
      appRecord.submittedResumeFilename = archiveRecord.submittedFilename;
      appRecord.submittedResumeVersion = `v${archiveRecord.submittedVersionNumber}.0`;
      appRecord.submittedAtsScore = archiveRecord.atsScoreAtSubmission;

      if (tailored) {
        tailored.lifecycleStatus = 'Applied';
        tailored.activeInWorkspace = false;
        tailored.applicationId = appRecord.id;
        tailored.updatedAt = nowIso;
      }

      db.submittedResumeArchives.unshift(archiveRecord);
      logActivity(db, 'Application Confirmed', 'application', `Confirmed submission for ${company} — ${jobTitle} with ${submittedFilename}`);
      saveDatabase(db);

      res.status(200).json({
        success: true,
        deduplicated: false,
        application: appRecord,
        archive: archiveRecord,
        tailoredResume: tailored
      });
    } catch (err) {
      console.error('Confirm submission error:', err);
      res.status(500).json({ error: 'Failed to confirm application submission: ' + err.message });
    }
  });

  // Attach an existing original or newly tailored snapshot to an existing legacy application lacking a resume
  app.post('/api/applications/:id/attach-resume', async (req, res) => {
    try {
      const db = loadDatabase();
      const { originalsDir, archivesDir } = getStoragePaths();
      const appRecord = (db.applications || []).find(a => a.id === req.params.id);
      if (!appRecord) return res.status(404).json({ error: 'Application record not found.' });

      const { originalResumeId, tailoredResumeId } = req.body;
      const tailored = tailoredResumeId ? (db.tailoredResumes || []).find(t => t.id === tailoredResumeId) : null;
      const original = originalResumeId
        ? (db.originalResumes || []).find(r => r.id === originalResumeId)
        : (tailored ? (db.originalResumes || []).find(r => r.id === tailored.originalResumeId) : null);

      if (!tailored && !original) {
        return res.status(400).json({ error: 'Provide either originalResumeId or tailoredResumeId.' });
      }

      const archiveId = `arch_${Date.now()}_${Math.round(Math.random() * 1e4)}`;
      const finalExt = tailored?.fileType || original?.fileType || 'pdf';
      const baseDisplay = sanitizeFilenameBase(tailored?.filename || original?.filename || 'Attached_Resume');
      const submittedFilename = `${baseDisplay}_v${tailored?.currentVersion || 1}.${finalExt}`;
      const archiveDiskName = `${archiveId}-${submittedFilename}`;
      const archiveAbsPath = path.join(archivesDir, archiveDiskName);

      const snapshot = tailored
        ? JSON.parse(JSON.stringify(tailored.editorContent || {}))
        : JSON.parse(JSON.stringify(buildEffectiveContent(original)));

      if (tailored) {
        if (finalExt === 'docx') await exportEditorContentToDocx(snapshot, archiveAbsPath);
        else await exportEditorContentToPdf(snapshot, archiveAbsPath);
      } else {
        let copied = false;
        if (original?.storagePath) {
          try {
            const srcAbs = safeResolveStoragePath(originalsDir, original.storagePath);
            if (srcAbs && fs.existsSync(srcAbs)) {
              fs.copyFileSync(srcAbs, archiveAbsPath);
              copied = true;
            }
          } catch {}
        }
        if (!copied) await exportEditorContentToPdf(snapshot, archiveAbsPath);
      }

      const opportunity = appRecord.opportunityId ? (db.opportunities || []).find(o => o.id === appRecord.opportunityId) : null;
      const score = tailored
        ? tailored.tailoredScore
        : (opportunity ? analyzeResumeAgainstJob(snapshot, opportunity, db.profile).tailoredScore : (original?.atsScore ?? null));

      const archiveRecord = {
        id: archiveId,
        userId: db.profile?.id || 'usr_101',
        applicationId: appRecord.id,
        opportunityId: appRecord.opportunityId || tailored?.opportunityId || null,
        tailoredResumeId: tailored?.id || null,
        submittedVersionNumber: tailored?.currentVersion || 1,
        originalResumeId: original?.id || tailored?.originalResumeId || null,
        originalFilename: original?.filename || tailored?.originalFilename || 'Not recorded',
        submittedFilename,
        fileType: finalExt,
        immutableContentSnapshot: snapshot,
        immutableFilePath: archiveDiskName,
        atsScoreAtSubmission: score,
        submittedAt: new Date().toISOString(),
        attachedRetroactively: true
      };

      appRecord.tailoredResumeId = tailored?.id || null;
      appRecord.submittedResumeArchiveId = archiveRecord.id;
      appRecord.originalResumeId = archiveRecord.originalResumeId;
      appRecord.originalResumeFilename = archiveRecord.originalFilename;
      appRecord.submittedResumeFilename = archiveRecord.submittedFilename;
      appRecord.submittedResumeVersion = `v${archiveRecord.submittedVersionNumber}.0`;
      appRecord.submittedAtsScore = score;

      if (tailored) {
        tailored.applicationId = appRecord.id;
        tailored.lifecycleStatus = appRecord.stage === 'Applied' ? 'Applied' : tailored.lifecycleStatus;
        if (appRecord.stage === 'Applied') tailored.activeInWorkspace = false;
      }

      db.submittedResumeArchives.unshift(archiveRecord);
      saveDatabase(db);

      res.json({ success: true, application: appRecord, archive: archiveRecord });
    } catch (err) {
      res.status(500).json({ error: 'Failed to attach resume archive: ' + err.message });
    }
  });

  app.get('/api/resume/archives/:archiveId', (req, res) => {
    const db = loadDatabase();
    const archive = (db.submittedResumeArchives || []).find(a => a.id === req.params.archiveId);
    if (!archive) return res.status(404).json({ error: 'Submitted resume archive not found.' });
    res.json({ archive });
  });

  app.get('/api/resume/archives/:archiveId/download', async (req, res) => {
    const db = loadDatabase();
    const archive = (db.submittedResumeArchives || []).find(a => a.id === req.params.archiveId);
    if (!archive) return res.status(404).json({ error: 'Submitted resume archive not found.' });

    const { archivesDir } = getStoragePaths();
    try {
      const absPath = safeResolveStoragePath(archivesDir, archive.immutableFilePath);
      if (absPath && fs.existsSync(absPath)) {
        return res.download(absPath, sanitizeDownloadFilename(archive.submittedFilename));
      }
      if (archive.storageKey && verifyStorageOwnership(archive.storageKey, req.user?.id || 'usr_101')) {
        const buf = await getStorageProvider().getObject(archive.storageKey);
        if (buf) {
          res.setHeader('Content-Type', getMimeType(archive.fileType || 'pdf'));
          res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDownloadFilename(archive.submittedFilename)}"`);
          return res.send(buf);
        }
      }
      return res.status(404).json({ error: 'Archived resume file missing from storage.' });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });
}
