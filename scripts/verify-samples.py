#!/usr/bin/env python3
"""
Folio MT — ZIP Archive Safety & Small Representative PDF Page-Count Verifier (Spec 2.1.8 Step C)

1. For ZIP archives recorded in `.local-data/manifests/drive-manifest.private.json`:
   Downloads small/representative ZIPs ONLY into gitignored `.local-data/raw/zip-inspect/`
   (never extracts any files!) and inspects `zipfile.ZipFile.infolist()` to check:
     - Path traversal (`..` segments, absolute paths, drive letters)
     - Zip bomb ratios (`uncompressed / compressed > 100` or total > 1 GB)
     - Disallowed executable/macro extensions (`.exe`, `.bat`, `.cmd`, `.vbs`, `.ps1`, `.msi`,
       `.scr`, `.dll`, `.com`, `.docm`, `.xlsm`, `.pptm`)
   Updates `zip_safety_audit` on the manifest item while keeping `extraction_status = "archive_metadata_only"`.

2. For 2 small representative non-private PDFs (< 1.5 MB each, from branch `00` or `01`):
   Downloads ONLY into gitignored `.local-data/raw/pdf-samples/`, verifies `%PDF-1.x` header
   and extracts exact page count via PDF `/Type /Pages` `/Count` object scan (zero full-text copy),
   updating `verified_page_count` on those 2 verified items while keeping all unverified/large PDFs
   honestly at `verified_page_count = null`.
"""

from __future__ import annotations

import json
import random
import re
import subprocess
import sys
import time
import zipfile
from pathlib import Path, PurePosixPath
from typing import Any

MANIFEST_JSON = Path(".local-data/manifests/drive-manifest.private.json")
MANIFEST_CSV = Path(".local-data/manifests/drive-manifest.private.csv")
ZIP_STAGE_DIR = Path(".local-data/raw/zip-inspect")
PDF_STAGE_DIR = Path(".local-data/raw/pdf-samples")

DISALLOWED_EXTENSIONS = {
    ".exe",
    ".bat",
    ".cmd",
    ".vbs",
    ".vbe",
    ".js",
    ".jse",
    ".wsf",
    ".wsh",
    ".ps1",
    ".msi",
    ".msp",
    ".scr",
    ".dll",
    ".com",
    ".pif",
    ".hta",
    ".jar",
    ".docm",
    ".dotm",
    ".xlsm",
    ".xltm",
    ".xlam",
    ".pptm",
    ".potm",
    ".ppam",
}

MAX_ZIP_DOWNLOAD_BYTES = 80 * 1024 * 1024  # 80 MB safety cap for local inspection download
MAX_PDF_SAMPLE_BYTES = 1_500_000           # 1.5 MB cap for small PDF header/page-count verification


def gdrive_download(file_id: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        return
    cmd = ["gdrive", "readonly", "download", file_id, "--out", str(dest)]
    delays = [4.0, 8.0, 15.0, 25.0, 35.0, 45.0]
    for attempt in range(len(delays) + 1):
        res = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            shell=(sys.platform == "win32"),
        )
        if res.returncode == 0 and dest.exists() and dest.stat().st_size > 0:
            return
        err = (res.stderr or "") + (res.stdout or "")
        if any(k in err for k in ("RATE_LIMIT_EXCEEDED", "rateLimitExceeded", "Quota exceeded", "429", "503")) and attempt < len(delays):
            wait_s = delays[attempt] + random.uniform(0.2, 1.5)
            print(f"[rate-limit] download backoff {wait_s:.1f}s (attempt {attempt + 1})...", file=sys.stderr)
            time.sleep(wait_s)
            continue
        raise RuntimeError(f"gdrive download failed: {err[:400]}")


def audit_zip_infolist(zip_path: Path) -> dict[str, Any]:
    has_traversal = False
    disallowed_found: set[str] = set()
    ext_counts: dict[str, int] = {}
    total_uncompressed = 0
    total_compressed = 0
    max_ratio = 0.0
    file_entries = 0

    with zipfile.ZipFile(zip_path, "r") as zf:
        infos = zf.infolist()
        for info in infos:
            raw_name = info.filename.replace("\\", "/")
            parts = PurePosixPath(raw_name).parts
            if raw_name.startswith("/") or ".." in parts or re.match(r"^[A-Za-z]:", raw_name):
                has_traversal = True
            if info.is_dir():
                continue
            file_entries += 1
            ext = Path(raw_name).suffix.lower() or "(no_ext)"
            ext_counts[ext] = ext_counts.get(ext, 0) + 1
            if ext in DISALLOWED_EXTENSIONS:
                disallowed_found.add(ext)

            total_uncompressed += info.file_size
            total_compressed += max(info.compress_size, 1)
            if info.compress_size > 0:
                ratio = info.file_size / info.compress_size
                if ratio > max_ratio:
                    max_ratio = ratio

    has_bomb = max_ratio > 100.0 or total_uncompressed > 1024 * 1024 * 1024
    return {
        "inspected_infolist_only": True,
        "extracted_to_repo": False,
        "entry_count": file_entries,
        "total_uncompressed_bytes": total_uncompressed,
        "total_compressed_bytes": total_compressed,
        "max_compression_ratio": round(max_ratio, 2),
        "has_path_traversal": has_traversal,
        "has_zip_bomb_ratio": has_bomb,
        "disallowed_extensions_found": sorted(disallowed_found),
        "extension_breakdown": ext_counts,
    }


