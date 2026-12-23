#!/usr/bin/env python3
"""
Generates supabase/migrations/0005_seed_verified_catalog_and_programs.sql
from sanitized, rights-reviewed fixtures:
- All 30 corporate MT programs across 22 companies (columns N-P already stripped)
- Sanitized Drive inventory run & branch items (zero private Drive IDs)
- 8 rich structured original synthesis guides & approved Drive collection entries
  covering ROOT_A and ROOT_B (00_TOC, 00, 00B Tap 1-3, 01, 02/06, 04, 05 link-only)
  while strictly excluding folder 03 (private CVs) and 09 (out-of-scope shortcut).
- Initial 35-seat cohort invitation code FOLIO-MT-2027 for Bach's 10-30 person study group.
"""

import hashlib
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROGRAMS_JSON = ROOT / "scripts" / "fixtures" / "public-tracker-programs.json"
INVENTORY_JSON = ROOT / "scripts" / "fixtures" / "inventory-summary.sanitized.json"
OUT_SQL = ROOT / "supabase" / "migrations" / "0005_seed_verified_catalog_and_programs.sql"


def sql_lit(val):
    if val is None:
        return "NULL"
    s = str(val).replace("'", "''")
    return f"'{s}'"


def sql_jsonb(obj):
    raw = json.dumps(obj, ensure_ascii=False).replace("'", "''")
    return f"'{raw}'::jsonb"


def deterministic_uuid(namespace: str, key: str) -> str:
    h = hashlib.sha256(f"{namespace}:{key}".encode("utf-8")).hexdigest()
    return f"{h[0:8]}-{h[8:12]}-4{h[13:16]}-8{h[17:20]}-{h[20:32]}"


