#!/usr/bin/env node
/**
 * Folio MT — Read-Only Google Drive Inventory & Safety Guard (Spec 2.1.8 Step C & ADR-002)
 *
 * Strictly invokes ONLY `gdrive readonly ls <folderId> --json` and `gdrive readonly info <id> --json`.
 * NEVER calls `gdrive mutate`.
 *
 * Safety & Scoping Guards:
 * 1. Visited Set deduplication by canonical Drive ID (`ROOT_B` nested inside `ROOT_A` is detected
 *    and marked `duplicate_root_reference` without double-counting items).
 * 2. Hard Exclusion of Folder 03 (`03.*` / `CV & Hồ sơ MT cá nhân`): records 1 summary entry with
 *    `access_status: "excluded_private"`, `rights_status: "private_excluded"`,
 *    `visibility: "private_excluded"` and NEVER calls `ls` on it or inspects any child.
 * 3. Shortcut Scope Guard (`application/vnd.google-apps.shortcut`, e.g. `09. GIẢI CASE STUDY`):
 *    inspects shortcut's own `readonly info`, checks if `targetId` is inside discovered in-scope
 *    `ROOT_A` folders; if outside, marks `access_status: "out_of_scope_shortcut"` and
 *    `extraction_status: "skipped_out_of_scope"` without calling `ls` on target.
 * 4. ZIP Safety (`07. APTITUDE TEST` etc.): records archive metadata (`bytes`, `mime`, `md5Checksum`,
 *    `rights_status: "restricted_third_party"`, `extraction_status: "archive_metadata_only"`), never
 *    extracts copyrighted items or executables into the repo.
 * 5. Large PDFs (`00B.` etc.): records verified Drive metadata (`bytes`, `md5Checksum` when fetched,
 *    filename page hints separated from `verified_page_count: null`,
 *    `extraction_status: "metadata_indexed_lazy_pdf"`).
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';
const GDOC_MIME = 'application/vnd.google-apps.document';
const GSHEET_MIME = 'application/vnd.google-apps.spreadsheet';
const GSLIDES_MIME = 'application/vnd.google-apps.presentation';

const CACHE_PATH = path.resolve('.local-data/raw/drive-api-cache.json');
const ANCHORS_PATH = path.resolve('.local-data/drive-anchors.private.json');
const PRIVATE_JSON_OUT = path.resolve('.local-data/manifests/drive-manifest.private.json');
const PRIVATE_CSV_OUT = path.resolve('.local-data/manifests/drive-manifest.private.csv');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeAsciiLower(str) {
  return (str || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isExcludedPrivateFolder(name) {
  const trimmed = (name || '').trim();
  const norm = normalizeAsciiLower(trimmed);
  return (
    /^03[\.\s_-]/.test(trimmed) ||
    trimmed === '03' ||
    trimmed.toLowerCase().includes('cv & hồ sơ mt cá nhân') ||
    norm.includes('cv & ho so mt ca nhan')
  );
}

function detectBranchCode(topName) {
  const trimmed = (topName || '').trim();
  if (/^00B[\.\s_-]/i.test(trimmed)) return '00B';
  const m = trimmed.match(/^(0[0-9])[\.\s_-]/);
  if (m) {
    if (m[1] === '00' && normalizeAsciiLower(trimmed).includes('muc luc tong hop')) {
      return '00_TOC';
    }
    return m[1];
  }
  return 'ROOT';
}

function parseFilenamePageHint(name) {
  const s = name || '';
  const patterns = [
    /(?:^|[\s_(\-])p(?:p|\.)?\s*(\d+\s*[-–]\s*\d+)(?=$|[\s_)\-\.])/i,
    /(\d[\d\.,]*)\s*(?:trang|pages)/i,
    /\((\d{1,4})\s*p\)/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const raw = m[1].trim();
      const rangeMatch = raw.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
        const span = end >= start ? end - start + 1 : null;
        return span ? `p${start}-${end} (${span}p)` : `p${raw}`;
      }
      return raw;
    }
  }
  return null;
}

function isZipItem(name, mimeType) {
  const lower = (name || '').toLowerCase();
  return (
    mimeType === 'application/zip' ||
    mimeType === 'application/x-zip-compressed' ||
    mimeType === 'multipart/x-zip' ||
    lower.endsWith('.zip')
  );
}

function isPdfItem(name, mimeType) {
  const lower = (name || '').toLowerCase();
  return mimeType === 'application/pdf' || lower.endsWith('.pdf');
}

function classifyItem({
  item,
  branchCode,
  virtualPath,
  anchors,
}) {
  const name = item.name || '';
  const mimeType = item.mimeType || 'application/octet-stream';
  const normName = normalizeAsciiLower(name);

  if (item.id === anchors.TOC_DOC) {
    return {
      rights_status: 'owner_authored_curated',
      visibility: 'restricted',
      extraction_status: 'exported_markdown_toc',
      review_bucket: 'pending_review',
      roadmap_round: 'all_rounds',
    };
  }

  if (item.id === anchors.TRACKER_SHEET) {
    return {
      rights_status: 'owner_curated_public_facts_with_private_cols_stripped',
      visibility: 'restricted',
      extraction_status: 'parsed_25_tabs_cols_a_to_m_only',
      review_bucket: 'pending_review',
      roadmap_round: 'round_1_application',
    };
  }

  if (mimeType === FOLDER_MIME) {
    return {
      rights_status: 'folder_container_drive_acl',
      visibility: 'restricted',
      extraction_status: 'enumerated_folder',
      review_bucket: 'folder_container',
      roadmap_round: inferRoadmapRound(branchCode, normName),
    };
  }

  if (isZipItem(name, mimeType)) {
    return {
      rights_status: 'restricted_third_party',
      visibility: 'restricted',
      extraction_status: 'archive_metadata_only',
      review_bucket: 'restricted',
      roadmap_round: inferRoadmapRound(branchCode, normName),
    };
  }

  // Commercial course materials (05 Tomorrow Marketers), mega-compilations (00B), third-party test banks (07, 08), classic copyrighted books (02)
  if (['00B', '02', '05', '07', '08'].includes(branchCode)) {
    const extStatus = isPdfItem(name, mimeType)
      ? 'metadata_indexed_lazy_pdf'
      : 'metadata_only_no_copy';
    return {
      rights_status: 'restricted_third_party',
      visibility: 'restricted',
      extraction_status: extStatus,
      review_bucket: 'restricted',
      roadmap_round: inferRoadmapRound(branchCode, normName),
    };
  }

  // Branches 00 (internet public guides/casebooks), 01 (MT 2026-2027 guides), 04 & 06 (Case Mastery collections):
  // Default link_only_drive_acl & pending_review until Admin explicitly approves metadata card
  const extStatus = isPdfItem(name, mimeType)
    ? 'metadata_indexed_lazy_pdf'
    : [GDOC_MIME, GSHEET_MIME, GSLIDES_MIME].includes(mimeType)
      ? 'workspace_doc_metadata_only'
      : 'metadata_only_link_acl';

  const isThirdPartyTest =
    normName.includes('jobtestprep') ||
    normName.includes('shl') ||
    normName.includes('casebook');

  return {
    rights_status: isThirdPartyTest ? 'link_only_drive_acl' : 'pending_owner_review',
    visibility: 'restricted',
    extraction_status: extStatus,
    review_bucket: 'pending_review',
    roadmap_round: inferRoadmapRound(branchCode, normName),
  };
}

function inferRoadmapRound(branchCode, normName) {
  if (branchCode === '01') return 'round_1_application';
  if (branchCode === '07' || branchCode === '08') return 'round_2_online_assessment';
  if (normName.includes('star') || normName.includes('interview') || normName.includes('resume') || normName.includes('cv')) {
    return 'round_3_interview';
  }
  if (['02', '04', '05', '06', '09'].includes(branchCode) || normName.includes('case') || normName.includes('assessment centre')) {
    return 'round_4_case_and_ac';
  }
  if (normName.includes('numerical') || normName.includes('verbal') || normName.includes('logical') || normName.includes('sjt') || normName.includes('aptitude')) {
    return 'round_2_online_assessment';
  }
  return 'all_rounds';
}

class GDriveReadonlyClient {
  constructor(cacheFile) {
    this.cacheFile = cacheFile;
    this.cache = { info: {}, ls: {} };
    this.apiCalls = 0;
    this.cacheHits = 0;
    if (fs.existsSync(cacheFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          this.cache.info = parsed.info || {};
          this.cache.ls = parsed.ls || {};
        }
      } catch {
        // start fresh cache
      }
    }
  }

  saveCache() {
    fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true });
    fs.writeFileSync(this.cacheFile, JSON.stringify(this.cache, null, 2), 'utf8');
  }

  async runReadonlyJson(subcommand, targetId, { refresh = false } = {}) {
    if (!['ls', 'info'].includes(subcommand)) {
      throw new Error(`Disallowed subcommand: ${subcommand}. Only readonly ls/info permitted.`);
    }
    const bucket = this.cache[subcommand];
    if (!refresh && bucket && Object.prototype.hasOwnProperty.call(bucket, targetId)) {
      this.cacheHits += 1;
      return bucket[targetId];
    }

    const args = ['readonly', subcommand, targetId, '--json'];
    const maxAttempts = 8;
    const baseDelays = [3500, 7000, 14000, 22000, 32000, 45000, 60000, 65000];

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      // Gentle pacing between live API calls to respect shared project per-minute quota
      if (this.apiCalls > 0) {
        await sleep(350);
      }
      this.apiCalls += 1;
      try {
        const isWin = process.platform === 'win32';
        const execCmd = isWin ? 'cmd.exe' : 'gdrive';
        const execArgs = isWin ? ['/d', '/s', '/c', 'gdrive', ...args] : args;
        const { stdout } = await execFileAsync(execCmd, execArgs, {
          encoding: 'utf8',
          maxBuffer: 32 * 1024 * 1024,
        });
        const parsed = JSON.parse(stdout);
        bucket[targetId] = parsed;
        if (this.apiCalls % 5 === 0) {
          this.saveCache();
        }
        return parsed;
      } catch (err) {
        const stderr = String(err?.stderr || err?.message || '');
        const isRateLimit =
          stderr.includes('RATE_LIMIT_EXCEEDED') ||
          stderr.includes('rateLimitExceeded') ||
          stderr.includes('Quota exceeded') ||
          stderr.includes('429') ||
          stderr.includes('503') ||
          stderr.includes('backendError');

        if (isRateLimit && attempt < maxAttempts) {
          const jitter = Math.floor(Math.random() * 1500);
          const waitMs = baseDelays[attempt - 1] + jitter;
          console.error(
            `[rate-limit] gdrive readonly ${subcommand} backoff ${waitMs}ms (attempt ${attempt}/${maxAttempts})...`
          );
          await sleep(waitMs);
          continue;
        }
        throw err;
      }
    }
    throw new Error(`Exhausted retries for gdrive readonly ${subcommand}`);
  }
}

function parseCliArgs(argv) {
  const opts = {
    refresh: false,
    enrichChecksums: true,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--refresh') opts.refresh = true;
    else if (a === '--no-enrich-checksums') opts.enrichChecksums = false;
    else if (a === '--root-a') opts.rootA = argv[++i];
    else if (a === '--root-b') opts.rootB = argv[++i];
  }
  return opts;
}

function toCsvValue(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function main() {
  const opts = parseCliArgs(process.argv);
  let anchors = {};
  if (fs.existsSync(ANCHORS_PATH)) {
    anchors = JSON.parse(fs.readFileSync(ANCHORS_PATH, 'utf8'));
  }
  const rootAId = opts.rootA || process.env.DRIVE_ROOT_A_ID || anchors.ROOT_A;
  const rootBId = opts.rootB || process.env.DRIVE_ROOT_B_ID || anchors.ROOT_B;
  if (!rootAId || !rootBId) {
    throw new Error(
      'Missing ROOT_A / ROOT_B IDs. Provide .local-data/drive-anchors.private.json or --root-a / --root-b.'
    );
  }

  const client = new GDriveReadonlyClient(CACHE_PATH);
  const visitedIds = new Map(); // canonicalId -> manifest item
  const inScopeFolderIds = new Set();
  const duplicateReferences = [];
  const deferredShortcuts = [];
  const inaccessibleItems = [];

  // 1. Inspect ROOT_A info (also captures sharing permissions audit without mutating anything)
  const rootAInfo = await client.runReadonlyJson('info', rootAId, { refresh: opts.refresh });
  inScopeFolderIds.add(rootAId);

  const anyonePerm = (rootAInfo.permissions || []).find((p) => p.type === 'anyone' || p.id === 'anyoneWithLink');
  const securityAudit = {
    root_a_shared: Boolean(rootAInfo.shared),
    anyone_with_link_present: Boolean(anyonePerm),
    anyone_with_link_role: anyonePerm ? anyonePerm.role : null,
    security_warning:
      anyonePerm && anyonePerm.role === 'writer'
        ? 'WARNING: ROOT_A currently grants anyoneWithLink role=writer on Google Drive. Zero mutations were performed by Folio MT (strictly readonly). Recommend owner downgrade link sharing to reader or restricted.'
        : null,
    mutations_performed: 0,
  };

  const rootAEntry = {
    source_id: rootAInfo.id,
    name: rootAInfo.name,
    virtual_path: `/${rootAInfo.name}`,
    parent_id: (rootAInfo.parents && rootAInfo.parents[0]) || null,
    root_origin: 'ROOT_A',
    branch_code: 'ROOT',
    depth: 0,
    mime_type: rootAInfo.mimeType,
    bytes: null,
    md5_checksum: null,
    modified_time: rootAInfo.modifiedTime || null,
    web_view_link: rootAInfo.webViewLink || null,
    access_status: 'accessible',
    rights_status: 'folder_container_drive_acl',
    visibility: 'restricted',
    extraction_status: 'enumerated_root_folder',
    review_bucket: 'folder_container',
    roadmap_round: 'all_rounds',
    filename_page_hint: null,
    verified_page_count: null,
    duplicate_root_reference: false,
    duplicate_of: null,
    also_referenced_as_root: null,
    shortcut_details: null,
    zip_safety_audit: null,
  };
  visitedIds.set(rootAInfo.id, rootAEntry);

  // BFS Queue for ROOT_A
  const queue = [
    {
      folderId: rootAInfo.id,
      virtualPath: `/${rootAInfo.name}`,
      branchCode: 'ROOT',
      depth: 0,
      rootOrigin: 'ROOT_A',
    },
  ];

  while (queue.length > 0) {
    const current = queue.shift();
    let children = [];
    try {
      children = await client.runReadonlyJson('ls', current.folderId, { refresh: opts.refresh });
    } catch (err) {
      inaccessibleItems.push({
        folder_id: current.folderId,
        virtual_path: current.virtualPath,
        error: String(err?.stderr || err?.message || err),
      });
      const folderRec = visitedIds.get(current.folderId);
      if (folderRec) {
        folderRec.access_status = 'inaccessible';
        folderRec.review_bucket = 'inaccessible';
      }
      continue;
    }

    // Sort deterministically by name then id
    children.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi') || (a.id || '').localeCompare(b.id || ''));

    for (const child of children) {
      const childPath = `${current.virtualPath}/${child.name}`;
      const branchCode = current.depth === 0 ? detectBranchCode(child.name) : current.branchCode;

      if (visitedIds.has(child.id)) {
        duplicateReferences.push({
          duplicate_type: 'duplicate_child_reference',
          source_id: child.id,
          duplicate_of: child.id,
          encountered_at_path: childPath,
          canonical_path: visitedIds.get(child.id).virtual_path,
        });
        continue;
      }

      // GUARD 1: HARD EXCLUSION OF FOLDER 03 (NEVER call ls on it or inspect any child!)
      if (child.mimeType === FOLDER_MIME && isExcludedPrivateFolder(child.name)) {
        const excludedEntry = {
          source_id: child.id,
          name: child.name,
          virtual_path: childPath,
          parent_id: current.folderId,
          root_origin: current.rootOrigin,
          branch_code: '03',
          depth: current.depth + 1,
          mime_type: child.mimeType,
          bytes: null,
          md5_checksum: null,
          modified_time: child.modifiedTime || null,
          web_view_link: null,
          access_status: 'excluded_private',
          rights_status: 'private_excluded',
          visibility: 'private_excluded',
          extraction_status: 'excluded_no_descend',
          review_bucket: 'excluded_private',
          roadmap_round: 'round_1_application',
          filename_page_hint: null,
          verified_page_count: null,
          duplicate_root_reference: false,
          duplicate_of: null,
          also_referenced_as_root: null,
          shortcut_details: null,
          zip_safety_audit: null,
        };
        visitedIds.set(child.id, excludedEntry);
        continue;
      }

      // GUARD 2: SHORTCUT SCOPE GUARD (defer target check until all in-scope folders of ROOT_A are known)
      if (child.mimeType === SHORTCUT_MIME) {
        deferredShortcuts.push({
          child,
          parentId: current.folderId,
          virtualPath: childPath,
          branchCode,
          depth: current.depth + 1,
          rootOrigin: current.rootOrigin,
        });
        continue;
      }

      const cls = classifyItem({
        item: child,
        branchCode,
        virtualPath: childPath,
        anchors,
      });

      const sizeBytes = child.size !== undefined && child.size !== null ? Number(child.size) : null;
      const pageHint = isPdfItem(child.name, child.mimeType) ? parseFilenamePageHint(child.name) : null;

      const entry = {
        source_id: child.id,
        name: child.name,
        virtual_path: childPath,
        parent_id: current.folderId,
        root_origin: current.rootOrigin,
        branch_code: branchCode,
        depth: current.depth + 1,
        mime_type: child.mimeType,
        bytes: Number.isFinite(sizeBytes) ? sizeBytes : null,
        md5_checksum: child.md5Checksum || null,
        modified_time: child.modifiedTime || null,
        web_view_link: child.webViewLink || null,
        access_status: 'accessible',
        rights_status: cls.rights_status,
        visibility: cls.visibility,
        extraction_status: cls.extraction_status,
        review_bucket: cls.review_bucket,
        roadmap_round: cls.roadmap_round,
        filename_page_hint: pageHint,
        verified_page_count: null,
        duplicate_root_reference: false,
        duplicate_of: null,
        also_referenced_as_root: null,
        shortcut_details: null,
        zip_safety_audit: null,
      };

      visitedIds.set(child.id, entry);

      if (child.mimeType === FOLDER_MIME) {
        inScopeFolderIds.add(child.id);
        queue.push({
          folderId: child.id,
          virtualPath: childPath,
          branchCode,
          depth: current.depth + 1,
          rootOrigin: current.rootOrigin,
        });
      }
    }
  }

  // 2. Evaluate all deferred shortcuts using `gdrive readonly info <shortcutId> --json` ONLY on the shortcut itself
  for (const sc of deferredShortcuts) {
    let scInfo = sc.child;
    try {
      scInfo = await client.runReadonlyJson('info', sc.child.id, { refresh: opts.refresh });
    } catch {
      // Fallback to ls metadata if info fails
    }
    const details = scInfo.shortcutDetails || sc.child.shortcutDetails || {};
    const targetId = details.targetId || null;
    const targetMimeType = details.targetMimeType || null;
    const targetInScope = Boolean(targetId && (inScopeFolderIds.has(targetId) || visitedIds.has(targetId)));

    const entry = {
      source_id: sc.child.id,
      name: scInfo.name || sc.child.name,
      virtual_path: sc.virtualPath,
      parent_id: sc.parentId,
      root_origin: sc.rootOrigin,
      branch_code: sc.branchCode,
      depth: sc.depth,
      mime_type: SHORTCUT_MIME,
      bytes: null,
      md5_checksum: null,
      modified_time: scInfo.modifiedTime || sc.child.modifiedTime || null,
      web_view_link: scInfo.webViewLink || null,
      access_status: targetInScope ? 'in_scope_shortcut' : 'out_of_scope_shortcut',
      rights_status: targetInScope ? 'link_only_drive_acl' : 'restricted_external_shortcut',
      visibility: 'restricted',
      extraction_status: targetInScope ? 'resolved_to_in_scope_item' : 'skipped_out_of_scope',
      review_bucket: targetInScope ? 'duplicate' : 'out_of_scope_shortcut',
      roadmap_round: inferRoadmapRound(sc.branchCode, normalizeAsciiLower(sc.child.name)),
      filename_page_hint: null,
      verified_page_count: null,
      duplicate_root_reference: false,
      duplicate_of: targetInScope ? targetId : null,
      also_referenced_as_root: null,
      shortcut_details: {
        target_id: targetId,
        target_mime_type: targetMimeType,
        target_in_authorized_roots: targetInScope,
        resolution_policy: targetInScope
          ? 'Target already enumerated inside ROOT_A; not re-traversed.'
          : 'unresolved_out_of_scope_shortcut: target lies outside ROOT_A/ROOT_B; traversal strictly blocked.',
      },
      zip_safety_audit: null,
    };
    visitedIds.set(sc.child.id, entry);
  }

  // 3. Process ROOT_B (detect nested duplicate root without double-counting!)
  const rootBInfo = await client.runReadonlyJson('info', rootBId, { refresh: opts.refresh });
  let rootBReconciliation;
  if (visitedIds.has(rootBId)) {
    const existing = visitedIds.get(rootBId);
    existing.duplicate_root_reference = true;
    existing.duplicate_of = existing.source_id;
    existing.also_referenced_as_root = 'ROOT_B';
    duplicateReferences.push({
      duplicate_type: 'duplicate_root_reference',
      root_alias: 'ROOT_B',
      source_id: rootBId,
      duplicate_of: existing.source_id,
      canonical_path: existing.virtual_path,
      parent_id: (rootBInfo.parents && rootBInfo.parents[0]) || existing.parent_id,
      note: 'ROOT_B (00B) is directly nested inside ROOT_A; detected via visitedIds Set and skipped to prevent double-counting.',
    });
    rootBReconciliation = {
      root_alias: 'ROOT_B',
      name: rootBInfo.name,
      relationship: 'nested_root_inside_ROOT_A',
      duplicate_root_reference: true,
      duplicate_of: existing.source_id,
      canonical_path: existing.virtual_path,
      retraversed: false,
      double_counted_items: 0,
    };
  } else {
    // Fallback if ROOT_B were ever disjoint
    rootBReconciliation = {
      root_alias: 'ROOT_B',
      name: rootBInfo.name,
      relationship: 'disjoint_root',
      duplicate_root_reference: false,
      duplicate_of: null,
      canonical_path: `/${rootBInfo.name}`,
      retraversed: true,
      double_counted_items: 0,
    };
  }

  // 4. Targeted `gdrive readonly info` enrichment for 00B large PDFs, ZIP archives, and anchor files
  // so `md5Checksum` and `webViewLink` are verified from Drive API without flooding hundreds of calls
  if (opts.enrichChecksums) {
    const enrichTargets = Array.from(visitedIds.values()).filter(
      (item) =>
        item.access_status === 'accessible' &&
        (item.branch_code === '00B' ||
          isZipItem(item.name, item.mime_type) ||
          item.source_id === anchors.TOC_DOC ||
          item.source_id === anchors.TRACKER_SHEET ||
          item.branch_code === '01' ||
          item.branch_code === '07' ||
          item.branch_code === '08')
    );
    for (const item of enrichTargets) {
      if (item.mime_type === FOLDER_MIME) continue;
      try {
        const info = await client.runReadonlyJson('info', item.source_id, { refresh: false });
        if (info.md5Checksum) item.md5_checksum = info.md5Checksum;
        if (info.webViewLink) item.web_view_link = info.webViewLink;
        if (info.size !== undefined && info.size !== null) item.bytes = Number(info.size);
      } catch (err) {
        console.error(`[warn] info enrichment skipped for ${item.name}: ${err?.message || err}`);
      }
    }
  }

  client.saveCache();

  // 5. Build branch & summary statistics
  const allItems = Array.from(visitedIds.values());
  const branchOrder = ['ROOT', '00_TOC', '00', '00B', '01', '02', '03', '04', '05', '06', '07', '08', '09'];
  const branchStats = {};
  for (const b of branchOrder) {
    branchStats[b] = {
      total_entries: 0,
      folders: 0,
      files: 0,
      shortcuts: 0,
      pdfs: 0,
      zips: 0,
      workspace_docs: 0,
      other_files: 0,
      total_bytes: 0,
      excluded_private: 0,
      out_of_scope_shortcut: 0,
    };
  }

  for (const item of allItems) {
    const b = branchStats[item.branch_code] ? item.branch_code : 'ROOT';
    const st = branchStats[b];
    st.total_entries += 1;
    if (item.access_status === 'excluded_private') st.excluded_private += 1;
    if (item.access_status === 'out_of_scope_shortcut') st.out_of_scope_shortcut += 1;

    if (item.mime_type === FOLDER_MIME) {
      st.folders += 1;
    } else if (item.mime_type === SHORTCUT_MIME) {
      st.shortcuts += 1;
    } else {
      st.files += 1;
      if (Number.isFinite(item.bytes)) st.total_bytes += item.bytes;
      if (isPdfItem(item.name, item.mime_type)) st.pdfs += 1;
      else if (isZipItem(item.name, item.mime_type)) st.zips += 1;
      else if (item.mime_type.startsWith('application/vnd.google-apps.')) st.workspace_docs += 1;
      else st.other_files += 1;
    }
  }

  const totalFiles = allItems.filter((i) => i.mime_type !== FOLDER_MIME && i.mime_type !== SHORTCUT_MIME).length;
  const totalFolders = allItems.filter((i) => i.mime_type === FOLDER_MIME).length;
  const totalShortcuts = allItems.filter((i) => i.mime_type === SHORTCUT_MIME).length;
  const totalBytes = allItems.reduce((acc, i) => acc + (Number.isFinite(i.bytes) ? i.bytes : 0), 0);

  const manifestPayload = {
    schema_version: '1.0.0',
    generated_at: new Date().toISOString(),
    mode: 'gdrive_readonly',
    security_audit: securityAudit,
    roots_reconciliation: {
      root_a: {
        root_alias: 'ROOT_A',
        source_id: rootAInfo.id,
        name: rootAInfo.name,
      },
      root_b: rootBReconciliation,
      duplicate_references: duplicateReferences,
    },
    counts: {
      unique_canonical_entries: allItems.length,
      folders: totalFolders,
      files: totalFiles,
      shortcuts: totalShortcuts,
      total_bytes: totalBytes,
      excluded_private: allItems.filter((i) => i.access_status === 'excluded_private').length,
      out_of_scope_shortcut: allItems.filter((i) => i.access_status === 'out_of_scope_shortcut').length,
      restricted: allItems.filter((i) => i.review_bucket === 'restricted').length,
      pending_review: allItems.filter((i) => i.review_bucket === 'pending_review').length,
      duplicate_references: duplicateReferences.length,
      inaccessible: inaccessibleItems.length,
      api_calls_live: client.apiCalls,
      api_calls_cached: client.cacheHits,
    },
    branch_breakdown: branchStats,
    inaccessible_errors: inaccessibleItems,
    items: allItems,
  };

  fs.mkdirSync(path.dirname(PRIVATE_JSON_OUT), { recursive: true });
  fs.writeFileSync(PRIVATE_JSON_OUT, `${JSON.stringify(manifestPayload, null, 2)}\n`, 'utf8');

  // Write CSV private manifest
  const csvHeaders = [
    'source_id',
    'branch_code',
    'root_origin',
    'depth',
    'name',
    'virtual_path',
    'parent_id',
    'mime_type',
    'bytes',
    'md5_checksum',
    'modified_time',
    'access_status',
    'rights_status',
    'visibility',
    'extraction_status',
    'review_bucket',
    'roadmap_round',
    'filename_page_hint',
    'verified_page_count',
    'duplicate_root_reference',
    'duplicate_of',
  ];
  const csvLines = [csvHeaders.join(',')];
  for (const item of allItems) {
    csvLines.push(csvHeaders.map((h) => toCsvValue(item[h])).join(','));
  }
  fs.writeFileSync(PRIVATE_CSV_OUT, `${csvLines.join('\n')}\n`, 'utf8');

  // Print sanitized summary to stdout (never print raw Drive IDs to terminal logs unnecessarily)
  console.log(
    JSON.stringify(
      {
        ok: true,
        counts: manifestPayload.counts,
        root_b_reconciliation: {
          relationship: rootBReconciliation.relationship,
          duplicate_root_reference: rootBReconciliation.duplicate_root_reference,
          retraversed: rootBReconciliation.retraversed,
          double_counted_items: rootBReconciliation.double_counted_items,
        },
        security_warning: securityAudit.security_warning,
        branch_breakdown: branchStats,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[inventory-drive] FAILED:', err?.message || err);
  process.exit(1);
});