def scan_pdf_exact_page_count(pdf_path: Path) -> tuple[str, int | None]:
    raw = pdf_path.read_bytes()
    header_match = re.match(rb"%PDF-(\d\.\d)", raw[:32])
    if not header_match:
        return "invalid_header", None
    pdf_version = header_match.group(1).decode("ascii")

    # Parse /Type /Pages dictionaries and take the root Pages node /Count (largest /Count across /Type /Pages objects)
    pages_dicts = re.findall(rb"<<[^>]*?/Type\s*/Pages\b[^>]*?>>", raw, flags=re.DOTALL)
    counts: list[int] = []
    for d in pages_dicts:
        # Exclude /Type /Page (already guarded by \b after /Pages)
        m = re.search(rb"/Count\s+(\d+)\b", d)
        if m:
            counts.append(int(m.group(1)))

    if counts:
        return f"PDF-{pdf_version}", max(counts)

    # Fallback: count leaf `/Type /Page\b` objects if root `/Pages` is inside an object stream
    leaf_pages = re.findall(rb"/Type\s*/Page\b(?!s)", raw)
    if leaf_pages:
        return f"PDF-{pdf_version}", len(leaf_pages)

    return f"PDF-{pdf_version}", None


def to_csv_val(val: Any) -> str:
    if val is None:
        return ""
    s = str(val)
    if any(ch in s for ch in ('"', ",", "\r", "\n")):
        return '"' + s.replace('"', '""') + '"'
    return s


def main() -> None:
    if not MANIFEST_JSON.exists():
        raise SystemExit(f"Manifest not found: {MANIFEST_JSON}")

    manifest = json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))
    items: list[dict[str, Any]] = manifest.get("items", [])

    # 1. Inspect ZIP files within safe download size
    zip_items = [
        it
        for it in items
        if it.get("access_status") == "accessible"
        and (
            "zip" in (it.get("mime_type") or "").lower()
            or (it.get("name") or "").lower().endswith(".zip")
        )
    ]

    zip_audited = 0
    for zit in zip_items:
        size_b = zit.get("bytes") or 0
        if 0 < size_b <= MAX_ZIP_DOWNLOAD_BYTES:
            dest = ZIP_STAGE_DIR / f"{zit['source_id']}.zip"
            gdrive_download(zit["source_id"], dest)
            zit["zip_safety_audit"] = audit_zip_infolist(dest)
            zip_audited += 1
        else:
            zit["zip_safety_audit"] = {
                "inspected_infolist_only": False,
                "extracted_to_repo": False,
                "skipped_download_reason": f"Size {size_b} exceeds local inspection threshold; recorded Drive metadata only.",
            }

    # 2. Verify 2 small representative non-private PDFs from branch 00 or 01
    pdf_candidates = [
        it
        for it in items
        if it.get("access_status") == "accessible"
        and it.get("branch_code") in ("00", "01")
        and it.get("mime_type") == "application/pdf"
        and isinstance(it.get("bytes"), (int, float))
        and 0 < it["bytes"] <= MAX_PDF_SAMPLE_BYTES
    ]
    pdf_candidates.sort(key=lambda x: x["bytes"])
    selected_pdfs = pdf_candidates[:2]

    pdf_verified_results = []
    for pit in selected_pdfs:
        dest = PDF_STAGE_DIR / f"{pit['source_id']}.pdf"
        gdrive_download(pit["source_id"], dest)
        version, page_count = scan_pdf_exact_page_count(dest)
        if page_count is not None:
            pit["verified_page_count"] = page_count
            pit["extraction_status"] = "metadata_and_verified_pdf_header"
        pdf_verified_results.append(
            {
                "branch_code": pit["branch_code"],
                "bytes": pit["bytes"],
                "pdf_header": version,
                "filename_page_hint": pit.get("filename_page_hint"),
                "verified_page_count": page_count,
            }
        )

    MANIFEST_JSON.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Re-sync CSV so verified_page_count is consistent between JSON and CSV manifests
    csv_headers = [
        "source_id",
        "branch_code",
        "root_origin",
        "depth",
        "name",
        "virtual_path",
        "parent_id",
        "mime_type",
        "bytes",
        "md5_checksum",
        "modified_time",
        "access_status",
        "rights_status",
        "visibility",
        "extraction_status",
        "review_bucket",
        "roadmap_round",
        "filename_page_hint",
        "verified_page_count",
        "duplicate_root_reference",
        "duplicate_of",
    ]
    csv_lines = [",".join(csv_headers)]
    for it in items:
        csv_lines.append(",".join(to_csv_val(it.get(h)) for h in csv_headers))
    MANIFEST_CSV.write_text("\n".join(csv_lines) + "\n", encoding="utf-8")

    print(
        json.dumps(
            {
                "ok": True,
                "zip_total_found": len(zip_items),
                "zip_infolist_audited": zip_audited,
                "pdf_samples_verified": pdf_verified_results,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
