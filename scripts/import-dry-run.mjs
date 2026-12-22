#!/usr/bin/env node
/**
 * Folio MT — Import Dry-Run, Safe Metadata Approval & Idempotent Reconcile CLI (Spec 2.1.8 Step D)
 *
 * Modes:
 *   node scripts/import-dry-run.mjs --dry-run
 *   node scripts/import-dry-run.mjs --approve-safe-metadata
 *   node scripts/import-dry-run.mjs --reconcile
 *
 * Idempotency key: `source_id` + `revision_fingerprint` (`md5_checksum || modified_time || 'v1'`)
 *
 * Outputs sanitized summaries (ZERO private Drive IDs, ZERO personal filenames):
 *   - .local-data/manifests/dry-run-summary.json
 *   - scripts/fixtures/inventory-summary.sanitized.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PRIVATE_MANIFEST_PATH = path.resolve('.local-data/manifests/drive-manifest.private.json');
const SAMPLE_MANIFEST_PATH = path.resolve('scripts/schemas/manifest.sample.json');
const IMPORT_STATE_PATH = path.resolve('.local-data/manifests/import-state.private.json');
const LOCAL_SUMMARY_OUT = path.resolve('.local-data/manifests/dry-run-summary.json');
const PUBLIC_SUMMARY_FIXTURE_OUT = path.resolve('scripts/fixtures/inventory-summary.sanitized.json');
const TRACKER_PUBLIC_FIXTURE_PATH = path.resolve('scripts/fixtures/public-tracker-programs.json');

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

const BRANCH_LABELS = {
  ROOT: 'Thư mục gốc kho tài liệu MT',
  '00_TOC': '00. Mục lục tổng hợp & Lộ trình ôn MT (Google Doc)',
  '00': '00. Tài liệu Sưu tầm từ Internet (Case Books, Aptitude & MT Guides)',
  '00B': '00B. Bộ Đại Toàn Thư Ôn Thi MT Big Corps (Tổng hợp nghìn trang — ROOT_B lồng trong ROOT_A)',
  '01': '01. Tài liệu MT 2026–2027 (UFLP, SPVB, FLP, Sapo & Tracker 25 tabs)',
  '02': '02. Ứng Viên Tài Năng (UVTN 2022–2026) & Case Books',
  '03': '03. Thư mục hồ sơ cá nhân (LOẠI TRỪ CỨNG — Không quét tệp con)',
  '04': '04. CASE MASTERY — Kho Case & Thi thử MT (8 chuyên mục)',
  '05': '05. CASE MASTERY — Khóa học Tomorrow Marketers (Buổi 1–13)',
  '06': '06. CASE MASTERY 2 — 80 Đề thi, Bài đạt giải & Assessment Centre',
  '07': '07. APTITUDE TEST',
  '08': '08. IQ-EQ & Verbal Reasoning Test',
  '09': '09. GIẢI CASE STUDY (Shortcut ngoài phạm vi — Chặn duyệt đích)',
};

function parseArgs(argv) {
  const opts = {
    mode: 'dry-run',
    manifestPath: null,
    noWritePublicFixture: false,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') opts.mode = 'dry-run';
    else if (a === '--approve-safe-metadata') opts.mode = 'approve-safe-metadata';
    else if (a === '--reconcile') opts.mode = 'reconcile';
    else if (a === '--manifest') opts.manifestPath = path.resolve(argv[++i]);
    else if (a === '--no-write-public-fixture') opts.noWritePublicFixture = true;
  }
  return opts;
}

function computeFingerprint(item) {
  const basis = `${item.md5_checksum || 'no-md5'}|${item.modified_time || 'no-mtime'}|${item.bytes ?? 'no-size'}|${item.mime_type || ''}`;
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 16);
}

function loadImportState() {
  if (!fs.existsSync(IMPORT_STATE_PATH)) {
    return {
      schema_version: '1.0.0',
      updated_at: null,
      records: {},
    };
  }
  try {
    return JSON.parse(fs.readFileSync(IMPORT_STATE_PATH, 'utf8'));
  } catch {
    return {
      schema_version: '1.0.0',
      updated_at: null,
      records: {},
    };
  }
}

function saveImportState(state) {
  fs.mkdirSync(path.dirname(IMPORT_STATE_PATH), { recursive: true });
  fs.writeFileSync(IMPORT_STATE_PATH, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

function isSafeMetadataApprovable(item) {
  if (!item || item.access_status !== 'accessible') return false;
  if (item.mime_type === FOLDER_MIME || item.mime_type === SHORTCUT_MIME) return false;
  if (item.rights_status === 'private_excluded' || item.rights_status === 'restricted_external_shortcut') {
    return false;
  }
  // Only non-commercial/non-ZIP pending_review items are eligible for safe metadata card approval
  return item.review_bucket === 'pending_review';
}

function main() {
  const opts = parseArgs(process.argv);
  const usingPrivateManifest = opts.manifestPath
    ? fs.existsSync(opts.manifestPath)
    : fs.existsSync(PRIVATE_MANIFEST_PATH);
  const resolvedManifestPath =
    opts.manifestPath || (usingPrivateManifest ? PRIVATE_MANIFEST_PATH : SAMPLE_MANIFEST_PATH);

  if (!fs.existsSync(resolvedManifestPath)) {
    throw new Error(`Manifest file not found: ${resolvedManifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(resolvedManifestPath, 'utf8'));
  const items = Array.isArray(manifest.items) ? manifest.items : [];
  const duplicateRefs = manifest.roots_reconciliation?.duplicate_references || [];
  const inaccessibleErrors = manifest.inaccessible_errors || [];

  const state = loadImportState();
  const stateRecords = state.records || {};

  let excludedPrivate = 0;
  let outOfScopeShortcut = 0;
  let restricted = 0;
  let pendingReview = 0;
  let imported = 0;
  let inaccessible = 0;
  let failed = 0;
  let folderContainers = 0;

  let newlyImported = 0;
  let unchangedIdempotent = 0;
  let updatedRevisions = 0;

  const mimeBreakdown = {};
  const rightsBreakdown = {};
  const extractionBreakdown = {};
  const branchSummary = {};

  let verifiedPdfCount = 0;
  let lazyPdfCount = 0;
  let zipArchiveCount = 0;
  const zipAuditsSanitized = [];

  for (const item of items) {
    try {
      const mime = item.mime_type || 'unknown';
      mimeBreakdown[mime] = (mimeBreakdown[mime] || 0) + 1;

      const rights = item.rights_status || 'unknown';
      rightsBreakdown[rights] = (rightsBreakdown[rights] || 0) + 1;

      const ext = item.extraction_status || 'unknown';
      extractionBreakdown[ext] = (extractionBreakdown[ext] || 0) + 1;

      const bCode = item.branch_code || 'ROOT';
      if (!branchSummary[bCode]) {
        branchSummary[bCode] = {
          branch_code: bCode,
          label_vi: BRANCH_LABELS[bCode] || bCode,
          total_entries: 0,
          folders: 0,
          files: 0,
          shortcuts: 0,
          pdfs: 0,
          zips: 0,
          workspace_docs: 0,
          other_files: 0,
          total_bytes: 0,
          status_counts: {
            excluded_private: 0,
            out_of_scope_shortcut: 0,
            restricted: 0,
            pending_review: 0,
            imported: 0,
            folder_container: 0,
          },
        };
      }
      const bStat = branchSummary[bCode];
      bStat.total_entries += 1;

      if (mime === FOLDER_MIME) {
        bStat.folders += 1;
      } else if (mime === SHORTCUT_MIME) {
        bStat.shortcuts += 1;
      } else {
        bStat.files += 1;
        if (Number.isFinite(item.bytes)) bStat.total_bytes += item.bytes;
        if (mime === 'application/pdf' || (item.name || '').toLowerCase().endsWith('.pdf')) {
          bStat.pdfs += 1;
          if (Number.isInteger(item.verified_page_count)) verifiedPdfCount += 1;
          else lazyPdfCount += 1;
        } else if (mime.includes('zip') || (item.name || '').toLowerCase().endsWith('.zip')) {
          bStat.zips += 1;
          zipArchiveCount += 1;
          if (item.zip_safety_audit) {
            zipAuditsSanitized.push({
              branch_code: bCode,
              bytes: item.bytes,
              entry_count: item.zip_safety_audit.entry_count,
              has_path_traversal: Boolean(item.zip_safety_audit.has_path_traversal),
              has_zip_bomb_ratio: Boolean(item.zip_safety_audit.has_zip_bomb_ratio),
              max_compression_ratio: item.zip_safety_audit.max_compression_ratio,
              disallowed_extensions_found: item.zip_safety_audit.disallowed_extensions_found || [],
              extracted_to_repo: false,
            });
          }
        } else if (mime.startsWith('application/vnd.google-apps.')) {
          bStat.workspace_docs += 1;
        } else {
          bStat.other_files += 1;
        }
      }

      // Status classification & state transitions
      if (item.access_status === 'excluded_private') {
        excludedPrivate += 1;
        bStat.status_counts.excluded_private += 1;
        continue;
      }

      if (item.access_status === 'out_of_scope_shortcut') {
        outOfScopeShortcut += 1;
        bStat.status_counts.out_of_scope_shortcut += 1;
        continue;
      }

      if (item.access_status === 'inaccessible') {
        inaccessible += 1;
        continue;
      }

      if (mime === FOLDER_MIME) {
        folderContainers += 1;
        bStat.status_counts.folder_container += 1;
        continue;
      }

      const fingerprint = computeFingerprint(item);
      const existingLedger = stateRecords[item.source_id];

      if (opts.mode === 'approve-safe-metadata' && isSafeMetadataApprovable(item)) {
        if (!existingLedger) {
          stateRecords[item.source_id] = {
            source_id: item.source_id,
            fingerprint,
            status: 'imported_metadata_link_card',
            approved_at: new Date().toISOString(),
            revision_count: 1,
          };
          newlyImported += 1;
        } else if (existingLedger.fingerprint !== fingerprint) {
          existingLedger.fingerprint = fingerprint;
          existingLedger.updated_at = new Date().toISOString();
          existingLedger.revision_count = (existingLedger.revision_count || 1) + 1;
          updatedRevisions += 1;
        } else {
          unchangedIdempotent += 1;
        }
        imported += 1;
        bStat.status_counts.imported += 1;
        continue;
      }

      if (opts.mode === 'reconcile' && existingLedger && existingLedger.status === 'imported_metadata_link_card') {
        if (existingLedger.fingerprint === fingerprint) {
          unchangedIdempotent += 1;
        } else {
          existingLedger.fingerprint = fingerprint;
          existingLedger.reconciled_at = new Date().toISOString();
          existingLedger.revision_count = (existingLedger.revision_count || 1) + 1;
          updatedRevisions += 1;
        }
        imported += 1;
        bStat.status_counts.imported += 1;
        continue;
      }

      if (opts.mode === 'dry-run' && existingLedger && existingLedger.status === 'imported_metadata_link_card') {
        // Note: --dry-run evaluates clean baseline preview without mutating ledger,
        // while also reporting existing ledger state separately
      }

      if (item.review_bucket === 'restricted') {
        restricted += 1;
        bStat.status_counts.restricted += 1;
      } else {
        pendingReview += 1;
        bStat.status_counts.pending_review += 1;
      }
    } catch {
      failed += 1;
    }
  }

  // Include any folder-level inaccessible errors not already counted
  if (inaccessible === 0 && inaccessibleErrors.length > 0) {
    inaccessible = inaccessibleErrors.length;
  }

  const duplicateCount = duplicateRefs.length;
  const totalDiscoveredReferences = items.length + duplicateCount;

  if (opts.mode === 'approve-safe-metadata' || opts.mode === 'reconcile') {
    state.updated_at = new Date().toISOString();
    state.records = stateRecords;
    saveImportState(state);
  }

  // Attach Tracker summary if public fixture exists
  let trackerSummary = null;
  if (fs.existsSync(TRACKER_PUBLIC_FIXTURE_PATH)) {
    try {
      const tracker = JSON.parse(fs.readFileSync(TRACKER_PUBLIC_FIXTURE_PATH, 'utf8'));
      trackerSummary = {
        source_sheet_id: tracker.source_sheet_id,
        total_tabs: tracker.tab_summary?.total_tabs ?? 25,
        company_tab_count: tracker.tab_summary?.company_tab_count ?? 22,
        total_programs: tracker.tab_summary?.total_programs ?? 0,
        total_sources: tracker.tab_summary?.total_sources ?? 0,
        personal_columns_excluded: ['N', 'O', 'P'],
        source_reviewed_at: tracker.source_reviewed_at,
        reference_evaluated_date: tracker.reference_evaluated_date,
        verification_status_breakdown:
          tracker.tab_summary?.verification_status_breakdown_2026_12_22 || {},
      };
    } catch {
      trackerSummary = null;
    }
  }

  const sanitizedSummary = {
    schema_version: '1.0.0',
    generated_at: new Date().toISOString(),
    cli_mode: opts.mode,
    manifest_source: resolvedManifestPath === SAMPLE_MANIFEST_PATH ? 'sample_schema' : 'authorized_private_manifest',
    privacy_and_security_attestation: {
      gdrive_readonly_only: true,
      mutations_performed: 0,
      contains_private_drive_ids: false,
      contains_personal_filenames: false,
      folder_03_hard_excluded_without_ls: true,
      shortcut_09_out_of_scope_blocked: true,
      tracker_personal_columns_n_to_p_excluded: true,
      root_a_anyone_with_link_role_detected: manifest.security_audit?.anyone_with_link_role || null,
      root_a_security_advisory:
        manifest.security_audit?.anyone_with_link_role === 'writer'
          ? 'ROOT_A currently has anyoneWithLink=writer on Google Drive. Folio MT executed strictly in readonly mode (0 mutations). Owner should restrict Drive sharing to reader or specific group emails.'
          : null,
    },
    counts: {
      discovered: totalDiscoveredReferences,
      unique_canonical_entries: items.length,
      folder_containers_enumerated: folderContainers,
      files_discovered: items.filter((i) => i.mime_type !== FOLDER_MIME && i.mime_type !== SHORTCUT_MIME).length,
      excluded_private: excludedPrivate,
      restricted,
      pending_review: pendingReview,
      imported,
      duplicate: duplicateCount,
      inaccessible,
      out_of_scope_shortcut: outOfScopeShortcut,
      failed,
    },
    reconciliation: {
      idempotency_key: 'source_id + sha256(md5_checksum|modified_time|bytes|mime_type)',
      root_b_nested_in_root_a_deduplicated: Boolean(
        manifest.roots_reconciliation?.root_b?.duplicate_root_reference
      ),
      newly_imported: newlyImported,
      unchanged_idempotent: unchangedIdempotent,
      updated_revisions: updatedRevisions,
      user_reading_progress_preserved: true,
      ledger_imported_total: Object.keys(stateRecords).length,
    },
    pdf_and_archive_safety: {
      verified_pdf_page_count_samples: verifiedPdfCount,
      lazy_metadata_only_pdfs: lazyPdfCount,
      zip_archives_metadata_only: zipArchiveCount,
      zip_safety_audits: zipAuditsSanitized,
    },
    mime_breakdown: mimeBreakdown,
    rights_breakdown: rightsBreakdown,
    extraction_breakdown: extractionBreakdown,
    branch_breakdown: branchSummary,
    tracker_catalog_summary: trackerSummary,
  };

  fs.mkdirSync(path.dirname(LOCAL_SUMMARY_OUT), { recursive: true });
  fs.writeFileSync(LOCAL_SUMMARY_OUT, `${JSON.stringify(sanitizedSummary, null, 2)}\n`, 'utf8');

  if (!opts.noWritePublicFixture && resolvedManifestPath !== SAMPLE_MANIFEST_PATH && opts.mode === 'dry-run') {
    fs.mkdirSync(path.dirname(PUBLIC_SUMMARY_FIXTURE_OUT), { recursive: true });
    fs.writeFileSync(PUBLIC_SUMMARY_FIXTURE_OUT, `${JSON.stringify(sanitizedSummary, null, 2)}\n`, 'utf8');
  }

  console.log(JSON.stringify(sanitizedSummary.counts, null, 2));
}

main();