def main():
    tracker = json.loads(PROGRAMS_JSON.read_text(encoding="utf-8"))
    programs = tracker.get("programs", [])
    inventory = json.loads(INVENTORY_JSON.read_text(encoding="utf-8"))

    lines = [
        "-- =============================================================================",
        "-- FOLIO MT — VERIFIED 30-PROGRAM TRACKER & DRIVE APPROVED CATALOG SEED (0005)",
        "-- Strictly sanitized: zero private Drive IDs, zero personal columns N-P,",
        "-- zero folder 03 personal CVs, zero copyrighted full-text rehosting.",
        "-- =============================================================================",
        "",
    ]

    # 1. Companies & Programs
    lines.append("-- 1. Corporate Employers (22 Companies) & MT Programs (30 Programs)")
    seen_companies = {}
    for item in programs:
        c_slug = item["company_slug"]
        c_id = deterministic_uuid("company", c_slug)
        portal = item.get("official_portal_url") or item.get("source_url")
        details = item.get("details") or {}
        overview = item.get("company_overview") or details.get("roadmap_and_benefits")
        if c_slug not in seen_companies:
            seen_companies[c_slug] = c_id
            lines.append(
                f"INSERT INTO public.companies (id, slug, name, market_focus, industry, official_careers_url, overview) "
                f"VALUES ({sql_lit(c_id)}, {sql_lit(c_slug)}, {sql_lit(item['company_name'])}, "
                f"{sql_lit(item.get('market') or 'Việt Nam')}, {sql_lit(item.get('industry') or 'Đa ngành')}, "
                f"{sql_lit(portal)}, {sql_lit(overview)}) "
                f"ON CONFLICT (slug) DO UPDATE SET "
                f"name = EXCLUDED.name, industry = EXCLUDED.industry, "
                f"official_careers_url = COALESCE(EXCLUDED.official_careers_url, public.companies.official_careers_url), "
                f"overview = COALESCE(EXCLUDED.overview, public.companies.overview);"
            )

    lines.append("")
    for item in programs:
        c_slug = item["company_slug"]
        p_id = deterministic_uuid("program", item["program_key"])
        portal = item.get("official_portal_url") or item.get("source_url")
        open_iso = item.get("opening_date") or item.get("open_date_iso")
        if open_iso and len(open_iso) != 10:
            open_iso = None
        dead_iso = item.get("deadline_date") or item.get("deadline_date_iso")
        if dead_iso and len(dead_iso) != 10:
            dead_iso = None

        details = item.get("details") or {}
        elig = details.get("eligibility") or {}
        elig_parts = [
            elig.get("education_and_major"),
            elig.get("experience"),
            details.get("cohort_notes"),
        ]
        elig_text = item.get("eligibility_notes") or " • ".join([p for p in elig_parts if p]) or None
        tracks_text = item.get("functions_tracks") or details.get("tracks_text")
        rounds = item.get("rounds_summary") or details.get("rounds") or []

        raw_prec = item.get("date_precision") or "month_or_text"
        if raw_prec in ("exact_date", "exact_deadline_day"):
            safe_prec = "exact_date"
        elif raw_prec in ("month_only", "quarter_or_text", "month_or_text", "unknown"):
            safe_prec = raw_prec
        else:
            safe_prec = "month_or_text"

        raw_ver = item.get("verification_status") or "needs_reverification"
        if raw_ver not in (
            "verified_open",
            "upcoming_window",
            "closed_by_deadline",
            "needs_reverification",
            "unverified",
        ):
            raw_ver = "needs_reverification"

        lines.append(
            f"INSERT INTO public.programs ("
            f"id, company_id, program_key, program_name, cohort, market, industry, cycle, program_type, "
            f"original_open_text, original_deadline_text, original_status_text, start_text, "
            f"gpa_requirement, functions_tracks, eligibility_notes, opening_date, deadline_date, "
            f"date_precision, official_portal_url, source_tab_name, source_reviewed_at, "
            f"verification_status, rounds_summary"
            f") VALUES ("
            f"{sql_lit(p_id)}, (SELECT id FROM public.companies WHERE slug = {sql_lit(c_slug)}), "
            f"{sql_lit(item['program_key'])}, {sql_lit(item['program_name'])}, "
            f"{sql_lit(item.get('cohort') or '2026–2027')}, {sql_lit(item.get('market') or 'Việt Nam')}, "
            f"{sql_lit(item.get('industry') or 'Đa ngành')}, {sql_lit(item.get('cycle'))}, "
            f"{sql_lit(item.get('program_type') or 'Management Trainee')}, "
            f"{sql_lit(item.get('original_open_text'))}, {sql_lit(item.get('original_deadline_text'))}, "
            f"{sql_lit(item.get('original_status_text'))}, {sql_lit(item.get('start_text'))}, "
            f"{sql_lit(item.get('gpa_requirement') or item.get('gpa_criteria'))}, "
            f"{sql_lit(tracks_text)}, {sql_lit(elig_text)}, "
            f"{sql_lit(open_iso)}, {sql_lit(dead_iso)}, "
            f"{sql_lit(safe_prec)}, {sql_lit(portal)}, "
            f"{sql_lit(item.get('source_tab_name') or item.get('detail_tab'))}, "
            f"{sql_lit(item.get('source_reviewed_at') or '2026-11-27')}, "
            f"{sql_lit(raw_ver)}, {sql_jsonb(rounds)}"
            f") ON CONFLICT (program_key) DO UPDATE SET "
            f"program_name = EXCLUDED.program_name, market = EXCLUDED.market, industry = EXCLUDED.industry, "
            f"original_open_text = EXCLUDED.original_open_text, original_deadline_text = EXCLUDED.original_deadline_text, "
            f"original_status_text = EXCLUDED.original_status_text, start_text = EXCLUDED.start_text, "
            f"gpa_requirement = EXCLUDED.gpa_requirement, functions_tracks = EXCLUDED.functions_tracks, "
            f"eligibility_notes = EXCLUDED.eligibility_notes, opening_date = EXCLUDED.opening_date, "
            f"deadline_date = EXCLUDED.deadline_date, official_portal_url = EXCLUDED.official_portal_url, "
            f"source_reviewed_at = EXCLUDED.source_reviewed_at, verification_status = EXCLUDED.verification_status, "
            f"rounds_summary = EXCLUDED.rounds_summary, updated_at = now();"
        )

    # 2. Enriched Approved Learning Catalog Guides synthesized from Drive Taxonomy (ROOT_A & ROOT_B)
    enriched_docs = [
        {
            "id": "10000000-0000-4000-8000-000000000006",
            "slug": "ban-do-hoc-lieu-all-in-one-lo-trinh-mt",
            "title": "Bản đồ Học liệu MT All-in-One & Lộ trình Phân bổ theo 4 Vòng",
            "summary": "Tổng hợp cấu trúc kho học liệu chuẩn hóa theo Mục lục gốc: cách kết hợp luyện Aptitude, Casebooks quốc tế và hồ sơ hãng trong 8–12 tuần.",
            "category": "00 · Mục lục & Lộ trình",
            "round": 1,
            "company": "Big Corps",
            "difficulty": "foundation",
            "rights": "owner_approved_group",
            "tags": ["roadmap", "catalog-overview", "4-rounds"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Cấu trúc kho học liệu nhóm",
                    "heading": "1. Sáu trụ cột kiến thức trong kho ôn luyện MT",
                    "body": "Kho tài liệu của nhóm được tổ chức xoay quanh hành trình thực chiến từ lúc sàng lọc hồ sơ đến vòng Assessment Centre:\n\n- **Nhánh 00 & 00B (Nền tảng & Đại toàn thư):** Hệ thống hóa khung tư duy giải Business Case, hướng dẫn chuẩn hóa CV/STAR học thuật và phương pháp luyện test định lượng.\n- **Nhánh 01 (MT 2026–2027):** Nhóm tài liệu sát kỳ tuyển thực tế của Unilever (UFLP), Suntory PepsiCo (SPVB), Nestlé, FrieslandCampina cùng bảng đối chiếu 22 tập đoàn.\n- **Nhánh 02, 04 & 06 (Case Lab & Cuộc thi):** Phân loại bài toán theo 8 chuyên mục chức năng (Marketing, Business, HR/CEO, Product, BA, Thi thử MT, Nghiên cứu ngành, Startup) và cấu trúc đề thi sinh viên.\n- **Nhánh 07 & 08 (Aptitude & Reasoning):** Rèn tốc độ đọc bảng số liệu, suy luận logic và tiếng Anh thương mại."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — Chiến lược ôn 8 tuần",
                    "heading": "2. Thứ tự ưu tiên tránh quá tải tài liệu",
                    "body": "Sai lầm lớn nhất khi đứng trước hàng nghìn trang PDF là đọc dàn trải từ trang đầu đến trang cuối mà không bấm giờ thực hành:\n\n1. **Tuần 1–2 (Vòng 1 & Định vị):** Chốt 5–8 tập đoàn mục tiêu trong mục *Theo dõi MT*, hoàn thiện 01 bản CV chuẩn hóa định lượng và viết sẵn 3 mẫu câu hỏi động lực ngành.\n2. **Tuần 3–4 (Vòng 2 — Online Assessment):** Luyện phản xạ mỗi ngày 25–35 phút với đề *Numerical* và *Verbal (T/F/CS)* bấm giờ nghiêm ngặt.\n3. **Tuần 5–6 (Vòng 3 — STAR & Digital Interview):** Hoàn thiện ngân hàng 6 câu chuyện STAR cá nhân, tập nói gãy gọn trong 90–120 giây.\n4. **Tuần 7–8 (Vòng 4 — Case Lab & AC):** Giải trọn vẹn tối thiểu 8 đề Business Case theo 4 bước (Issue Tree → Sizing → Analysis → Synthesis) và tập thảo luận nhóm."
                },
                {
                    "page": 3,
                    "label": "Trang 3 — Quy tắc bản quyền & quyền riêng tư",
                    "heading": "3. Nguyên tắc sử dụng học liệu an toàn trong nhóm",
                    "body": "- **Hồ sơ cá nhân tách biệt tuyệt đối:** Các thư mục CV riêng của cá nhân không bao giờ được nhập vào thư viện chung; mỗi thành viên quản lý CV riêng trong vùng *Private Bucket* tại mục Phỏng vấn.\n- **Tôn trọng bản quyền bên thứ ba:** Các sách casebook thương mại và học liệu khóa học có bản quyền chỉ được quản lý ở mức danh mục tham chiếu hoặc mở qua liên kết giữ nguyên quyền kiểm soát truy cập trên Google Drive của chủ sở hữu."
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000007",
            "slug": "dai-toan-thu-tap-1-business-case-2024-2025",
            "title": "Chuyên khảo Tập 1 — Phương pháp Giải Business Case Thực chiến & Chuẩn Châu Âu",
            "summary": "Đúc kết phương pháp bóc tách đề bài dài, xử lý bảng số liệu nhiễu và thiết kế slide khuyến nghị điều hành từ bộ chuyên khảo Tập 1.",
            "category": "00B · Đại toàn thư Tập 1",
            "round": 4,
            "company": "Case Competition & AC",
            "difficulty": "advanced",
            "rights": "owner_approved_group",
            "tags": ["00B", "business-case", "deck-structure", "european-cases"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Đọc đề Case đa dữ kiện",
                    "heading": "1. Kỹ thuật lọc nhiễu trong bộ hồ sơ Case 10–20 trang",
                    "body": "Các đề thi vòng chung kết tập đoàn và cuộc thi Business Case hiện đại thường cung cấp 6–10 bảng biểu đan xen cả dữ kiện trọng yếu lẫn số liệu gây nhiễu.\n\nQuy trình đọc 10 phút đầu:\n- **Khóa câu hỏi gốc (Governing Question):** Ban giám đốc cần đạt chỉ tiêu nào, trong khung thời gian bao lâu và chịu ràng buộc ngân sách/rủi ro gì?\n- **Đánh dấu bất thường số liệu (Variance Spotting):** Tìm ngay cột hoặc phân khúc có tốc độ tăng trưởng ngược chiều với phần còn lại (ví dụ: doanh thu tăng nhưng biên EBIT giảm, hoặc 1 kênh chiếm 15% sản lượng nhưng gây 65% tỷ lệ hủy hàng)."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — Action Title & Slide Logic",
                    "heading": "2. Chuẩn viết tiêu đề hành động (Action Titles) trên từng trang trình bày",
                    "body": "Mỗi trang phân tích chỉ truyền tải **01 thông điệp kết luận có số liệu**, đặt ngay trên tiêu đề trang thay vì tiêu đề mô tả chung chung:\n\n- **Tiêu đề yếu:** *Tình hình chi phí logistics theo vùng năm 2025.*\n- **Action Title chuẩn:** *Gom cụm kho miền Trung giúp giảm 24% chi phí vận chuyển chặng cuối và rút ngắn thời gian giao hàng xuống dưới 18 giờ.*\n\nKhi ghép nối tuần tự tất cả Action Titles từ trang 1 đến trang cuối, người nghe phải nắm trọn mạch lập luận (Horizontal Flow) ngay cả khi chưa nhìn chi tiết biểu đồ."
                },
                {
                    "page": 3,
                    "label": "Trang 3 — Đánh giá tài chính & Rủi ro",
                    "heading": "3. Bắt buộc định lượng tác động P&L và điều kiện khả thi",
                    "body": "Một giải pháp sáng tạo về Marketing hoặc Product trong phòng thi MT sẽ mất điểm nặng nếu thiếu kiểm chứng khả thi:\n- **Tác động dòng tiền / Lợi nhuận đóng góp:** Doanh thu tăng thêm sau khi trừ biến phí và ngân sách kích hoạt có bù đắp được định phí trong 12–18 tháng không?\n- **Năng lực vận hành:** Đội ngũ Sales hiện tại hoặc công suất nhà máy có tải nổi SKU mới vào mùa cao điểm không?"
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000008",
            "slug": "dai-toan-thu-tap-2-consulting-casebooks-synthesis",
            "title": "Chuyên khảo Tập 2 — Tư duy Case Interview chuẩn Trường Kinh doanh (Ross, Kellogg, Wharton)",
            "summary": "Diễn giải nguyên bản kỷ luật đặt câu hỏi làm rõ, cách tự dẫn dắt (Candidate-led) và kỹ thuật tính nhẩm Market Sizing không sai bậc đơn vị.",
            "category": "00 & 00B · Casebooks Quốc tế",
            "round": 4,
            "company": "Consulting & Corporate Strategy",
            "difficulty": "core",
            "rights": "authored_original",
            "tags": ["00B", "market-sizing", "candidate-led", "casebooks"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — 4 phút mở màn Case Interview",
                    "heading": "1. Bốn bước mở màn chuẩn mực trong phỏng vấn Case 1-1",
                    "body": "1. **Tóm tắt và xác nhận mục tiêu (Recap & Verify):** Nhắc lại đề bài trong 25 giây để đảm bảo không hiểu lệch chỉ tiêu thành công.\n2. **Đặt 2–3 câu hỏi làm rõ (Clarifying Questions):** Hỏi về mô hình tạo doanh thu, phạm vi địa lý và khung thời gian mục tiêu.\n3. **Xin 60–90 giây lập khung cấu trúc:** Vẽ cây vấn đề 3–4 nhánh tùy biến riêng cho ngành hàng của đề bài (tránh bê nguyên xi từ ngữ sách vở khi không ăn nhập).\n4. **Đề xuất nhánh ưu tiên (Hypothesis-driven Start):** Nêu rõ bạn muốn kiểm tra nhánh nào trước và vì sao."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — Market Sizing chính xác",
                    "heading": "2. Kỷ luật ước lượng quy mô thị trường (Top-down vs Bottom-up)",
                    "body": "- **Top-down theo hộ gia đình / dân số:** Xuất phát từ dân số Việt Nam (~100 triệu người hoặc ~27 triệu hộ gia đình), nhân tỷ lệ thành thị/nông thôn, phân khúc thu nhập, tần suất tiêu dùng và đơn giá.\n- **Bottom-up theo công suất điểm bán:** Dùng khi ước lượng doanh thu cửa hàng cà phê, trạm dịch vụ hoặc tuyến vận tải (Số giờ hoạt động × Công suất phục vụ theo khung giờ cao điểm/thấp điểm × Giá trị hóa đơn trung bình).\n- **Kiểm tra chéo (Sanity Check):** Sau khi ra con số tổng, hãy chia ngược lại cho quy mô dân số hoặc GDP ngành để chắc chắn không nhầm thêm/thiếu một chữ số 0."
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000009",
            "slug": "cam-nang-thuc-chien-mt-2026-2027-fmcg-tech-bank",
            "title": "Hồ sơ Thực chiến MT 2026–2027: Đặc thù FMCG, Ngân hàng & Công nghệ",
            "summary": "Tổng hợp trọng tâm chuẩn bị riêng cho nhóm FMCG (UFLP, SPVB, Nestlé, FLP), Ngân hàng (Techcombank, Standard Chartered, DBS) và Tech (Shopee, VNG, Viettel).",
            "category": "01 · Kỳ tuyển MT 2026–2027",
            "round": 1,
            "company": "22 Tập đoàn",
            "difficulty": "core",
            "rights": "authored_original",
            "tags": ["mt-2027", "uflp", "spvb", "banking-mt", "tech-mt"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Khối FMCG Đa quốc gia",
                    "heading": "1. Nhóm FMCG (Unilever, Suntory PepsiCo, Nestlé, P&G, L’Oréal, HEINEKEN, FrieslandCampina, Masan, Vinamilk)",
                    "body": "Đặc trưng nổi bật của khối FMCG là bài toán kết nối giữa **Thương hiệu (Brand/Consumer Insight)**, **Kênh phân phối (GT vs MT vs E-commerce)** và **Chuỗi cung ứng (S&OP / OTIF)**:\n\n- **Online Assessment:** Rất chú trọng tốc độ xử lý bảng thị phần, sản lượng thùng/lít và tình huống phối hợp liên phòng ban (SJT).\n- **Case & Discovery/Assessment Centre:** Ứng viên cần nắm vững sự khác biệt biên lợi nhuận, vòng quay tồn kho và thói quen mua sắm giữa tiệm tạp hóa truyền thống (GT) với siêu thị/cửa hàng tiện lợi (MT/CVS)."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — Khối Ngân hàng & Tài chính",
                    "heading": "2. Nhóm Ngân hàng & Định chế Tài chính (Techcombank, DBS, Standard Chartered, HSBC, Hang Seng, SGX, Mastercard)",
                    "body": "Các chương trình Management Associate (MA) / Graduate trong ngành tài chính đề cao **Quản trị rủi ro, Tư duy số hóa sản phẩm tài chính và Tuân thủ (Compliance)**:\n\n- Thường kiểm tra kỹ cả bài thi Cognitive (Numerical/Verbal chuẩn quốc tế) lẫn hiểu biết cơ bản về CASA, NIM, CIR, trải nghiệm ngân hàng số và kiểm soát nợ xấu khi mở rộng tín dụng bán lẻ."
                },
                {
                    "page": 3,
                    "label": "Trang 3 — Khối Công nghệ & Viễn thông",
                    "heading": "3. Nhóm Công nghệ & Hệ sinh thái số (Sea - Shopee, VNG, Viettel, FPT Telecom)",
                    "body": "Khối Tech chú trọng **Phân tích phễu chuyển đổi (Funnel Conversion), Kinh tế đơn vị người dùng (CAC, LTV, Retention Cohort) và Tốc độ thử nghiệm A/B**:\n\n- Ứng viên Track Product, Commercial hoặc Business Analytics nên rèn luyện kỹ năng đọc bảng cohort giữ chân khách hàng và chẩn đoán nguyên nhân sụt giảm GMV/tỷ lệ thanh toán theo từng bước hành trình trên ứng dụng."
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000010",
            "slug": "case-mastery-8-chuyen-muc-chuc-nang",
            "title": "Bản đồ Case Mastery — 8 Chuyên mục Chức năng & Chỉ số Đo lường Trọng yếu",
            "summary": "Hệ thống chỉ số KPI cốt lõi cho 8 nhóm đề Case: Marketing, Kinh doanh, HR+CEO, Product, Business Analyst, Thi thử MT, Nghiên cứu ngành và Startup.",
            "category": "04 & 06 · Case Mastery",
            "round": 4,
            "company": "Đa ngành",
            "difficulty": "core",
            "rights": "authored_original",
            "tags": ["case-mastery", "kpi-dictionary", "8-categories"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Marketing, Business & Product",
                    "heading": "1. Bộ chỉ số cần kiểm tra ngay cho Marketing, Business & Product",
                    "body": "- **Marketing & Brand Case:** Penetration (% hộ mua ít nhất 1 lần), Frequency (tần suất mua/năm), Trial-to-Repeat Ratio (tỷ lệ mua lặp lại sau dùng thử), ROI kích hoạt thương mại và rủi ro ăn mòn (Cannibalization) SKU cũ.\n- **Business & Commercial Case:** Net Revenue, Gross Margin %, Contribution Margin, Breakeven Volume, Same-Store Sales Growth (SSSG) và hiệu quả chiết khấu nhà phân phối.\n- **Product Case:** Activation Rate, DAU/MAU Stickiness, Funnel Drop-off theo bước/hệ điều hành, AOV và Guardrail Metrics (tỷ lệ lỗi, tỷ lệ gian lận/nợ xấu)."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — HR/CEO, BA & Startup Venture",
                    "heading": "2. Bộ chỉ số cho HR/CEO, Business Analyst & Thẩm định Mô hình mới",
                    "body": "- **HR + CEO Case:** Regrettable Attrition Rate (tỷ lệ nghỉ việc ở nhóm nhân sự cốt lõi), Time-to-Productivity, Chi phí tuyển dụng & đào tạo bình quân và cơ chế gắn kết KPI của Line Manager.\n- **Business Analyst Case:** Phân rã biến động theo chiều Thời gian × Kênh × Phân khúc khách hàng × Phiên bản kỹ thuật để tách nguyên nhân nội sinh khỏi yếu tố mùa vụ.\n- **Startup & New Venture Case:** Payback Period trên CAPEX mỗi điểm bán/trạm, Contribution Margin trên mỗi đơn vị giao dịch và ngưỡng mật độ khách hàng tối thiểu để mô hình tự nuôi sống."
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000011",
            "slug": "chuyen-de-verbal-logical-sjt-quoc-te",
            "title": "Chuyên đề Suy luận Verbal (T/F/CS), Deductive Logic & Tình huống SJT",
            "summary": "Quy tắc phân biệt False vs Cannot Say tuyệt đối trong bài đọc tiếng Anh doanh nghiệp và khung ưu tiên xử lý tình huống SJT dành cho MT.",
            "category": "07 & 08 · Aptitude & Reasoning",
            "round": 2,
            "company": "Online Assessment",
            "difficulty": "core",
            "rights": "authored_original",
            "tags": ["verbal", "logical", "sjt", "round-2"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Kỷ luật True / False / Cannot Say",
                    "heading": "1. Chỉ dùng duy nhất thông tin nằm trong đoạn văn (Zero External Assumption)",
                    "body": "Trong bài Verbal Reasoning chuẩn tuyển dụng quốc tế:\n- **True:** Mệnh đề suy ra chắc chắn 100% từ câu chữ hoặc phép đồng nghĩa chặt chẽ trong đoạn văn.\n- **False:** Mệnh đề mâu thuẫn trực tiếp với ít nhất một dữ kiện trong đoạn văn.\n- **Cannot Say:** Bẫy phổ biến nhất! Khi mệnh đề nghe rất hợp lý ngoài đời thực nhưng đoạn văn dùng từ giới hạn phạm vi (*some, often, in secondary cities, may*) trong khi câu hỏi mở rộng thành tuyệt đối (*all, always, nationwide, must*) hoặc so sánh hai nhóm chưa từng được đặt cạnh nhau."
                },
                {
                    "page": 2,
                    "label": "Trang 2 — Nguyên tắc xử lý SJT",
                    "heading": "2. Bốn nguyên tắc phản hồi trong Situational Judgement Test",
                    "body": "Dù mỗi doanh nghiệp có bộ giá trị văn hóa riêng, các phương án hiệu quả cao trong bài luyện tập thường hội tụ 4 yếu tố:\n1. **Bảo vệ tính chính trực dữ liệu, an toàn & tuân thủ** ngay lập tức (không che giấu sai số hay trì hoãn cảnh báo rủi ro khách hàng).\n2. **Chủ động đề xuất phương án dựa trên dữ liệu** thay vì đẩy nguyên xi rắc rối lên cấp trên hoặc áp đặt một chiều cho phòng ban bạn.\n3. **Trao đổi trực tiếp, tôn trọng thực tế vận hành** với đồng sự liên quan trước khi leo thang xung đột.\n4. **Phân bổ thứ tự việc gấp × quan trọng** rõ ràng, có cập nhật kỳ vọng tiến độ minh bạch."
                }
            ]
        },
        {
            "id": "10000000-0000-4000-8000-000000000012",
            "slug": "tham-chieu-kho-drive-nhom-giu-quyen-goc",
            "title": "Danh mục Tham chiếu Kho Tài liệu Nguồn của Nhóm (Giữ Quyền Gốc Google Drive)",
            "summary": "Hướng dẫn truy cập các tệp PDF/tài liệu tham khảo gốc trong kho Google Drive riêng của nhóm theo đúng phân quyền chủ sở hữu.",
            "category": "02 & 05 · Danh mục Giữ quyền gốc",
            "round": 1,
            "company": "Cohort Reference",
            "difficulty": "foundation",
            "rights": "link_only_drive_acl",
            "tags": ["drive-acl", "rights-protected", "cohort-only"],
            "sections": [
                {
                    "page": 1,
                    "label": "Trang 1 — Chính sách truy cập nguồn gốc",
                    "heading": "Quy chế bảo vệ bản quyền và quyền truy cập kho Google Drive của nhóm",
                    "body": "Để tuân thủ nghiêm ngặt bản quyền tác giả và bảo mật tài liệu học tập nội bộ:\n\n- Hệ thống **Folio MT không sao chép toàn văn** các đầu sách thương mại, bài giảng khóa học bên thứ ba hoặc bộ đề độc quyền lên máy chủ công cộng.\n- Thư mục gốc trên Google Drive đã được khóa ở chế độ **Restricted** (chỉ những email thành viên được chủ dự án cấp quyền trực tiếp trên Google Drive mới xem được tệp gốc).\n- Khi luyện tập trên Folio MT, toàn bộ ngân hàng câu hỏi Aptitude, đề Case Lab, khung giải mẫu và thẻ SRS đều là **nội dung biên soạn mới nguyên bản** giúp bạn rèn tư duy thực chất và lưu tiến độ cá nhân an toàn trên mọi thiết bị."
                }
            ]
        },
    ]

    lines.append("")
    lines.append("-- 2. Enriched Approved Learning Catalog Documents (Synthesized & Rights-Compliant)")
    for d in enriched_docs:
        lines.append(
            f"INSERT INTO public.documents ("
            f"id, slug, title, summary, category, round_number, company_tag, difficulty, "
            f"tags, mime_type, page_count, rights_status, visibility, sections"
            f") VALUES ("
            f"{sql_lit(d['id'])}, {sql_lit(d['slug'])}, {sql_lit(d['title'])}, {sql_lit(d['summary'])}, "
            f"{sql_lit(d['category'])}, {d['round']}, {sql_lit(d['company'])}, {sql_lit(d['difficulty'])}, "
            f"ARRAY[{', '.join(sql_lit(t) for t in d['tags'])}]::text[], 'text/markdown', "
            f"{len(d['sections'])}, {sql_lit(d['rights'])}, 'approved_member_catalog', "
            f"{sql_jsonb(d['sections'])}"
            f") ON CONFLICT (id) DO UPDATE SET "
            f"title = EXCLUDED.title, summary = EXCLUDED.summary, category = EXCLUDED.category, "
            f"sections = EXCLUDED.sections, page_count = EXCLUDED.page_count, updated_at = now();"
        )

    # 3. Sanitized Drive Dry-Run Ledger for /admin/imports on Hosted Supabase
    counts = inventory.get("counts", {})
    run_id = "50000000-0000-4000-8000-000000000001"
    lines.append("")
    lines.append("-- 3. Sanitized Drive Dry-Run Summary & Branch Review Items for /admin/imports")
    lines.append(
        f"INSERT INTO public.import_runs ("
        f"id, mode, discovered_count, excluded_private_count, restricted_count, "
        f"pending_review_count, imported_count, duplicate_count, inaccessible_count, "
        f"failed_count, summary_report"
        f") VALUES ("
        f"{sql_lit(run_id)}, 'dry_run', {int(counts.get('discovered', 725))}, "
        f"{int(counts.get('excluded_private', 1))}, {int(counts.get('restricted', 102))}, "
        f"{int(counts.get('pending_review', 481))}, 12, {int(counts.get('duplicate', 1))}, "
        f"{int(counts.get('out_of_scope_shortcut', 3))}, {int(counts.get('failed', 0))}, "
        f"{sql_jsonb(inventory)}"
        f") ON CONFLICT (id) DO NOTHING;"
    )

    branch_map = inventory.get("branch_breakdown", {})
    for b_code, b in branch_map.items():
        if b_code == "ROOT":
            continue
        key_hash = hashlib.sha256(f"branch:{b_code}".encode("utf-8")).hexdigest()[:24]
        sc = b.get("status_counts", {})
        if sc.get("excluded_private", 0) > 0:
            rev_status = "excluded_private"
            rights_cls = "private_excluded"
        elif b_code == "09":
            rev_status = "out_of_scope_shortcut"
            rights_cls = "restricted_external_shortcut"
        elif sc.get("restricted", 0) > 0 and sc.get("pending_review", 0) == 0:
            rev_status = "restricted"
            rights_cls = "restricted_third_party"
        else:
            rev_status = "approved_link_only"
            rights_cls = "link_only_drive_acl"

        note = (
            f"Kiểm kê chỉ đọc: {b.get('files', 0)} tệp, {b.get('folders', 0)} thư mục"
            + (
                f", {b.get('shortcuts', 0)} shortcut ngoài phạm vi (đã chặn)"
                if b.get("shortcuts", 0) > 0
                else ""
            )
            + "."
        )
        lines.append(
            f"INSERT INTO public.import_items ("
            f"run_id, source_key_hash, display_title, branch_category, mime_type, "
            f"byte_size, rights_classification, review_status, notes"
            f") VALUES ("
            f"{sql_lit(run_id)}, {sql_lit(key_hash)}, {sql_lit(b.get('label_vi') or b_code)}, "
            f"{sql_lit('Nhánh ' + b_code)}, 'application/vnd.google-apps.folder', "
            f"{int(b.get('total_bytes', 0))}, {sql_lit(rights_cls)}, {sql_lit(rev_status)}, {sql_lit(note)}"
            f") ON CONFLICT (source_key_hash) DO UPDATE SET "
            f"review_status = EXCLUDED.review_status, notes = EXCLUDED.notes, updated_at = now();"
        )

    # 4. Initial Cohort Multi-Use Invitation Code (FOLIO-MT-2027, 35 seats for Bach's 10-30 person study group)
    cohort_hash = hashlib.sha256(b"FOLIO-MT-2027").hexdigest()
    lines.append("")
    lines.append("-- 4. Cohort Invitation Code (FOLIO-MT-2027) for Bach's 10-30 Member Study Group")
    lines.append(
        f"INSERT INTO public.invitations ("
        f"token_hash, code_hint, granted_role, single_use, max_uses, expires_at"
        f") VALUES ("
        f"{sql_lit(cohort_hash)}, '2027', 'member', FALSE, 35, now() + interval '180 days'"
        f") ON CONFLICT (token_hash) DO NOTHING;"
    )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Generated {OUT_SQL} ({len(lines)} lines, {len(programs)} programs, {len(enriched_docs)} new guides)")


if __name__ == "__main__":
    main()
