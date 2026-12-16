import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getStoragePaths } from '../db.js';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown'
]);

export function sanitizeFilename(name) {
  return String(name || 'file')
    .replace(/\.\.+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 100) || 'document';
}

export function validateUploadFile({ buffer, mimeType, filename, maxBytes = MAX_UPLOAD_BYTES }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Empty file upload rejected');
  }
  if (buffer.length > maxBytes) {
    throw new Error(`File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB)`);
  }
  const ext = path.extname(String(filename || '')).toLowerCase();
  const normalizedMime = String(mimeType || '').split(';')[0].trim().toLowerCase();

  if (normalizedMime && !ALLOWED_MIME_TYPES.has(normalizedMime) && normalizedMime !== 'application/octet-stream') {
    throw new Error(`Unsupported MIME type: ${normalizedMime}`);
  }

  // Magic-byte signature verification
  const head4 = buffer.subarray(0, 4);
  if (ext === '.pdf' || normalizedMime === 'application/pdf') {
    if (head4.toString('ascii') !== '%PDF') {
      throw new Error('Invalid PDF file signature (expected %PDF header)');
    }
  } else if (ext === '.docx' || normalizedMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    if (head4[0] !== 0x50 || head4[1] !== 0x4b) {
      throw new Error('Invalid DOCX file signature (expected ZIP/PK header)');
    }
  } else if (ext === '.txt' || ext === '.md' || normalizedMime.startsWith('text/')) {
    if (buffer.includes(0x00)) {
      throw new Error('Invalid text file (binary null bytes detected)');
    }
  } else {
    throw new Error(`Unsupported file extension: ${ext || 'unknown'}`);
  }

  return {
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    sizeBytes: buffer.length
  };
}

export function isCloudStorageConfigured() {
  return (
    (process.env.ORBIT_STORAGE_PROVIDER || 'local').toLowerCase() === 's3' &&
    Boolean(process.env.S3_BUCKET && process.env.S3_ENDPOINT && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY)
  );
}

export function buildScopedStorageKey({ userId, category, filename }) {
  const safeUser = String(userId || 'usr_101').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeCat = String(category || 'documents').replace(/[^a-zA-Z0-9_-]/g, '');
  const ext = path.extname(String(filename || '')).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
  const unique = `${Date.now()}-${crypto.randomUUID().slice(0, 12)}`;
  return `${safeUser}/${safeCat}/${unique}${ext}`;
}

export function verifyStorageOwnership(storageKey, userId) {
  const normalized = String(storageKey || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return false;
  // Scoped keys start with "<userId>/"
  if (normalized.startsWith(`${userId}/`)) return true;
  // Legacy owner-migrated keys (originals/, tailored/, archives/, notes/) belong only to usr_101
  if (userId === 'usr_101' && /^(originals|tailored|archives|notes)\//.test(normalized)) {
    return true;
  }
  return false;
}

class LocalStorageProvider {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.name = 'local';
  }

  _resolve(storageKey) {
    const clean = String(storageKey || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean.includes('..')) {
      throw new Error('Invalid storage key');
    }
    const target = path.resolve(this.baseDir, clean);
    const root = path.resolve(this.baseDir);
    if (!target.startsWith(root + path.sep) && target !== root) {
      throw new Error('Path traversal blocked');
    }
    return target;
  }

  async putObject({ storageKey, buffer }) {
    const target = this._resolve(storageKey);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buffer);
    return { provider: 'local', storageKey, sizeBytes: buffer.length };
  }

  async getObject(storageKey) {
    const target = this._resolve(storageKey);
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target);
  }

  async deleteObject(storageKey) {
    const target = this._resolve(storageKey);
    if (fs.existsSync(target)) fs.unlinkSync(target);
    return true;
  }

  async exists(storageKey) {
    const target = this._resolve(storageKey);
    return fs.existsSync(target);
  }

  async getMetadata(storageKey) {
    const target = this._resolve(storageKey);
    if (!fs.existsSync(target)) return null;
    const st = fs.statSync(target);
    return { exists: true, sizeBytes: st.size, provider: 'local', updatedAt: st.mtime.toISOString() };
  }
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

class S3StorageProvider {
  constructor({ bucket, region, endpoint, accessKeyId, secretAccessKey }) {
    this.bucket = bucket;
    this.region = region || 'auto';
    this.endpoint = endpoint.replace(/\/+$/, '');
    this.accessKeyId = accessKeyId;
    this.secretAccessKey = secretAccessKey;
    this.name = 's3';
  }

  _signRequest({ method, storageKey, body = Buffer.alloc(0), contentType = 'application/octet-stream' }) {
    const cleanKey = String(storageKey || '').replace(/^\/+/, '');
    const url = new URL(`${this.endpoint}/${this.bucket}/${cleanKey}`);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(body);

    const headers = {
      host: url.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate
    };
    if (method === 'PUT') {
      headers['content-type'] = contentType;
    }

    const signedHeaderKeys = Object.keys(headers).sort();
    const canonicalHeaders = signedHeaderKeys.map((k) => `${k}:${headers[k]}\n`).join('');
    const signedHeaders = signedHeaderKeys.join(';');
    const canonicalRequest = [
      method,
      url.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash
    ].join('\n');

    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest)
    ].join('\n');

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    headers.Authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return { url: url.toString(), headers };
  }

  async putObject({ storageKey, buffer, contentType }) {
    const { url, headers } = this._signRequest({ method: 'PUT', storageKey, body: buffer, contentType });
    const res = await fetch(url, { method: 'PUT', headers, body: buffer });
    if (!res.ok) {
      throw new Error(`S3 putObject failed (${res.status})`);
    }
    return { provider: 's3', storageKey, sizeBytes: buffer.length };
  }

  async getObject(storageKey) {
    const { url, headers } = this._signRequest({ method: 'GET', storageKey });
    const res = await fetch(url, { method: 'GET', headers });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`S3 getObject failed (${res.status})`);
    }
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  }

  async deleteObject(storageKey) {
    const { url, headers } = this._signRequest({ method: 'DELETE', storageKey });
    const res = await fetch(url, { method: 'DELETE', headers });
    if (!res.ok && res.status !== 404) {
      throw new Error(`S3 deleteObject failed (${res.status})`);
    }
    return true;
  }

  async exists(storageKey) {
    const meta = await this.getMetadata(storageKey);
    return Boolean(meta?.exists);
  }

  async getMetadata(storageKey) {
    const { url, headers } = this._signRequest({ method: 'HEAD', storageKey });
    const res = await fetch(url, { method: 'HEAD', headers });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`S3 headObject failed (${res.status})`);
    }
    return {
      exists: true,
      sizeBytes: Number(res.headers.get('content-length') || 0),
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      provider: 's3'
    };
  }
}

export function getStorageProvider() {
  const mode = (process.env.ORBIT_STORAGE_PROVIDER || 'local').toLowerCase();
  if (mode === 's3') {
    const { S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
    if (!S3_BUCKET || !S3_ENDPOINT || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
      throw new Error('ORBIT_STORAGE_PROVIDER=s3 requires S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY');
    }
    return new S3StorageProvider({
      bucket: S3_BUCKET,
      region: S3_REGION || 'auto',
      endpoint: S3_ENDPOINT,
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY
    });
  }
  const paths = getStoragePaths();
  return new LocalStorageProvider(paths.uploadsDir || path.dirname(paths.originalsDir));
}
