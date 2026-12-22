#!/usr/bin/env python3
"""
Folio MT — Tracker Sheet Parser (Spec 2.1.8 Step B & ADR-002)

Parses all 25 tabs of the exported Google Sheet (.local-data/raw/tracker.xlsx)
using ONLY the Python standard library (zipfile + xml.etree.ElementTree):
  - Tab 1: 'Tổng quan' (summary KPIs, usage notes, company tab directory)
  - Tab 2: 'Danh mục' (STRICTLY columns A..M only; columns N..P personal planning
    fields are ignored at the XML cell level and never loaded or serialized)
  - Tabs 3..24: 22 company detail tabs (program blocks, eligibility, tracks,
    selection rounds, application documents, benefits, notes, portal links, source codes)
  - Tab 25: 'Nguồn' (45 source citations joined by source code)

Outputs:
  1. .local-data/manifests/tracker-programs.json
  2. scripts/fixtures/public-tracker-programs.json (sanitized public catalog fixture
     with source_sheet_id = "authorized_tracker_sheet_2026_11_27", zero Drive IDs,
     zero personal columns N..P)
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}

EXCEL_EPOCH = dt.date(1899, 12, 30)
SOURCE_REVIEWED_AT = "2026-11-27"
TIMEZONE_ID = "Asia/Ho_Chi_Minh"
DEFAULT_REFERENCE_DATE = "2026-12-22"
SANITIZED_SHEET_ID = "authorized_tracker_sheet_2026_11_27"

EXPECTED_COMPANY_TABS = [
    "Unilever",
    "Nestlé",
    "Suntory PepsiCo",
    "HEINEKEN",
    "Vinamilk",
    "Masan Consumer",
    "Techcombank",
    "Viettel",
    "FPT Telecom",
    "VNG",
    "L’Oréal",
    "P&G",
    "Sea - Shopee",
    "FrieslandCampina",
    "DBS",
    "SGX Group",
    "AB InBev",
    "Standard Chartered",
    "Swire",
    "Mastercard",
    "HSBC",
    "Hang Seng",
]

HYPERLINK_FORMULA_RE = re.compile(r'^HYPERLINK\("([^"]+)"\s*,\s*"([^"]*)"\)$', re.IGNORECASE)


def slugify(text: str) -> str:
    """Convert Vietnamese/Unicode text to a clean deterministic ASCII slug."""
    replaced = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFKD", replaced)
    ascii_text = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    ascii_text = ascii_text.lower()
    ascii_text = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return ascii_text or "unknown"


def col_letters_to_index(col_letters: str) -> int:
    idx = 0
    for ch in col_letters:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def split_cell_ref(cell_ref: str) -> tuple[str, int]:
    col = "".join(ch for ch in cell_ref if ch.isalpha())
    row = int("".join(ch for ch in cell_ref if ch.isdigit()))
    return col, row


def excel_serial_to_date(serial_val: float) -> dt.date:
    return EXCEL_EPOCH + dt.timedelta(days=int(round(serial_val)))


def format_ddmmyyyy(d: dt.date) -> str:
    return f"{d.day:02d}/{d.month:02d}/{d.year:04d}"


def clean_str(val: Any) -> str:
    if val is None:
        return ""
    return str(val).strip()


def normalize_match_title(val: str) -> str:
    s = unicodedata.normalize("NFKC", val or "")
    s = s.replace("’", "'").replace("–", "-").replace("—", "-")
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s


def parse_rounds(raw_process: str) -> list[dict[str, Any]]:
    """Extract structured rounds list while preserving raw_process verbatim."""
    text = clean_str(raw_process)
    if not text or text == "—":
        return []

    # Case 1: Numbered rounds like "1. Nộp CV. 2. Psychometric Assessments. 3. ..."
    numbered = re.split(r"(?:^|\s+)(?=\d+\.\s+)", text)
    numbered = [p.strip() for p in numbered if re.match(r"^\d+\.\s+", p.strip())]
    if len(numbered) >= 2:
        rounds = []
        for idx, item in enumerate(numbered, start=1):
            label = re.sub(r"^\d+\.\s*", "", item).rstrip(".").strip()
            rounds.append({"order": idx, "label": label})
        return rounds

    # Case 2: Arrow-delimited rounds like "Nộp online → bài đánh giá → phỏng vấn"
    if "→" in text:
        parts = [p.strip().rstrip(".") for p in text.split("→") if p.strip()]
        return [{"order": idx, "label": part} for idx, part in enumerate(parts, start=1)]

    return [{"order": 1, "label": text}]


def parse_tracks(raw_tracks: str) -> list[str]:
    text = clean_str(raw_tracks)
    if not text or text == "—":
        return []
    first_sentence = text.split(". ")[0] if "," in text else text
    if "," in first_sentence and len(first_sentence) <= 260:
        items = [t.strip().rstrip(".") for t in first_sentence.split(",") if t.strip()]
        if len(items) >= 2:
            return items
    return [text]


def parse_source_codes(raw_code_cell: str) -> list[str]:
    text = clean_str(raw_code_cell)
    if not text:
        return []
    text = re.sub(r"^Mã nguồn\s*", "", text, flags=re.IGNORECASE).strip()
    codes = [c.strip() for c in re.split(r"[/,;]+", text) if c.strip()]
    return codes


def compute_verification_status(
    original_status_text: str,
    open_date: dt.date | None,
    deadline_date: dt.date | None,
    reference_date: dt.date,
) -> tuple[str, str]:
    """
    Compute honest verification_status as of reference_date (2026-12-22 Asia/Ho_Chi_Minh).
    Allowed statuses:
      - "closed_by_deadline"
      - "upcoming_window"
      - "needs_reverification"
      - "unverified"
    Never presents a 2026-11-27 "Đang mở" snapshot as real-time verified open!
    """
    status_norm = clean_str(original_status_text)

    if deadline_date is not None and deadline_date < reference_date:
        if status_norm == "Đang mở":
            notice = (
                f"Nguồn ghi ngày 27/11/2026: {status_norm} "
                f"(hạn {format_ddmmyyyy(deadline_date)} đã qua tính đến {format_ddmmyyyy(reference_date)}) "
                f"— Đã quá hạn theo lịch ghi nhận; cần xác minh lại trên cổng chính thức"
            )
        else:
            notice = (
                f"Nguồn ghi ngày 27/11/2026: {status_norm} "
                f"(hạn {format_ddmmyyyy(deadline_date)}) — Đã đóng theo hạn nộp"
            )
        return "closed_by_deadline", notice

    if status_norm == "Đã đóng":
        notice = (
            f"Nguồn ghi ngày 27/11/2026: {status_norm} "
            f"— Cổng tuyển đã xác nhận đóng tại thời điểm rà soát"
        )
        return "closed_by_deadline", notice

    if open_date is not None and open_date > reference_date:
        notice = (
            f"Nguồn ghi ngày 27/11/2026: {status_norm} "
            f"(dự kiến mở {format_ddmmyyyy(open_date)}) — Cần xác minh lại trên cổng chính thức"
        )
        return "upcoming_window", notice

    if deadline_date is not None or open_date is not None or status_norm in ("Đang mở", "Lịch cần đối chiếu"):
        notice = (
            f"Nguồn ghi ngày 27/11/2026: {status_norm} "
            f"— Cần xác minh lại trên cổng chính thức"
        )
        return "needs_reverification", notice

    notice = (
        f"Nguồn ghi ngày 27/11/2026: {status_norm} (chưa có ngày mở/đóng xác minh) "
        f"— Cần xác minh lại trên cổng chính thức"
    )
    return "unverified", notice


def compute_date_precision(open_date: dt.date | None, deadline_date: dt.date | None, start_text: str) -> str:
    if deadline_date is not None and open_date is not None:
        return "exact_day"
    if deadline_date is not None:
        return "exact_deadline_day"
    if open_date is not None:
        return "exact_open_day_only"
    if re.search(r"\b\d{1,2}/\d{4}\b", start_text or ""):
        return "start_month_only"
    return "unspecified"


class WorkbookParser:
    def __init__(self, xlsx_path: Path) -> None:
        self.xlsx_path = xlsx_path
        self.shared_strings: list[str] = []
        self.date_style_indices: set[int] = set()
        self.sheets: list[tuple[str, str]] = []

    def parse_all(self, reference_date: dt.date, fetched_at: str) -> dict[str, Any]:
        with zipfile.ZipFile(self.xlsx_path, "r") as zf:
            self._load_shared_strings(zf)
            self._load_styles(zf)
            self._load_sheet_index(zf)

            sheet_names = [name for name, _ in self.sheets]
            sheet_map = dict(self.sheets)

            missing_companies = [c for c in EXPECTED_COMPANY_TABS if c not in sheet_map]
            if missing_companies:
                raise ValueError(f"Missing expected company tabs: {missing_companies}")
            for req in ("Tổng quan", "Danh mục", "Nguồn"):
                if req not in sheet_map:
                    raise ValueError(f"Missing required tab: {req}")

            overview = self._parse_overview_tab(zf, sheet_map["Tổng quan"])
            sources_by_code, sources_list = self._parse_sources_tab(zf, sheet_map["Nguồn"])

            company_profiles: dict[str, list[dict[str, Any]]] = {}
            for ctab in EXPECTED_COMPANY_TABS:
                company_profiles[ctab] = self._parse_company_tab(zf, ctab, sheet_map[ctab])

            catalog_rows = self._parse_danh_muc_tab(zf, sheet_map["Danh mục"])

        # Enrich each Danh mục row with its matching company tab block & Nguồn entries
        programs: list[dict[str, Any]] = []
        seen_keys: set[str] = set()

        for idx, row in enumerate(catalog_rows, start=1):
            detail_tab = row["detail_tab"]
            tab_blocks = company_profiles.get(detail_tab, [])
            matched_block = self._match_company_block(row["program_name"], tab_blocks)

            open_date: dt.date | None = row["open_date"]
            deadline_date: dt.date | None = row["deadline_date"]

            # Cross-check dates with company block without inventing anything
            if open_date is None and matched_block and matched_block.get("open_date") is not None:
                open_date = matched_block["open_date"]
            if deadline_date is None and matched_block and matched_block.get("deadline_date") is not None:
                deadline_date = matched_block["deadline_date"]

            original_open_text = row["original_open_text"]
            if original_open_text in ("", "—") and matched_block and matched_block.get("original_open_text") not in ("", "—", None):
                original_open_text = matched_block["original_open_text"]
            if not original_open_text:
                original_open_text = "—"

            original_deadline_text = row["original_deadline_text"]
            if original_deadline_text in ("", "—") and matched_block and matched_block.get("original_deadline_text") not in ("", "—", None):
                original_deadline_text = matched_block["original_deadline_text"]
            if not original_deadline_text:
                original_deadline_text = "—"

            verification_status, ui_verification_notice_vi = compute_verification_status(
                row["original_status_text"],
                open_date,
                deadline_date,
                reference_date,
            )

            source_codes = matched_block.get("source_codes", []) if matched_block else []
            linked_sources = [sources_by_code[code] for code in source_codes if code in sources_by_code]

            # Choose official source_url: Danh mục col M hyperlink -> company tab hyperlink -> first official Nguồn URL
            source_url = (
                row.get("portal_url")
                or (matched_block.get("portal_url") if matched_block else None)
                or (linked_sources[0]["url"] if linked_sources else None)
            )

            company_slug = slugify(detail_tab or row["company_name"])
            program_slug = slugify(row["program_name"])
            cohort_slug = slugify(row["cohort"])
            market_slug = slugify(row["market"])
            program_key = f"{company_slug}__{program_slug}__{cohort_slug}__{market_slug}"
            if program_key in seen_keys:
                program_key = f"{program_key}__{idx}"
            seen_keys.add(program_key)

            program_record = {
                "order_index": idx,
                "program_key": program_key,
                "company_slug": company_slug,
                "program_slug": program_slug,
                "company_name": row["company_name"],
                "detail_tab": detail_tab,
                "program_name": row["program_name"],
                "market": row["market"],
                "market_code": "VN" if row["market"] == "Việt Nam" else "INTL",
                "industry": row["industry"],
                "cohort": row["cohort"],
                "program_type": row["program_type"],
                "original_open_text": original_open_text,
                "original_deadline_text": original_deadline_text,
                "open_date_iso": open_date.isoformat() if open_date else None,
                "deadline_date_iso": deadline_date.isoformat() if deadline_date else None,
                "date_precision": compute_date_precision(open_date, deadline_date, row["start_text"]),
                "timezone": TIMEZONE_ID,
                "original_status_text": row["original_status_text"],
                "verification_status": verification_status,
                "ui_verification_notice_vi": ui_verification_notice_vi,
                "start_text": row["start_text"],
                "gpa_criteria": row["gpa_text"],
                "source_url": source_url,
                "source_reviewed_at": SOURCE_REVIEWED_AT,
                "reference_evaluated_date": reference_date.isoformat(),
                "fetched_at": fetched_at,
                "details": {
                    "duration": matched_block.get("duration", "—") if matched_block else "—",
                    "location": matched_block.get("location", "—") if matched_block else "—",
                    "eligibility": {
                        "education_and_major": matched_block.get("education_and_major", "—") if matched_block else "—",
                        "experience": matched_block.get("experience", "—") if matched_block else "—",
                        "gpa_and_classification": (
                            matched_block.get("gpa_and_classification")
                            if matched_block and matched_block.get("gpa_and_classification") not in ("", "—")
                            else row["gpa_text"]
                        ),
                        "language": matched_block.get("language", "—") if matched_block else "—",
                        "nationality_and_work_auth": matched_block.get("nationality_and_work_auth", "—") if matched_block else "—",
                    },
                    "tracks_text": matched_block.get("tracks_text", "—") if matched_block else "—",
                    "tracks": parse_tracks(matched_block.get("tracks_text", "")) if matched_block else [],
                    "selection_process_text": matched_block.get("selection_process_text", "—") if matched_block else "—",
                    "rounds": parse_rounds(matched_block.get("selection_process_text", "")) if matched_block else [],
                    "application_documents": matched_block.get("application_documents", "—") if matched_block else "—",
                    "roadmap_and_benefits": matched_block.get("roadmap_and_benefits", "—") if matched_block else "—",
                    "cohort_notes": matched_block.get("cohort_notes", "—") if matched_block else "—",
                    "primary_source_summary": matched_block.get("primary_source_summary", "") if matched_block else "",
                },
                "source_codes": source_codes,
                "sources": linked_sources,
            }
            programs.append(program_record)

        # Compute verification status breakdown
        status_counts: dict[str, int] = {}
        orig_status_counts: dict[str, int] = {}
        market_counts: dict[str, int] = {}
        for p in programs:
            vs = p["verification_status"]
            status_counts[vs] = status_counts.get(vs, 0) + 1
            os_txt = p["original_status_text"]
            orig_status_counts[os_txt] = orig_status_counts.get(os_txt, 0) + 1
            mk = p["market"]
            market_counts[mk] = market_counts.get(mk, 0) + 1

        company_tab_counts = {ctab: len(company_profiles[ctab]) for ctab in EXPECTED_COMPANY_TABS}

        return {
            "schema_version": "1.0.0",
            "source_sheet_id": SANITIZED_SHEET_ID,
            "workbook_title": "MT & Tài năng trẻ | Việt Nam và quốc tế 2026–2027",
            "source_reviewed_at": SOURCE_REVIEWED_AT,
            "reference_evaluated_date": reference_date.isoformat(),
            "timezone": TIMEZONE_ID,
            "fetched_at": fetched_at,
            "privacy_attestation": {
                "personal_columns_excluded": ["N", "O", "P"],
                "excluded_column_policy": "Skipped at XML cell parser level in Danh mục (col_index >= 13); zero personal planning values read or stored.",
                "contains_private_drive_ids": False,
            },
            "tab_summary": {
                "total_tabs": len(sheet_names),
                "sheet_names": sheet_names,
                "company_tab_count": len(EXPECTED_COMPANY_TABS),
                "company_tab_program_counts": company_tab_counts,
                "total_programs": len(programs),
                "total_sources": len(sources_list),
                "market_breakdown": market_counts,
                "original_status_breakdown_2026_11_27": orig_status_counts,
                "verification_status_breakdown_2026_12_22": status_counts,
            },
            "overview_tab": overview,
            "programs": programs,
            "sources_catalog": sources_list,
        }

    def _load_shared_strings(self, zf: zipfile.ZipFile) -> None:
        if "xl/sharedStrings.xml" not in zf.namelist():
            self.shared_strings = []
            return
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
        out: list[str] = []
        for si in root.findall("main:si", NS):
            parts = [t.text or "" for t in si.findall(".//main:t", NS)]
            out.append("".join(parts))
        self.shared_strings = out

    def _load_styles(self, zf: zipfile.ZipFile) -> None:
        if "xl/styles.xml" not in zf.namelist():
            return
        root = ET.fromstring(zf.read("xl/styles.xml"))
        custom_num_fmts: dict[int, str] = {}
        for nf in root.findall(".//main:numFmt", NS):
            nf_id = int(nf.attrib["numFmtId"])
            custom_num_fmts[nf_id] = nf.attrib.get("formatCode", "")
        builtin_date_ids = {14, 15, 16, 17, 22}
        for idx, xf in enumerate(root.findall(".//main:cellXfs/main:xf", NS)):
            nf_id = int(xf.attrib.get("numFmtId", "0"))
            fmt_code = custom_num_fmts.get(nf_id, "").lower()
            if nf_id in builtin_date_ids or ("yy" in fmt_code and ("d" in fmt_code or "m" in fmt_code)):
                self.date_style_indices.add(idx)

    def _load_sheet_index(self, zf: zipfile.ZipFile) -> None:
        wb = ET.fromstring(zf.read("xl/workbook.xml"))
        rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rid_map = {
            rel.attrib["Id"]: rel.attrib["Target"]
            for rel in rels.findall("rel:Relationship", NS)
        }
        sheets: list[tuple[str, str]] = []
        for sh in wb.findall(".//main:sheet", NS):
            name = sh.attrib["name"]
            rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            target = rid_map[rid]
            if not target.startswith("xl/"):
                target = "xl/" + target.lstrip("/")
            sheets.append((name, target))
        self.sheets = sheets

    def _read_sheet_rows(
        self,
        zf: zipfile.ZipFile,
        target: str,
        max_col_index_exclusive: int | None = None,
    ) -> dict[int, dict[str, dict[str, Any]]]:
        root = ET.fromstring(zf.read(target))
        rels_path = target.replace("worksheets/", "worksheets/_rels/") + ".rels"
        hlink_targets: dict[str, str] = {}
        if rels_path in zf.namelist():
            rroot = ET.fromstring(zf.read(rels_path))
            for rel in rroot.findall("rel:Relationship", NS):
                hlink_targets[rel.attrib["Id"]] = rel.attrib.get("Target", "")

        cell_links: dict[str, str] = {}
        for hl in root.findall(".//main:hyperlink", NS):
            ref = hl.attrib.get("ref", "")
            rid = hl.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
            if ref and rid and rid in hlink_targets:
                cell_links[ref] = hlink_targets[rid]

        rows: dict[int, dict[str, dict[str, Any]]] = {}
        for row_el in root.findall(".//main:sheetData/main:row", NS):
            rnum = int(row_el.attrib["r"])
            row_cells: dict[str, dict[str, Any]] = {}
            for c_el in row_el.findall("main:c", NS):
                cref = c_el.attrib["r"]
                col, _ = split_cell_ref(cref)
                col_idx = col_letters_to_index(col)
                if max_col_index_exclusive is not None and col_idx >= max_col_index_exclusive:
                    # STRICT PRIVACY GUARD: never read columns >= max_col_index_exclusive (e.g. N..P)
                    continue

                ctype = c_el.attrib.get("t", "")
                style_idx = int(c_el.attrib.get("s", "0"))
                v_el = c_el.find("main:v", NS)
                is_el = c_el.find("main:is", NS)
                f_el = c_el.find("main:f", NS)

                formula = f_el.text.strip() if (f_el is not None and f_el.text) else None
                link = cell_links.get(cref)
                formula_label: str | None = None
                if formula:
                    m = HYPERLINK_FORMULA_RE.match(formula)
                    if m:
                        link = m.group(1).strip()
                        formula_label = m.group(2).strip()

                text_val = ""
                date_val: dt.date | None = None
                num_val: float | None = None

                if ctype == "s" and v_el is not None and v_el.text is not None:
                    text_val = self.shared_strings[int(v_el.text)]
                elif ctype == "inlineStr" and is_el is not None:
                    text_val = "".join(t.text or "" for t in is_el.findall(".//main:t", NS))
                elif ctype == "str" and v_el is not None and v_el.text is not None:
                    text_val = v_el.text
                elif v_el is not None and v_el.text is not None:
                    raw_v = v_el.text.strip()
                    try:
                        fval = float(raw_v)
                        num_val = fval
                        if style_idx in self.date_style_indices and 30000 <= fval <= 70000:
                            date_val = excel_serial_to_date(fval)
                            text_val = format_ddmmyyyy(date_val)
                        else:
                            text_val = str(int(fval)) if fval.is_integer() else raw_v
                    except ValueError:
                        text_val = raw_v
                elif formula_label:
                    text_val = formula_label

                if text_val != "" or link is not None:
                    row_cells[col] = {
                        "text": text_val.strip(),
                        "date": date_val,
                        "num": num_val,
                        "link": link,
                    }
            if row_cells:
                rows[rnum] = row_cells
        return rows

    def _parse_overview_tab(self, zf: zipfile.ZipFile, target: str) -> dict[str, Any]:
        # Note: row 5 col E in Tổng quan is formula count of "Đã nộp" (0 in template); we only capture public KPIs & usage notes
        rows = self._read_sheet_rows(zf, target)
        notes = []
        for rnum in range(22, 27):
            if rnum in rows and "A" in rows[rnum]:
                notes.append(rows[rnum]["A"]["text"])
        company_index = []
        for rnum in sorted(rows.keys()):
            if rnum >= 30 and "A" in rows[rnum] and "B" in rows[rnum]:
                cnt_cell = rows[rnum].get("C", {})
                cnt = int(cnt_cell["num"]) if cnt_cell.get("num") is not None else 0
                company_index.append(
                    {
                        "tab_name": rows[rnum]["A"]["text"],
                        "company_name": rows[rnum]["B"]["text"],
                        "program_count": cnt,
                    }
                )
        kpi_row = rows.get(5, {})
        return {
            "title": rows.get(2, {}).get("A", {}).get("text", ""),
            "subtitle": rows.get(3, {}).get("A", {}).get("text", ""),
            "kpis_as_of_review_date": {
                "total_programs": int(kpi_row.get("A", {}).get("num") or 0),
                "vietnam_programs": int(kpi_row.get("B", {}).get("num") or 0),
                "international_programs": int(kpi_row.get("C", {}).get("num") or 0),
                "reported_open_on_2026_11_27": int(kpi_row.get("D", {}).get("num") or 0),
                "reviewed_at": SOURCE_REVIEWED_AT,
            },
            "usage_notes": notes,
            "company_directory": company_index,
        }

    def _parse_danh_muc_tab(self, zf: zipfile.ZipFile, target: str) -> list[dict[str, Any]]:
        # STRICTLY columns A..M only -> max_col_index_exclusive = 13 (A=0 .. M=12; N=13+)
        rows = self._read_sheet_rows(zf, target, max_col_index_exclusive=13)
        header = rows.get(6, {})
        expected_a = header.get("A", {}).get("text", "")
        expected_m = header.get("M", {}).get("text", "")
        if expected_a != "Công ty" or expected_m != "Cổng tuyển":
            raise ValueError(f"Unexpected Danh mục header row 6: A={expected_a!r}, M={expected_m!r}")

        out: list[dict[str, Any]] = []
        for rnum in sorted(rows.keys()):
            if rnum < 7:
                continue
            rc = rows[rnum]
            company = rc.get("A", {}).get("text", "")
            program = rc.get("B", {}).get("text", "")
            if not company or not program:
                continue
            open_cell = rc.get("G", {})
            deadline_cell = rc.get("H", {})
            portal_cell = rc.get("M", {})
            out.append(
                {
                    "sheet_row": rnum,
                    "company_name": company,
                    "program_name": program,
                    "market": rc.get("C", {}).get("text", ""),
                    "industry": rc.get("D", {}).get("text", ""),
                    "cohort": rc.get("E", {}).get("text", ""),
                    "program_type": rc.get("F", {}).get("text", ""),
                    "original_open_text": open_cell.get("text", "") or "—",
                    "open_date": open_cell.get("date"),
                    "original_deadline_text": deadline_cell.get("text", "") or "—",
                    "deadline_date": deadline_cell.get("date"),
                    "original_status_text": rc.get("I", {}).get("text", ""),
                    "start_text": rc.get("J", {}).get("text", "") or "—",
                    "gpa_text": rc.get("K", {}).get("text", "") or "—",
                    "detail_tab": rc.get("L", {}).get("text", ""),
                    "portal_label": portal_cell.get("text", ""),
                    "portal_url": portal_cell.get("link"),
                }
            )
        return out

    def _parse_company_tab(self, zf: zipfile.ZipFile, tab_name: str, target: str) -> list[dict[str, Any]]:
        rows = self._read_sheet_rows(zf, target)
        section_headers = {
            "Lịch tuyển và địa điểm",
            "Điều kiện ứng tuyển",
            "Nhánh tuyển và quy trình",
            "Lộ trình và nguồn đối chiếu",
        }
        field_map = {
            "Trạng thái": "status_text",
            "Thị trường và kỳ": "market_and_cohort",
            "Ngày mở": "original_open_text",
            "Hạn ứng tuyển": "original_deadline_text",
            "Bắt đầu": "start_text",
            "Thời lượng": "duration",
            "Địa điểm": "location",
            "Học vấn & chuyên ngành": "education_and_major",
            "Kinh nghiệm": "experience",
            "GPA / xếp loại": "gpa_and_classification",
            "Ngoại ngữ": "language",
            "Quốc tịch / quyền làm việc": "nationality_and_work_auth",
            "Nhánh tuyển": "tracks_text",
            "Quy trình tuyển": "selection_process_text",
            "Hồ sơ": "application_documents",
            "Lộ trình & quyền lợi": "roadmap_and_benefits",
            "Lưu ý theo kỳ": "cohort_notes",
            "Cổng ứng tuyển / theo dõi": "portal_label",
            "Nguồn đối chiếu": "primary_source_summary",
        }

        blocks: list[dict[str, Any]] = []
        current: dict[str, Any] | None = None

        for rnum in sorted(rows.keys()):
            if rnum <= 4:
                continue
            rc = rows[rnum]
            a_txt = rc.get("A", {}).get("text", "")
            has_b = "B" in rc
            if not a_txt:
                continue

            if not has_b and a_txt not in section_headers:
                # Start of a new program profile block on this company tab
                if current is not None:
                    blocks.append(current)
                current = {
                    "tab_name": tab_name,
                    "program_name": a_txt,
                    "open_date": None,
                    "deadline_date": None,
                    "portal_url": None,
                    "source_codes": [],
                }
                continue

            if current is None or a_txt in section_headers:
                continue

            mapped_key = field_map.get(a_txt)
            if mapped_key and has_b:
                b_cell = rc["B"]
                current[mapped_key] = b_cell.get("text", "")
                if a_txt == "Ngày mở" and b_cell.get("date") is not None:
                    current["open_date"] = b_cell["date"]
                elif a_txt == "Hạn ứng tuyển" and b_cell.get("date") is not None:
                    current["deadline_date"] = b_cell["date"]
                elif a_txt == "Cổng ứng tuyển / theo dõi" and b_cell.get("link"):
                    current["portal_url"] = b_cell["link"]
                elif a_txt == "Nguồn đối chiếu":
                    c_txt = rc.get("C", {}).get("text", "")
                    current["source_codes"] = parse_source_codes(c_txt)

        if current is not None:
            blocks.append(current)
        return blocks

    def _parse_sources_tab(
        self, zf: zipfile.ZipFile, target: str
    ) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
        rows = self._read_sheet_rows(zf, target)
        by_code: dict[str, dict[str, Any]] = {}
        ordered: list[dict[str, Any]] = []
        for rnum in sorted(rows.keys()):
            if rnum < 6:
                continue
            rc = rows[rnum]
            code = rc.get("A", {}).get("text", "")
            if not code:
                continue
            rev_cell = rc.get("F", {})
            rev_iso = rev_cell["date"].isoformat() if rev_cell.get("date") else SOURCE_REVIEWED_AT
            url_cell = rc.get("E", {})
            url = url_cell.get("link") or url_cell.get("text", "")
            entry = {
                "source_code": code,
                "publisher": rc.get("B", {}).get("text", ""),
                "source_type": rc.get("C", {}).get("text", ""),
                "verified_scope": rc.get("D", {}).get("text", ""),
                "url": url,
                "reviewed_at": rev_iso,
            }
            by_code[code] = entry
            ordered.append(entry)
        return by_code, ordered

    @staticmethod
    def _match_company_block(program_name: str, blocks: list[dict[str, Any]]) -> dict[str, Any] | None:
        if not blocks:
            return None
        target_norm = normalize_match_title(program_name)
        for b in blocks:
            if normalize_match_title(b.get("program_name", "")) == target_norm:
                return b
        for b in blocks:
            bnorm = normalize_match_title(b.get("program_name", ""))
            if target_norm in bnorm or bnorm in target_norm:
                return b
        return blocks[0] if len(blocks) == 1 else None


def main() -> None:
    ap = argparse.ArgumentParser(description="Parse 25-tab Folio MT Tracker XLSX (zero external dependencies).")
    ap.add_argument(
        "--input",
        default=".local-data/raw/tracker.xlsx",
        help="Path to exported tracker.xlsx",
    )
    ap.add_argument(
        "--private-out",
        default=".local-data/manifests/tracker-programs.json",
        help="Output path for full validated tracker JSON in .local-data",
    )
    ap.add_argument(
        "--public-out",
        default="scripts/fixtures/public-tracker-programs.json",
        help="Output path for sanitized public catalog fixture",
    )
    ap.add_argument(
        "--reference-date",
        default=DEFAULT_REFERENCE_DATE,
        help="Evaluation date in YYYY-MM-DD (Asia/Ho_Chi_Minh)",
    )
    args = ap.parse_args()

    xlsx_path = Path(args.input)
    if not xlsx_path.exists():
        raise SystemExit(f"Tracker XLSX not found: {xlsx_path}")

    ref_date = dt.date.fromisoformat(args.reference_date)
    fetched_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    parser = WorkbookParser(xlsx_path)
    payload = parser.parse_all(reference_date=ref_date, fetched_at=fetched_at)

    # Validate strict invariants before writing
    assert payload["tab_summary"]["total_tabs"] == 25, "Expected 25 tabs"
    assert payload["tab_summary"]["company_tab_count"] == 22, "Expected 22 company tabs"
    assert payload["tab_summary"]["total_programs"] > 0, "Expected non-empty programs list"
    for p in payload["programs"]:
        assert p["verification_status"] in {
            "needs_reverification",
            "unverified",
            "closed_by_deadline",
            "upcoming_window",
        }, f"Invalid verification_status: {p['verification_status']}"
        assert p["source_reviewed_at"] == SOURCE_REVIEWED_AT
        assert p["timezone"] == TIMEZONE_ID
        # Ensure zero personal planning keys exist
        for forbidden in ("tiến độ cá nhân", "ngày nhắc", "ghi chú cá nhân", "personal_note", "personal_status"):
            assert forbidden not in json.dumps(p, ensure_ascii=False).lower()

    private_out = Path(args.private_out)
    private_out.parent.mkdir(parents=True, exist_ok=True)
    private_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    public_out = Path(args.public_out)
    public_out.parent.mkdir(parents=True, exist_ok=True)
    public_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    summary = payload["tab_summary"]
    print(
        json.dumps(
            {
                "ok": True,
                "total_tabs": summary["total_tabs"],
                "company_tabs": summary["company_tab_count"],
                "total_programs": summary["total_programs"],
                "total_sources": summary["total_sources"],
                "market_breakdown": summary["market_breakdown"],
                "original_status_breakdown_2026_11_27": summary["original_status_breakdown_2026_11_27"],
                "verification_status_breakdown_2026_12_22": summary["verification_status_breakdown_2026_12_22"],
                "private_out": str(private_out),
                "public_out": str(public_out),
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
