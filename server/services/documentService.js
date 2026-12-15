import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle
} from 'docx';

export const ALLOWED_RESUME_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

export function sanitizeFilenameBase(name = 'Resume') {
  return String(name)
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'Resume';
}

export function sanitizeDownloadFilename(name = 'Resume.pdf') {
  const cleaned = String(name)
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();
  return cleaned || 'Resume.pdf';
}

export function safeResolveStoragePath(allowedRootDir, targetPath) {
  if (!targetPath) return null;
  const resolvedRoot = path.resolve(allowedRootDir);
  const resolvedTarget = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(resolvedRoot, targetPath);

  if (resolvedTarget === resolvedRoot) return null;
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new Error('Unsafe storage path rejected (path traversal blocked).');
  }
  return resolvedTarget;
}

export function validateResumeFile(filePath, originalname = '', mimetype = '') {
  if (!filePath || !fs.existsSync(filePath)) {
    return { valid: false, error: 'Uploaded file does not exist on disk.' };
  }
  const ext = path.extname(originalname || filePath).toLowerCase();
  if (!ALLOWED_RESUME_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Unsupported file type "${ext}". Only PDF and DOCX resumes are supported (plus plain TXT/MD).` };
  }

  const stat = fs.statSync(filePath);
  if (stat.size === 0) {
    return { valid: false, error: 'Uploaded resume file is empty (0 bytes).' };
  }
  if (stat.size > 10 * 1024 * 1024) {
    return { valid: false, error: 'Resume exceeds maximum 10 MB upload limit.' };
  }

  const buffer = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  if (ext === '.pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return {
        valid: true,
        malformedHeader: true,
        fileType: 'pdf',
        fileSize: stat.size,
        sha256,
        warning: 'File has .pdf extension but invalid PDF signature (%PDF- header missing).'
      };
    }
    return { valid: true, fileType: 'pdf', fileSize: stat.size, sha256 };
  }

  if (ext === '.docx') {
    // DOCX is a ZIP container starting with PK\x03\x04
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      return {
        valid: true,
        malformedHeader: true,
        fileType: 'docx',
        fileSize: stat.size,
        sha256,
        warning: 'File has .docx extension but invalid ZIP/OOXML signature.'
      };
    }
    return { valid: true, fileType: 'docx', fileSize: stat.size, sha256 };
  }

  return {
    valid: true,
    fileType: ext.replace('.', ''),
    fileSize: stat.size,
    sha256
  };
}

export async function extractDocumentText(filePath, fileType = 'pdf') {
  try {
    const buffer = fs.readFileSync(filePath);
    const warnings = [];

    if (fileType === 'pdf') {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        const text = (result?.text || '').replace(/\r\n/g, '\n').trim();
        const pageCount = result?.total || result?.pages?.length || 1;
        if (!text || text.length < 25) {
          warnings.push('Minimal selectable text extracted; document may be image-based or scanned PDF.');
          return {
            ok: text.length > 0,
            parsingStatus: text.length > 0 ? 'PARTIAL' : 'FAILED',
            text,
            pageCount,
            warnings,
            error: text.length === 0 ? 'No readable text could be extracted from PDF.' : null
          };
        }
        return {
          ok: true,
          parsingStatus: 'PARSED',
          text,
          pageCount,
          warnings
        };
      } finally {
        try { await parser.destroy(); } catch {}
      }
    }

    if (fileType === 'docx') {
      const result = await mammoth.extractRawText({ buffer });
      const text = (result?.value || '').replace(/\r\n/g, '\n').trim();
      for (const msg of (result?.messages || [])) {
        if (msg?.message) warnings.push(msg.message);
      }
      const lineCount = text.split('\n').filter(Boolean).length;
      const pageCount = Math.max(1, Math.ceil(lineCount / 42));
      if (!text || text.length < 20) {
        return {
          ok: text.length > 0,
          parsingStatus: text.length > 0 ? 'PARTIAL' : 'FAILED',
          text,
          pageCount,
          warnings: [...warnings, 'Minimal readable text found inside DOCX document.'],
          error: text.length === 0 ? 'DOCX contains no extractable text.' : null
        };
      }
      return {
        ok: true,
        parsingStatus: 'PARSED',
        text,
        pageCount,
        warnings
      };
    }

    // TXT / MD plain text
    const raw = buffer.toString('utf-8').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\uFFFF]/g, ' ').trim();
    const lineCount = raw.split('\n').filter(Boolean).length;
    return {
      ok: raw.length > 0,
      parsingStatus: raw.length > 0 ? 'PARSED' : 'FAILED',
      text: raw,
      pageCount: Math.max(1, Math.ceil(lineCount / 42)),
      warnings: raw.length > 0 ? [] : ['Document contains no readable text.'],
      error: raw.length === 0 ? 'Empty document content.' : null
    };
  } catch (err) {
    return {
      ok: false,
      parsingStatus: 'FAILED',
      text: '',
      pageCount: 0,
      warnings: [],
      error: err?.message || 'Malformed document could not be parsed.'
    };
  }
}

export function renderPlainTextFromEditorContent(editorContent = {}) {
  const parts = [];
  const heading = editorContent.heading || {};
  if (heading.name && heading.name !== 'Not found in resume') parts.push(heading.name);

  const contactBits = [
    heading.location,
    heading.email,
    heading.phone,
    heading.linkedin,
    heading.github,
    heading.portfolio
  ].filter(v => v && v !== 'Not found in resume');
  if (contactBits.length > 0) parts.push(contactBits.join(' | '));

  const order = Array.isArray(editorContent.sectionOrder) && editorContent.sectionOrder.length > 0
    ? editorContent.sectionOrder
    : ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];

  for (const key of order) {
    if (key === 'summary' && editorContent.summary && editorContent.summary !== 'Not found in resume') {
      parts.push(`\nSUMMARY\n${editorContent.summary}`);
    } else if (key === 'education' && Array.isArray(editorContent.education) && editorContent.education.length > 0) {
      parts.push('\nEDUCATION');
      for (const ed of editorContent.education) {
        const degText = [ed.degree, ed.branch && !(ed.degree || '').includes(ed.branch) ? ed.branch : ''].filter(v => v && v !== 'Not found in resume').join(' — ');
        parts.push([ed.institution, degText, ed.graduationDate, ed.cgpa ? `CGPA: ${ed.cgpa}` : '', ed.additionalDetails].filter(Boolean).join(' | '));
      }
    } else if (key === 'skills' && editorContent.skills) {
      const sk = editorContent.skills;
      const flat = Array.isArray(sk) ? sk : (sk.all || [
        ...(sk.languages || []),
        ...(sk.frameworks || []),
        ...(sk.databases || []),
        ...(sk.tools || [])
      ]);
      if (flat.length > 0) {
        parts.push(`\nTECHNICAL SKILLS\n${Array.from(new Set(flat)).join(', ')}`);
      }
    } else if (key === 'experience' && Array.isArray(editorContent.experience) && editorContent.experience.length > 0) {
      parts.push('\nEXPERIENCE');
      for (const exp of editorContent.experience) {
        parts.push(`${exp.role || ''} | ${exp.company || ''} ${exp.duration ? `(${exp.duration})` : ''}`.trim());
        for (const b of (exp.bullets || [])) parts.push(`- ${b}`);
      }
    } else if (key === 'projects' && Array.isArray(editorContent.projects) && editorContent.projects.length > 0) {
      const visibleProjects = editorContent.projects.filter(p => !p.hidden);
      if (visibleProjects.length > 0) {
        parts.push('\nPROJECTS');
        for (const proj of visibleProjects) {
          const stack = Array.isArray(proj.techStack) ? proj.techStack.join(', ') : (proj.techStack || '');
          parts.push(`${proj.name || ''}${stack ? ` (${stack})` : ''}${proj.duration ? ` [${proj.duration}]` : ''}${proj.url ? ` | ${proj.url}` : ''}`);
          if (proj.description) parts.push(proj.description);
          for (const b of (proj.bullets || [])) parts.push(`- ${b}`);
        }
      }
    } else if (key === 'certifications' && Array.isArray(editorContent.certifications) && editorContent.certifications.length > 0) {
      parts.push('\nCERTIFICATIONS');
      for (const cert of editorContent.certifications) parts.push(`- ${cert}`);
    } else if (key === 'achievements' && Array.isArray(editorContent.achievements) && editorContent.achievements.length > 0) {
      parts.push('\nACHIEVEMENTS & EXTRACURRICULARS');
      for (const ach of editorContent.achievements) parts.push(`- ${ach}`);
    } else if (Array.isArray(editorContent.customSections)) {
      const custom = editorContent.customSections.find(s => s.id === key);
      if (custom && (custom.title || (custom.items && custom.items.length))) {
        parts.push(`\n${(custom.title || 'ADDITIONAL SECTION').toUpperCase()}`);
        for (const item of (custom.items || [])) parts.push(`- ${item}`);
      }
    }
  }

  return parts.join('\n').trim();
}

function getSectionOrder(editorContent) {
  const defaults = ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];
  return Array.isArray(editorContent.sectionOrder) && editorContent.sectionOrder.length > 0
    ? editorContent.sectionOrder
    : defaults;
}

export async function exportEditorContentToPdf(editorContent = {}, destAbsPath) {
  await fs.promises.mkdir(path.dirname(destAbsPath), { recursive: true });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 40, bottom: 40, left: 46, right: 46 }
    });
    const outStream = fs.createWriteStream(destAbsPath);
    outStream.on('finish', () => {
      try {
        const stat = fs.statSync(destAbsPath);
        if (stat.size === 0) return reject(new Error('Generated PDF is empty.'));
        resolve({ path: destAbsPath, size: stat.size });
      } catch (err) {
        reject(err);
      }
    });
    outStream.on('error', reject);
    doc.on('error', reject);
    doc.pipe(outStream);

    const heading = editorContent.heading || {};
    const sectionTitles = editorContent.sectionTitles || {};
    const tplId = editorContent.templateId || 'professional_ats';
    const isModern = tplId === 'modern_professional';
    const isTech = tplId === 'technical_fresher';
    const fontRegular = isModern ? 'Times-Roman' : 'Helvetica';
    const fontBold = isModern ? 'Times-Bold' : 'Helvetica-Bold';
    const fontItalic = isModern ? 'Times-Italic' : 'Helvetica-Oblique';
    const accentHex = isModern ? '#0f766e' : isTech ? '#1d4ed8' : '#111111';
    const baseSize = isTech ? 9.0 : 9.4;

    const ensureSpace = (minPt = 48) => {
      const bottomLimit = doc.page.height - doc.page.margins.bottom;
      if (doc.y + minPt > bottomLimit) {
        doc.addPage();
      }
    };

    // Name Header (Single-column ATS safe typography)
    doc.font(fontBold).fontSize(16.5).fillColor(accentHex)
      .text(heading.name && heading.name !== 'Not found in resume' ? heading.name : 'Candidate Resume', { align: 'center' });

    const contactLine = [
      heading.location,
      heading.email,
      heading.phone,
      heading.linkedin,
      heading.github,
      heading.portfolio
    ].filter(v => v && v !== 'Not found in resume').join('  |  ');

    if (contactLine) {
      doc.moveDown(0.18);
      doc.font(fontRegular).fontSize(8.8).fillColor('#333333').text(contactLine, { align: 'center' });
    }

    const drawSectionHeader = (title) => {
      ensureSpace(64); // Prevent orphaned section headings at page bottom
      doc.moveDown(0.5);
      doc.font(fontBold).fontSize(10.2).fillColor(accentHex).text(title.toUpperCase());
      const y = doc.y + 1;
      doc.moveTo(doc.page.margins.left, y).lineTo(doc.page.width - doc.page.margins.right, y).lineWidth(0.75).strokeColor(accentHex === '#111111' ? '#444444' : accentHex).stroke();
      doc.moveDown(0.32);
    };

    for (const secKey of getSectionOrder(editorContent)) {
      if (secKey === 'summary' && editorContent.summary && editorContent.summary !== 'Not found in resume') {
        drawSectionHeader(sectionTitles.summary || 'Professional Summary');
        doc.font(fontRegular).fontSize(baseSize).fillColor('#1a1a1a').text(editorContent.summary, { lineGap: 1.8 });
      } else if (secKey === 'education' && Array.isArray(editorContent.education) && editorContent.education.length > 0) {
        drawSectionHeader(sectionTitles.education || 'Education');
        for (const ed of editorContent.education) {
          ensureSpace(36);
          const degText = [ed.degree, ed.branch && !(ed.degree || '').includes(ed.branch) ? ed.branch : ''].filter(v => v && v !== 'Not found in resume').join(' — ');
          doc.font(fontBold).fontSize(baseSize).fillColor('#111111')
            .text(`${ed.institution || 'Institution'}${degText ? ` — ${degText}` : ''}`, { continued: !!ed.graduationDate });
          if (ed.graduationDate) {
            doc.font(fontRegular).fontSize(8.8).fillColor('#444444').text(`  (${ed.graduationDate})`, { align: 'left' });
          }
          if (ed.cgpa) {
            doc.font(fontRegular).fontSize(8.8).fillColor('#222222').text(`CGPA / Academic Performance: ${ed.cgpa}`);
          }
          if (ed.additionalDetails) {
            doc.font(fontRegular).fontSize(8.8).fillColor('#333333').text(ed.additionalDetails);
          }
          doc.moveDown(0.2);
        }
      } else if (secKey === 'skills') {
        const sk = editorContent.skills || {};
        const groups = [
          ['Languages', sk.languages],
          ['Frameworks & Libraries', sk.frameworks],
          ['Databases', sk.databases],
          ['Tools & Cloud', sk.tools]
        ].filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
        const flatAll = Array.isArray(sk) ? sk : (sk.all || []);

        if (groups.length > 0 || flatAll.length > 0) {
          drawSectionHeader(sectionTitles.skills || 'Technical Skills');
          if (groups.length > 0) {
            for (const [label, arr] of groups) {
              doc.font(fontBold).fontSize(baseSize).fillColor('#111111').text(`${label}: `, { continued: true });
              doc.font(fontRegular).fontSize(baseSize).fillColor('#1a1a1a').text(arr.join(', '));
            }
          } else {
            doc.font(fontRegular).fontSize(baseSize).fillColor('#1a1a1a').text(flatAll.join(', '));
          }
        }
      } else if (secKey === 'experience' && Array.isArray(editorContent.experience) && editorContent.experience.length > 0) {
        drawSectionHeader(sectionTitles.experience || 'Experience & Internships');
        for (const exp of editorContent.experience) {
          ensureSpace(44);
          const headerText = [exp.role, exp.company].filter(Boolean).join(' — ');
          doc.font(fontBold).fontSize(baseSize + 0.3).fillColor('#111111')
            .text(headerText || 'Experience', { continued: !!exp.duration });
          if (exp.duration) {
            doc.font(fontItalic).fontSize(8.8).fillColor('#444444').text(`  |  ${exp.duration}`);
          }
          for (const b of (exp.bullets || [])) {
            if (!b || !String(b).trim()) continue;
            ensureSpace(16);
            doc.font(fontRegular).fontSize(baseSize).fillColor('#1a1a1a').text(`•  ${String(b).trim()}`, { indent: 10, lineGap: 1.5 });
          }
          doc.moveDown(0.22);
        }
      } else if (secKey === 'projects' && Array.isArray(editorContent.projects) && editorContent.projects.length > 0) {
        const visibleProjects = editorContent.projects.filter(p => !p.hidden);
        if (visibleProjects.length > 0) {
          drawSectionHeader(sectionTitles.projects || 'Projects');
          for (const proj of visibleProjects) {
            ensureSpace(44);
            const stackText = Array.isArray(proj.techStack) ? proj.techStack.join(', ') : (proj.techStack || '');
            const headerText = `${proj.name || 'Project'}${stackText ? `  |  ${stackText}` : ''}`;
            doc.font(fontBold).fontSize(baseSize + 0.3).fillColor('#111111')
              .text(headerText, { continued: Boolean(proj.duration || proj.url) });
            if (proj.duration) {
              doc.font(fontItalic).fontSize(8.8).fillColor('#444444').text(`  (${proj.duration})`, { continued: !!proj.url });
            }
            if (proj.url) {
              doc.font(fontRegular).fontSize(8.5).fillColor('#333333').text(`  [${proj.url}]`);
            }
            if (proj.description) {
              doc.font(fontRegular).fontSize(baseSize).fillColor('#222222').text(proj.description, { indent: 10, lineGap: 1.2 });
            }
            for (const b of (proj.bullets || [])) {
              if (!b || !String(b).trim()) continue;
              ensureSpace(16);
              doc.font(fontRegular).fontSize(baseSize).fillColor('#1a1a1a').text(`•  ${String(b).trim()}`, { indent: 10, lineGap: 1.5 });
            }
            doc.moveDown(0.22);
          }
        }
      } else if (secKey === 'certifications' && Array.isArray(editorContent.certifications) && editorContent.certifications.length > 0) {
        drawSectionHeader(sectionTitles.certifications || 'Certifications');
        for (const cert of editorContent.certifications) {
          doc.font('Helvetica').fontSize(9.2).fillColor('#1a1a1a').text(`•  ${cert}`, { indent: 10, lineGap: 1.5 });
        }
      } else if (secKey === 'achievements' && Array.isArray(editorContent.achievements) && editorContent.achievements.length > 0) {
        drawSectionHeader(sectionTitles.achievements || 'Achievements & Extracurricular Activities');
        for (const ach of editorContent.achievements) {
          doc.font('Helvetica').fontSize(9.2).fillColor('#1a1a1a').text(`•  ${ach}`, { indent: 10, lineGap: 1.5 });
        }
      } else if (Array.isArray(editorContent.customSections)) {
        const custom = editorContent.customSections.find(s => s.id === secKey);
        if (custom && (custom.title || (custom.items && custom.items.length > 0))) {
          drawSectionHeader(custom.title || 'Additional Information');
          for (const item of (custom.items || [])) {
            doc.font('Helvetica').fontSize(9.2).fillColor('#1a1a1a').text(`•  ${item}`, { indent: 10, lineGap: 1.5 });
          }
        }
      }
    }

    doc.end();
  });
}

export async function exportEditorContentToDocx(editorContent = {}, destAbsPath) {
  await fs.promises.mkdir(path.dirname(destAbsPath), { recursive: true });

  const children = [];
  const heading = editorContent.heading || {};
  const sectionTitles = editorContent.sectionTitles || {};

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: heading.name && heading.name !== 'Not found in resume' ? heading.name : 'Candidate Resume',
          bold: true,
          size: 30,
          font: 'Calibri'
        })
      ]
    })
  );

  const contactLine = [
    heading.location,
    heading.email,
    heading.phone,
    heading.linkedin,
    heading.github,
    heading.portfolio
  ].filter(v => v && v !== 'Not found in resume').join('  |  ');

  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 140 },
        children: [new TextRun({ text: contactLine, size: 19, font: 'Calibri', color: '333333' })]
      })
    );
  }

  const pushSectionTitle = (title) => {
    children.push(
      new Paragraph({
        spacing: { before: 160, after: 80 },
        border: {
          bottom: { color: '444444', space: 2, style: BorderStyle.SINGLE, size: 6 }
        },
        children: [
          new TextRun({ text: title.toUpperCase(), bold: true, size: 22, font: 'Calibri', color: '111111' })
        ]
      })
    );
  };

  for (const secKey of getSectionOrder(editorContent)) {
    if (secKey === 'summary' && editorContent.summary && editorContent.summary !== 'Not found in resume') {
      pushSectionTitle(sectionTitles.summary || 'Professional Summary');
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: editorContent.summary, size: 20, font: 'Calibri' })]
        })
      );
    } else if (secKey === 'education' && Array.isArray(editorContent.education) && editorContent.education.length > 0) {
      pushSectionTitle(sectionTitles.education || 'Education');
      for (const ed of editorContent.education) {
        const degText = [ed.degree, ed.branch && !(ed.degree || '').includes(ed.branch) ? ed.branch : ''].filter(v => v && v !== 'Not found in resume').join(' — ');
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: `${ed.institution || 'Institution'}${degText ? ` — ${degText}` : ''}`, bold: true, size: 20, font: 'Calibri' }),
              ...(ed.graduationDate ? [new TextRun({ text: `  (${ed.graduationDate})`, size: 19, font: 'Calibri', color: '444444' })] : [])
            ]
          })
        );
        if (ed.cgpa) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: `CGPA / Academic Performance: ${ed.cgpa}`, size: 19, font: 'Calibri' })]
            })
          );
        }
        if (ed.additionalDetails) {
          children.push(
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: ed.additionalDetails, size: 19, font: 'Calibri', color: '333333' })]
            })
          );
        }
      }
    } else if (secKey === 'skills') {
      const sk = editorContent.skills || {};
      const groups = [
        ['Languages', sk.languages],
        ['Frameworks & Libraries', sk.frameworks],
        ['Databases', sk.databases],
        ['Tools & Cloud', sk.tools]
      ].filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
      const flatAll = Array.isArray(sk) ? sk : (sk.all || []);
      if (groups.length > 0 || flatAll.length > 0) {
        pushSectionTitle(sectionTitles.skills || 'Technical Skills');
        if (groups.length > 0) {
          for (const [label, arr] of groups) {
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  new TextRun({ text: `${label}: `, bold: true, size: 20, font: 'Calibri' }),
                  new TextRun({ text: arr.join(', '), size: 20, font: 'Calibri' })
                ]
              })
            );
          }
        } else {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: flatAll.join(', '), size: 20, font: 'Calibri' })]
            })
          );
        }
      }
    } else if (secKey === 'experience' && Array.isArray(editorContent.experience) && editorContent.experience.length > 0) {
      pushSectionTitle(sectionTitles.experience || 'Experience & Internships');
      for (const exp of editorContent.experience) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: [exp.role, exp.company].filter(Boolean).join(' — ') || 'Experience', bold: true, size: 20, font: 'Calibri' }),
              ...(exp.duration ? [new TextRun({ text: `  |  ${exp.duration}`, italics: true, size: 19, font: 'Calibri', color: '444444' })] : [])
            ]
          })
        );
        for (const b of (exp.bullets || [])) {
          if (!b || !String(b).trim()) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [new TextRun({ text: String(b).trim(), size: 20, font: 'Calibri' })]
            })
          );
        }
      }
    } else if (secKey === 'projects' && Array.isArray(editorContent.projects) && editorContent.projects.length > 0) {
      const visibleProjects = editorContent.projects.filter(p => !p.hidden);
      if (visibleProjects.length > 0) {
        pushSectionTitle(sectionTitles.projects || 'Projects');
        for (const proj of visibleProjects) {
          const stackText = Array.isArray(proj.techStack) ? proj.techStack.join(', ') : (proj.techStack || '');
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({ text: `${proj.name || 'Project'}${stackText ? `  |  ${stackText}` : ''}`, bold: true, size: 20, font: 'Calibri' }),
                ...(proj.duration ? [new TextRun({ text: `  (${proj.duration})`, italics: true, size: 19, font: 'Calibri', color: '444444' })] : []),
                ...(proj.url ? [new TextRun({ text: `  [${proj.url}]`, size: 18, font: 'Calibri', color: '333333' })] : [])
              ]
            })
          );
          if (proj.description) {
            children.push(
              new Paragraph({
                spacing: { after: 30 },
                children: [new TextRun({ text: proj.description, size: 19, font: 'Calibri', color: '222222' })]
              })
            );
          }
          for (const b of (proj.bullets || [])) {
            if (!b || !String(b).trim()) continue;
            children.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 40 },
                children: [new TextRun({ text: String(b).trim(), size: 20, font: 'Calibri' })]
              })
            );
          }
        }
      }
    } else if (secKey === 'certifications' && Array.isArray(editorContent.certifications) && editorContent.certifications.length > 0) {
      pushSectionTitle(sectionTitles.certifications || 'Certifications');
      for (const cert of editorContent.certifications) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: cert, size: 20, font: 'Calibri' })]
          })
        );
      }
    } else if (secKey === 'achievements' && Array.isArray(editorContent.achievements) && editorContent.achievements.length > 0) {
      pushSectionTitle(sectionTitles.achievements || 'Achievements & Extracurricular Activities');
      for (const ach of editorContent.achievements) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: ach, size: 20, font: 'Calibri' })]
          })
        );
      }
    } else if (Array.isArray(editorContent.customSections)) {
      const custom = editorContent.customSections.find(s => s.id === secKey);
      if (custom && (custom.title || (custom.items && custom.items.length > 0))) {
        pushSectionTitle(custom.title || 'Additional Information');
        for (const item of (custom.items || [])) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [new TextRun({ text: item, size: 20, font: 'Calibri' })]
            })
          );
        }
      }
    }
  }

  const doc = new Document({
    sections: [{
      properties: {
        page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } }
      },
      children
    }]
  });

  const buf = await Packer.toBuffer(doc);
  if (!buf || buf.length === 0) throw new Error('Generated DOCX buffer is empty.');
  fs.writeFileSync(destAbsPath, buf);
  return { path: destAbsPath, size: buf.length };
}
