import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ValidatedUploadResult {
  storageKey: string;
  safeFilename: string;
  mimeType: 'application/pdf' | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  byteSize: number;
  sha256: string;
}

/** Checks the file header and filename before generating a private object key. */
export function preparePrivatePersonalDoc(params: {
  ownerId: string;
  originalFilename: string;
  bytes: Buffer;
}): ValidatedUploadResult {
  if (!/^[0-9a-f-]{36}$/i.test(params.ownerId)) {
    throw new Error('INVALID_OWNER_NAMESPACE');
  }

  if (params.bytes.byteLength === 0) {
    throw new Error('FILE_EMPTY');
  }

  if (params.bytes.byteLength > MAX_CV_BYTES) {
    throw new Error('FILE_TOO_LARGE_MAX_5MB');
  }

  const lowerName = params.originalFilename.toLowerCase();
  const blockedExts = ['.exe', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.html', '.htm', '.svg', '.docm', '.xlsm', '.pptm'];
  if (blockedExts.some((ext) => lowerName.endsWith(ext))) {
    throw new Error('DISALLOWED_ACTIVE_FILE_EXTENSION');
  }

  const isPdfMagic =
    params.bytes.byteLength >= 5 && params.bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZipMagic =
    params.bytes.byteLength >= 4 &&
    params.bytes[0] === 0x50 &&
    params.bytes[1] === 0x4b &&
    params.bytes[2] === 0x03 &&
    params.bytes[3] === 0x04;

  let mimeType: ValidatedUploadResult['mimeType'];
  let ext: string;

  if (isPdfMagic && lowerName.endsWith('.pdf')) {
    mimeType = 'application/pdf';
    ext = '.pdf';
  } else if (isZipMagic && lowerName.endsWith('.docx')) {
    // Reject OOXML packages containing vbaProject.bin macro payloads
    if (params.bytes.includes(Buffer.from('vbaProject.bin', 'ascii'))) {
      throw new Error('MACRO_DOCUMENT_BLOCKED');
    }
    mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    ext = '.docx';
  } else {
    throw new Error('INVALID_FILE_MAGIC_BYTES_ONLY_PDF_OR_DOCX');
  }

  const baseClean = path
    .basename(params.originalFilename, path.extname(params.originalFilename))
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'cv-mt';

  const safeFilename = `${baseClean}${ext}`;
  const sha256 = crypto.createHash('sha256').update(params.bytes).digest('hex');
  const objectName = `${Date.now()}-${sha256.slice(0, 12)}-${crypto.randomUUID()}-${safeFilename}`;
  const storageKey = `personal-docs/${params.ownerId}/${objectName}`;

  return {
    storageKey,
    safeFilename,
    mimeType,
    byteSize: params.bytes.byteLength,
    sha256,
  };
}

export function storePrivatePersonalDoc(params: {
  storageRootDir: string;
  ownerId: string;
  originalFilename: string;
  bytes: Buffer;
}): ValidatedUploadResult {
  const doc = preparePrivatePersonalDoc(params);
  const filePath = path.join(params.storageRootDir, doc.storageKey);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, params.bytes, { mode: 0o600, flag: 'wx' });
  return doc;
}

export function createSignedStorageToken(params: {
  storageKey: string;
  ownerId: string;
  secret: string;
  ttlSeconds?: number;
  nowMs?: number;
}): { token: string; expiresAtMs: number } {
  const ttl = params.ttlSeconds ?? 120;
  const expiresAtMs = (params.nowMs ?? Date.now()) + ttl * 1000;
  const payload = `${params.ownerId}:${params.storageKey}:${expiresAtMs}`;
  const sig = crypto.createHmac('sha256', params.secret).update(payload).digest('hex');
  const token = Buffer.from(`${payload}:${sig}`, 'utf8').toString('base64url');
  return { token, expiresAtMs };
}

export function verifySignedStorageToken(params: {
  token: string;
  requesterId: string;
  secret: string;
  nowMs?: number;
}): string {
  const decoded = Buffer.from(params.token, 'base64url').toString('utf8');
  const parts = decoded.split(':');
  if (parts.length !== 4) {
    throw new Error('SIGNED_URL_MALFORMED');
  }
  const [ownerId, storageKey, expiresStr, sig] = parts as [string, string, string, string];
  if (ownerId !== params.requesterId || !storageKey.startsWith(`personal-docs/${params.requesterId}/`)) {
    throw new Error('SIGNED_URL_OWNER_MISMATCH');
  }
  const expiresAtMs = Number(expiresStr);
  if (!Number.isFinite(expiresAtMs) || (params.nowMs ?? Date.now()) > expiresAtMs) {
    throw new Error('SIGNED_URL_EXPIRED');
  }
  const expectedSig = crypto
    .createHmac('sha256', params.secret)
    .update(`${ownerId}:${storageKey}:${expiresStr}`)
    .digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'))) {
    throw new Error('SIGNED_URL_BAD_SIGNATURE');
  }
  return storageKey;
}

export function readPrivatePersonalDoc(params: {
  storageRootDir: string;
  requesterId: string;
  storageKey: string;
}): Buffer {
  const expectedPrefix = `personal-docs/${params.requesterId}/`;
  if (!params.storageKey.startsWith(expectedPrefix) || params.storageKey.includes('..')) {
    throw new Error('STORAGE_ACCESS_DENIED');
  }
  const fullPath = path.resolve(params.storageRootDir, params.storageKey);
  const rootResolved = path.resolve(params.storageRootDir, 'personal-docs', params.requesterId);
  if (!fullPath.startsWith(rootResolved)) {
    throw new Error('STORAGE_PATH_TRAVERSAL_BLOCKED');
  }
  if (!fs.existsSync(fullPath)) {
    throw new Error('STORAGE_OBJECT_NOT_FOUND');
  }
  return fs.readFileSync(fullPath);
}

export function deletePrivatePersonalDoc(params: {
  storageRootDir: string;
  requesterId: string;
  storageKey: string;
}): void {
  const expectedPrefix = `personal-docs/${params.requesterId}/`;
  if (!params.storageKey.startsWith(expectedPrefix) || params.storageKey.includes('..')) {
    throw new Error('STORAGE_DELETE_DENIED');
  }
  const fullPath = path.resolve(params.storageRootDir, params.storageKey);
  const rootResolved = path.resolve(params.storageRootDir, 'personal-docs', params.requesterId);
  if (!fullPath.startsWith(rootResolved)) {
    throw new Error('STORAGE_PATH_TRAVERSAL_BLOCKED');
  }
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}
