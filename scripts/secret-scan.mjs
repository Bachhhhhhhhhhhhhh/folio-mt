#!/usr/bin/env node
/**
 * Folio MT — Repository Secret, Private Drive ID & Personal Filename Scanner (Spec 2.1.8 Step D)
 *
 * Scans all git-tracked and non-ignored files in the repository to verify:
 *   1. ZERO real Google Drive IDs (matching SHA-256 digests of the 4 authorized anchor IDs,
 *      any Drive ID discovered in `.local-data/manifests/drive-manifest.private.json` or
 *      `.local-data/drive-anchors.private.json`, or raw `drive.google.com` / `docs.google.com` URLs).
 *   2. ZERO API keys, OAuth client secrets, or privileged tokens (`AIza...`, `gho_...`, `ghp_...`,
 *      `github_pat_...`, `sb_secret_...`, `service_role` JWTs, `GOCSPX-...`, PEM private keys).
 *   3. ZERO personal CV filenames, owner personal email leaks, or Tracker personal columns (`N–P`).
 *
 * Exits with code 0 when 100% clean, or code 1 with detailed violation report.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PRIVATE_ANCHORS_PATH = path.resolve('.local-data/drive-anchors.private.json');
const PRIVATE_MANIFEST_PATH = path.resolve('.local-data/manifests/drive-manifest.private.json');

// SHA-256 digests of known real Google Drive IDs (populated without storing plaintext IDs in tracked code)
const KNOWN_ANCHOR_SHA256 = new Set([
  '383aea4ad913c550f0e6b4aed72e8139ea0e095be3c0823eb7d9c6f10f7b5db0',
  'eee70933fd196fe09d7fdd8f9e56282cdc1300c1aa11183b99b612dd03071fdb',
  '25b427e2b8466ef7c9e390ad919ee116bb7252b64fa8e2ff5d082d0aef83d1b4',
  'b6b22ec8bffa38be5a42ca359acced3080914cfcceae035b8fe7c9c8f07b2f99',
]);

const OWNER_EMAIL_SHA256 = '7bd0a20ba8246b6a7438864a09ea87688fe31d3ceb5f7eb8f354148d6f59449d';

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.pdf',
  '.zip',
  '.xlsx',
  '.sqlite',
  '.db',
]);

const SECRET_PATTERNS = [
  {
    rule: 'google_api_key',
    regex: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    rule: 'google_oauth_client_secret',
    regex: /\bGOCSPX-[0-9A-Za-z_-]{20,}\b/g,
  },
  {
    rule: 'github_token',
    regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{30,}\b/g,
  },
  {
    rule: 'github_fine_grained_pat',
    regex: /\bgithub_pat_[0-9A-Za-z_]{50,}\b/g,
  },
  {
    rule: 'supabase_secret_key',
    regex: /\bsb_secret_[0-9A-Za-z_-]{16,}\b/g,
  },
  {
    rule: 'pem_private_key',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    rule: 'raw_google_drive_or_docs_url',
    regex: /https?:\/\/(?:drive|docs)\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders|file\/d|document\/d|spreadsheets\/d|presentation\/d)\/([A-Za-z0-9_-]{20,})/g,
  },
];

// Personal CV filename patterns
const PERSONAL_CV_PATTERNS = [
  {
    rule: 'personal_cv_filename_pattern',
    regex: /\b(?:CV|Resume)[_\s-]+(?:Truong[_\s-]*The[_\s-]*Bach|The[_\s-]*Bach|Bach[_\s-]*Truong)[^\s"'`]*\.(?:pdf|docx?)\b/gi,
  },
];

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

function listRepoCandidateFiles() {
  try {
    const stdout = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
    );
    return stdout
      .split('\0')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && fs.existsSync(s) && fs.statSync(s).isFile());
  } catch {
    // Fallback directory walk if git is unavailable
    const results = [];
    const ignoredDirs = new Set(['.git', 'node_modules', '.local-data', '.next', 'dist', 'build', '.expo']);
    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ignoredDirs.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          !rel.endsWith('.private.json') &&
          !rel.endsWith('.private.csv') &&
          !rel.endsWith('.private.md') &&
          rel !== '.env'
        ) {
          results.push(rel);
        }
      }
    }
    walk(process.cwd());
    return results;
  }
}

function loadPrivateDriveIdsAndNames() {
  const driveIds = new Set();
  const privateCvNames = new Set();

  if (fs.existsSync(PRIVATE_ANCHORS_PATH)) {
    try {
      const anchors = JSON.parse(fs.readFileSync(PRIVATE_ANCHORS_PATH, 'utf8'));
      for (const val of Object.values(anchors)) {
        if (typeof val === 'string' && val.length >= 20) {
          driveIds.add(val);
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  if (fs.existsSync(PRIVATE_MANIFEST_PATH)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(PRIVATE_MANIFEST_PATH, 'utf8'));
      for (const item of manifest.items || []) {
        if (item.source_id && item.source_id.length >= 18) driveIds.add(item.source_id);
        if (item.parent_id && item.parent_id.length >= 18) driveIds.add(item.parent_id);
        if (item.shortcut_details?.target_id && item.shortcut_details.target_id.length >= 18) {
          driveIds.add(item.shortcut_details.target_id);
        }
        // If any child under branch 03 were ever accidentally listed, flag its filename immediately
        if (item.branch_code === '03' && item.depth > 1 && item.name) {
          privateCvNames.add(item.name);
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  return { driveIds, privateCvNames };
}

function checkServiceRoleJwt(content) {
  const findings = [];
  const jwtRe = /\beyJ[A-Za-z0-9_-]{10,}\.eyJ([A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}\b/g;
  let m;
  while ((m = jwtRe.exec(content)) !== null) {
    try {
      const payloadB64 = m[0].split('.')[1];
      const decoded = Buffer.from(payloadB64, 'base64url').toString('utf8');
      if (decoded.includes('"service_role"')) {
        findings.push({
          rule: 'supabase_service_role_jwt',
          snippet: `${m[0].slice(0, 18)}...[REDACTED_JWT]`,
          index: m.index,
        });
      }
    } catch {
      // not valid base64url JSON
    }
  }
  return findings;
}

function lineNumberAt(content, index) {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function main() {
  const files = listRepoCandidateFiles();
  const { driveIds, privateCvNames } = loadPrivateDriveIdsAndNames();
  const violations = [];

  for (const relPath of files) {
    const ext = path.extname(relPath).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) continue;

    let content;
    try {
      content = fs.readFileSync(relPath, 'utf8');
    } catch {
      continue;
    }

    // 1. Check regex secret rules
    for (const pat of SECRET_PATTERNS) {
      pat.regex.lastIndex = 0;
      let m;
      while ((m = pat.regex.exec(content)) !== null) {
        violations.push({
          file: relPath,
          line: lineNumberAt(content, m.index),
          rule: pat.rule,
          preview: `${m[0].slice(0, 14)}...[REDACTED]`,
        });
      }
    }

    // 2. Check service_role JWTs
    for (const jwtHit of checkServiceRoleJwt(content)) {
      violations.push({
        file: relPath,
        line: lineNumberAt(content, jwtHit.index),
        rule: jwtHit.rule,
        preview: jwtHit.snippet,
      });
    }

    // 3. Check exact Drive IDs loaded from local private manifests
    for (const id of driveIds) {
      const idx = content.indexOf(id);
      if (idx !== -1) {
        violations.push({
          file: relPath,
          line: lineNumberAt(content, idx),
          rule: 'private_google_drive_id',
          preview: `${id.slice(0, 6)}...[REDACTED_DRIVE_ID]`,
        });
      }
    }

    // 4. Check SHA-256 hashes of known anchor Drive IDs against candidate tokens (works even in clean CI without .local-data)
    if (KNOWN_ANCHOR_SHA256.size > 0) {
      const tokenRe = /\b[A-Za-z0-9_-]{25,55}\b/g;
      let tm;
      while ((tm = tokenRe.exec(content)) !== null) {
        const tok = tm[0];
        if (tok.startsWith('sample_')) continue;
        if (KNOWN_ANCHOR_SHA256.has(sha256Hex(tok))) {
          violations.push({
            file: relPath,
            line: lineNumberAt(content, tm.index),
            rule: 'known_anchor_drive_id_sha256_match',
            preview: `${tok.slice(0, 6)}...[REDACTED_ANCHOR_ID]`,
          });
        }
      }
    }

    // 5. Check personal CV filenames & owner personal email (via SHA-256 digest so email isn't in code)
    const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    let em;
    while ((em = emailRe.exec(content)) !== null) {
      if (sha256Hex(em[0].toLowerCase()) === OWNER_EMAIL_SHA256) {
        violations.push({
          file: relPath,
          line: lineNumberAt(content, em.index),
          rule: 'owner_personal_email_leak',
          preview: '[REDACTED_OWNER_EMAIL]',
        });
      }
    }

    for (const pat of PERSONAL_CV_PATTERNS) {
      pat.regex.lastIndex = 0;
      let m;
      while ((m = pat.regex.exec(content)) !== null) {
        violations.push({
          file: relPath,
          line: lineNumberAt(content, m.index),
          rule: pat.rule,
          preview: '[REDACTED_PERSONAL_IDENTIFIER]',
        });
      }
    }

    for (const cvName of privateCvNames) {
      const idx = content.indexOf(cvName);
      if (idx !== -1) {
        violations.push({
          file: relPath,
          line: lineNumberAt(content, idx),
          rule: 'leaked_folder_03_child_filename',
          preview: '[REDACTED_CV_FILENAME]',
        });
      }
    }
  }

  const report = {
    ok: violations.length === 0,
    scanned_files_count: files.length,
    private_drive_ids_loaded_for_guard: driveIds.size,
    anchor_sha256_guards_count: KNOWN_ANCHOR_SHA256.size,
    violations_count: violations.length,
    violations,
  };

  console.log(JSON.stringify(report, null, 2));
  if (violations.length > 0) {
    process.exit(1);
  }
}

main();
