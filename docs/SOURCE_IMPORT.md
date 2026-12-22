# Quy trình Kiểm kê Nguồn Google Drive, Phân loại Bản quyền & Nhập liệu An toàn (Source & Ingestion)

- **Phiên bản:** 1.0.0
- **Ngày kiểm kê & đối soát:** `2026-12-22` (`Asia/Ho_Chi_Minh`)
- **Chính sách tham chiếu:** `docs/ADR-002-rights-and-ingestion-policy.md`, `docs/PRODUCT_SPEC.md` (Mục 1.3 & 2.1.8)
- **Chế độ truy cập Google Drive:** **Chỉ đọc tuyệt đối (`gdrive readonly`) — `0` thao tác chỉnh sửa (`mutations_performed = 0`)**

---

## 1. Cảnh báo Bảo mật Quan trọng về Quyền Chia sẻ trên Google Drive

> **CẢNH BÁO BẢO MẬT (`anyoneWithLink: writer`):**
> Qua kiểm tra chỉ đọc (`gdrive readonly info` / `gdrive readonly permissions`) trên thư mục gốc `ROOT_A`, cấu hình chia sẻ hiện tại trên Google Drive của chủ kho đang bật **`type: "anyone"`, `id: "anyoneWithLink"`, `role: "writer"`** (kế thừa xuống `ROOT_B` và các thư mục con).
>
> - **Cam kết của Folio MT:** Toàn bộ công cụ kiểm kê của dự án chỉ sử dụng không gian lệnh `gdrive readonly` (`ls`, `info`, `export`, `download` mẫu kiểm định vào `.local-data/`), **tuyệt đối không gọi `gdrive mutate`**, không đổi tên, không di chuyển, không xóa và không thay đổi ACL trên Drive của người dùng.
> - **Khuyến nghị xử lý ngay cho Chủ kho tài liệu:**
>   1. Mở cài đặt **Chia sẻ (Share)** của thư mục gốc trên Google Drive, chuyển quyền **Anyone with the link** từ **Editor (`writer`)** về **Restricted** (chỉ chia sẻ theo email cho nhóm 10–30 thành viên beta) hoặc tối đa là **Viewer (`reader`)**.
>   2. Riêng thư mục **`03` (Hồ sơ & CV cá nhân)**: tách quyền kế thừa trên Google Drive để chỉ duy nhất tài khoản `owner` có quyền xem.

---

## 2. Phương pháp Kiểm kê & Thứ tự Thực thi Chuẩn (Spec 2.1.8)

Quy trình kiểm kê tuân thủ nghiêm ngặt thứ tự 5 bước nhằm hiểu đúng cấu trúc học thuật trước khi quét cây thư mục và tuyệt đối ngăn rò rỉ dữ liệu cá nhân vào Git repository:

1. **Bước A — Đọc tài liệu Mục lục & Lộ trình (`TOC_DOC`):**
   - Xuất tài liệu Google Doc mục lục tổng hợp sang `.local-data/raw/toc.md` bằng `gdrive readonly export --format md`.
   - Trích xuất khung phân loại 10 nhánh tài liệu (`00` đến `09`) và lộ trình 4 vòng ứng tuyển Management Trainee (`Round 1: CV & Application` → `Round 2: Online Assessment` → `Round 3: Initial / Digital / Behavioral Interview` → `Round 4: Assessment Centre & Final Business Case`).
2. **Bước B — Xuất & Phân tích Bảng Theo dõi MT 25 Tabs (`TRACKER_SHEET`):**
   - Xuất Google Sheet sang `.local-data/raw/tracker.xlsx` và phân tích toàn bộ **25 tabs** bằng `scripts/parse-tracker.py` (chỉ dùng thư viện chuẩn Python `zipfile` + `xml.etree.ElementTree`, **không cần cài đặt gói `pip` ngoài**).
   - Loại bỏ cứng các cột kế hoạch cá nhân **`N–P`** trên tab `Danh mục` ngay tại tầng đọc ô XML (`col_index >= 13`).
3. **Bước C — Duyệt Đệ quy Chỉ đọc `ROOT_A` & Đối soát `ROOT_B` (`scripts/inventory-drive.mjs`):**
   - Chỉ gọi `gdrive readonly ls <folderId> --json` và `gdrive readonly info <id> --json`, tích hợp bộ đệm cục bộ (`.local-data/raw/drive-api-cache.json`) và cơ chế **exponential backoff + jitter** khi gặp giới hạn quota theo phút của Google Drive API.
   - Duy trì tập `visitedIds` theo canonical ID để phát hiện `ROOT_B` (`00B`) nằm lồng trực tiếp bên trong `ROOT_A` (`duplicate_root_reference = true`), không duyệt lặp và không đếm trùng bất kỳ tệp nào.
   - Thực thi 4 chốt chặn an toàn: **Loại trừ cứng thư mục `03`**, **Chặn Shortcut ngoài phạm vi (`09`, `04`, `06`)**, **Kiểm định an toàn `infolist()` cho tệp nén ZIP (`07`, `06`)**, và **Lập chỉ mục lười (lazy metadata) cho PDF dung lượng lớn (`00B`)**.
4. **Bước D — Tạo Manifest, CLI Dry-Run / Reconcile & Quét Bí mật (`scripts/import-dry-run.mjs`, `scripts/secret-scan.mjs`):**
   - Lưu manifest đầy đủ tại `.local-data/manifests/drive-manifest.private.json` và `.csv` (đã khóa bởi `.gitignore`).
   - Lưu schema mẫu đã khử hoàn toàn Drive ID & tên tệp riêng tại `scripts/schemas/manifest.sample.json`, cùng báo cáo tổng hợp đã khử định danh tại `scripts/fixtures/inventory-summary.sanitized.json`.
   - Kiểm tra tự động toàn bộ tệp theo dõi bởi Git qua `scripts/secret-scan.mjs` (đối chiếu cả tập 727 Drive ID thực từ `.local-data` lẫn chữ ký băm SHA-256 của 4 điểm neo gốc để hoạt động độc lập ngay cả trên CI sạch).

---

## 3. Kết quả Kiểm kê Thực tế theo Từng Nhánh (`ROOT_A` & `ROOT_B`)

### 3.1 Tổng hợp Toàn cục

| Chỉ số kiểm kê | Giá trị xác minh | Ghi chú kỹ thuật |
|---|---:|---|
| Tổng tham chiếu phát hiện (`discovered`) | **725** | `724` mục canonical duy nhất + `1` tham chiếu gốc trùng (`ROOT_B` lồng trong `ROOT_A`) |
| Mục canonical duy nhất (`unique_canonical_entries`) | **724** | Khử trùng lặp theo canonical Google Drive ID |
| Tổng thư mục (`folders`) | **138** | `137` thư mục đã liệt kê + `1` thư mục cá nhân `03` bị chặn cứng (không gọi `ls`) |
| Tổng tệp nội dung (`files`) | **583** | Tổng dung lượng xác minh: **`26.034.407.077` bytes (~26,03 GB)** |
| Tổng lối tắt (`shortcuts`) | **3** | Cả `3` đều trỏ ra ngoài phạm vi `ROOT_A`/`ROOT_B` → gắn `out_of_scope_shortcut` |
| Loại trừ riêng tư (`excluded_private`) | **1** | Thư mục `03` (ghi nhận 1 dòng tóm tắt cấp thư mục, `0` tệp con bị đọc) |
| Hạn chế bản quyền bên thứ ba (`restricted`) | **102** | Nhánh `00B` (13), `02` (12), `05` (68), `06` (1 ZIP), `07` (2), `08` (6) |
| Chờ quản trị viên duyệt thẻ metadata (`pending_review`) | **481** | Nhánh `00_TOC` (1), `00` (20), `01` (9), `04` (312), `06` (139) |
| Lỗi không truy cập được / thất bại (`inaccessible` / `failed`) | **0 / 0** | 100% thư mục trong phạm vi đều đọc thành công |

### 3.2 Thống kê Chi tiết theo Từng Nhánh (`00`, `00B`, `01`..`09`)

| Mã nhánh | Mô tả nhánh tài liệu | Tổng mục | Thư mục | Tệp | Shortcut | PDF | ZIP | GDocs / GSheets | Tệp khác | Dung lượng (Bytes) | Phân loại trạng thái |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `ROOT` | Thư mục gốc kho tài liệu ôn MT (`ROOT_A`) | **1** | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | `1` folder container |
| `00_TOC` | Mục lục tổng hợp & Lộ trình ôn MT Big Corps (Google Doc) | **1** | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 5.160 | `1` `pending_review` (đã xuất `.md` cục bộ) |
| `00` | Tài liệu Sưu tầm từ Internet (Case Books, Aptitude & MT Guides) | **21** | 1 | 20 | 0 | 20 | 0 | 0 | 0 | 43.185.978 | `1` folder + `20` `pending_review` *(Lưu ý: văn bản TOC ghi 28 PDF nhưng thực tế trên Drive hiện có đúng 20 PDF)* |
| `00B` | Bộ Đại Toàn Thư Ôn Thi MT Big Corps (Nghìn trang — **`ROOT_B`**) | **14** | 1 | 13 | 0 | 13 | 0 | 0 | 0 | 49.768.156 | `1` folder (`duplicate_root_reference`) + `13` `restricted` (`metadata_indexed_lazy_pdf`) |
| `01` | Tài liệu MT 2026–2027 (UFLP, SPVB, FLP, Sapo & Tracker Sheet) | **10** | 1 | 9 | 0 | 7 | 0 | 2 | 0 | 7.391.415 | `1` folder + `9` `pending_review` (gồm Tracker 25 tabs) |
| `02` | Ứng Viên Tài Năng (UVTN 2022–2026) & Case Books kinh điển | **13** | 1 | 12 | 0 | 12 | 0 | 0 | 0 | 37.298.657 | `1` folder + `12` `restricted` |
| `03` | Hồ sơ & CV MT Cá nhân (**LOẠI TRỪ CỨNG**) | **1** | 1 | **0** | 0 | 0 | 0 | 0 | 0 | 0 | **`1` `excluded_private` (Không gọi `ls`, không đọc tệp con)** |
| `04` | CASE MASTERY — Kho Case & Thi thử MT (8 chuyên mục) | **374** | 61 | 312 | 1 | 56 | 0 | 0 | 256 | 235.890.591 | `61` folders + `312` `pending_review` + `1` `out_of_scope_shortcut` |
| `05` | CASE MASTERY — Khóa học Tomorrow Marketers (Buổi 1–13) | **84** | 16 | 68 | 0 | 38 | 0 | 0 | 30 | 25.333.375.998 | `16` folders + `68` `restricted` (~25,33 GB video & bài giảng khóa học) |
| `06` | CASE MASTERY 2 — 80 Đề thi, Bài đạt giải & Assessment Centre | **194** | 53 | 140 | 1 | 35 | 1 | 0 | 104 | 305.693.832 | `53` folders + `139` `pending_review` + `1` `restricted` (ZIP) + `1` `out_of_scope_shortcut` |
| `07` | APTITUDE TEST | **3** | 1 | 2 | 0 | 1 | 1 | 0 | 0 | 3.011.772 | `1` folder + `2` `restricted` (1 PDF + 1 ZIP) |
| `08` | IQ-EQ & Verbal Reasoning Test | **7** | 1 | 6 | 0 | 6 | 0 | 0 | 0 | 18.785.518 | `1` folder + `6` `restricted` |
| `09` | GIẢI CASE STUDY (Lối tắt kho mở rộng) | **1** | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | **`1` `out_of_scope_shortcut` (Chặn duyệt đích)** |

---

## 4. Báo cáo Chốt chặn An toàn: Shortcut, Tệp Nén ZIP & Đại Toàn Thư PDF

### 4.1 Phát hiện & Chặn 3 Shortcut Ngoài Phạm vi (`application/vnd.google-apps.shortcut`)
Bộ quét kiểm tra `shortcutDetails.targetId` của mọi shortcut bằng `gdrive readonly info` trên chính mục shortcut đó và đối chiếu với tập `inScopeFolderIds` đã khám phá trong `ROOT_A`:

1. **Nhánh `09` (`09. GIẢI CASE STUDY`):** Lối tắt thư mục cấp 1 nằm trực tiếp dưới `ROOT_A`; `targetId` nằm ngoài `ROOT_A`/`ROOT_B` → gắn `access_status = "out_of_scope_shortcut"`, `extraction_status = "skipped_out_of_scope"`, **không gọi `ls` lên thư mục đích**.
2. **Nhánh `04` (`.../2. Business case/Hành trình kinh doanh/[YEC - NEU] ĐỀ ÁN XUẤT SẮC NHẤT HTKD CÁC NĂM`):** Lối tắt thư mục lồng sâu trong chuyên mục Business Case; `targetId` nằm ngoài phạm vi hai root được ủy quyền → gắn `out_of_scope_shortcut`, chặn duyệt đích.
3. **Nhánh `06` (`.../2. Tổng hợp bài đạt giải cao/[YEC - NEU] ĐỀ ÁN XUẤT SẮC NHẤT HTKD CÁC NĂM`):** Lối tắt thư mục tương tự trong nhánh `06`; `targetId` nằm ngoài phạm vi → gắn `out_of_scope_shortcut`, chặn duyệt đích.

### 4.2 Kiểm định An toàn Tệp Nén ZIP (`scripts/verify-samples.py`)
Hệ thống phát hiện **2 tệp `.zip`** (1 tệp tại nhánh `07. APTITUDE TEST` dung lượng `1.764.173 bytes`; 1 tệp tại nhánh `06. CASE MASTERY 2` dung lượng `14.518.787 bytes`). Cả hai đều được giữ ở trạng thái `rights_status = "restricted_third_party"`, `extraction_status = "archive_metadata_only"`, **không giải nén bất kỳ tệp có bản quyền nào vào repository**. Kết quả kiểm định danh sách mục nén (`zipfile.ZipFile.infolist()`) trong vùng đệm `.local-data/raw/zip-inspect/`:
- **Path Traversal (`..` hoặc đường dẫn tuyệt đối):** `false` trên cả 2 tệp ZIP.
- **Tỷ lệ nén bất thường (Zip Bomb > 100x):** `false` (`max_compression_ratio` lần lượt là `1.18` và `1.20`, mỗi tệp gồm `4` entries).
- **Phần mở rộng thực thi / macro nguy hiểm (`.exe`, `.bat`, `.vbs`, `.ps1`, `.docm`, `.xlsm`...):** `[]` (không phát hiện).

### 4.3 Tách bạch `filename_page_hint` và `verified_page_count` cho 188 Tệp PDF
- **13 tập PDF thuộc `00B` (`ROOT_B`, tổng ~49,77 MB):** Gồm Tập 1 (6 phần: `p1-289` đến `p1091-1156`), Tập 2 (2 phần: `p1-550` đến `p551-1100`), và Tập 3 (5 phần: `p1-193` đến `p1124-1237`) — tổng cộng **3.493 trang theo gợi ý tên tệp (`filename_page_hint`)**. Tất cả đều được ghi nhận kích thước byte & `md5_checksum` xác thực từ Drive API, giữ `verified_page_count: null` và `extraction_status: "metadata_indexed_lazy_pdf"` (không tải hàng loạt vào bộ nhớ hay sao chép văn bản).
- **Xác minh thực nghiệm bộ đọc header PDF:** `scripts/verify-samples.py` đã kiểm tra 2 tệp PDF nhỏ không nhạy cảm thuộc nhánh `00` (`94.185 bytes` và `176.739 bytes`), xác nhận chữ ký `%PDF-1.5` và quét từ điển `/Type /Pages` → `/Count 8` (`verified_page_count = 8` trên 2 mẫu này; `186` PDF còn lại giữ `verified_page_count = null` trung thực).

---

## 5. Phân tích Bảng Tracker 25 Tabs & Quy tắc Trung thực Thời gian

Công cụ `scripts/parse-tracker.py` đã trích xuất toàn bộ **25 tabs** của bảng `MT & Tài năng trẻ | Việt Nam và quốc tế 2026–2027`:
- **Cấu trúc 25 tabs:** `1` tab `Tổng quan` + `1` tab `Danh mục` + **`22` tab chi tiết công ty** (`Unilever`, `Nestlé`, `Suntory PepsiCo`, `HEINEKEN`, `Vinamilk`, `Masan Consumer`, `Techcombank`, `Viettel`, `FPT Telecom`, `VNG`, `L’Oréal`, `P&G`, `Sea - Shopee`, `FrieslandCampina`, `DBS`, `SGX Group`, `AB InBev`, `Standard Chartered`, `Swire`, `Mastercard`, `HSBC`, `Hang Seng`) + `1` tab `Nguồn` (**`45` mã nguồn đối chiếu** kèm URL cổng tuyển/JD chính thức).
- **Tổng số chương trình:** **`30` chương trình** (`16` tại thị trường **Việt Nam**, `14` tại thị trường **Quốc tế**), khớp 100% với khối hồ sơ chi tiết và vòng tuyển dụng (`rounds`, `tracks`, `eligibility`) ở 22 tab công ty.
- **Bảo vệ dữ liệu cá nhân:** Chỉ đọc các cột **`A..M`** của tab `Danh mục`; các cột **`N..P`** (Tiến độ cá nhân, Ngày nhắc, Ghi chú cá nhân) bị bỏ qua ngay ở vòng lặp XML `<c>`, đảm bảo `0%` dữ liệu cá nhân lọt vào `.local-data/manifests/tracker-programs.json` hay `scripts/fixtures/public-tracker-programs.json`. Trong fixture công khai, mã định danh bảng tính được thay bằng hằng số khử định danh `"authorized_tracker_sheet_2026_11_27"`.
- **Đối soát trạng thái thời gian (`source_reviewed_at = 2026-11-27` so với ngày hiện tại `2026-12-22`, múi giờ `Asia/Ho_Chi_Minh`):**
  - Không bao giờ hiển thị nhãn `"Đang mở"` của ngày `27/11/2026` như trạng thái mở theo thời gian thực và tuyệt đối không tự bịa ngày mở/đóng khi nguồn ghi `"—"`.
  - **`closed_by_deadline` (`20` chương trình):** Gồm `15` chương trình đã đóng tại ngày rà soát cộng với **`5` chương trình** từng ghi `"Đang mở"` ngày `27/11/2026` nhưng có hạn nộp đã qua trước ngày `22/12/2026` (*Unilever UFLP VN* hạn `30/11/2026`, *SGX Group MA Technology* hạn `30/11/2026`, *Hang Seng MT* hạn `30/11/2026`, *HSBC Issuer Services Graduate* hạn `04/12/2026`, *Nestlé NSLP* hạn `19/12/2026`).
  - **`needs_reverification` (`5` chương trình):** Các chương trình có mốc lịch còn hiệu lực hoặc đang cần kiểm tra cổng (*Suntory PepsiCo MT 2027* hạn `31/12/2026`, *Standard Chartered Beijing* hạn `31/12/2026`, *Standard Chartered Dubai* hạn `31/01/2027`, *SGX Group MA Business* `01/12/2026–15/01/2027`, *P&G LEAD GEN Sales Intern* mở `07/10/2026` chưa công bố hạn đóng). Giao diện hiển thị rõ `ui_verification_notice_vi`: `"Nguồn ghi ngày 27/11/2026: ... — Cần xác minh lại trên cổng chính thức"`.
  - **`unverified` (`5` chương trình):** Cả ngày mở lẫn hạn nộp đều chưa xác minh (`"—"`): *AB InBev GMT Europe*, *DBS MA Technology, AI & Data Science*, *VNG Tech Fresher*, *Mastercard Launch Program*, *FPT Telecom Sinh viên Công nghệ Tập sự 2026*.

---

## 6. Quy tắc Phân loại Bản quyền (`rights_status` & `visibility`)

| Nhóm nguồn | `rights_status` | `visibility` mặc định | Cơ chế hiển thị trong Folio MT |
|---|---|---|---|
| Thư mục `03` (CV & hồ sơ riêng) | `private_excluded` | `private_excluded` | Bị chặn hoàn toàn từ bước quét; không lưu tệp con, không đưa vào DB. |
| Shortcut trỏ ra ngoài `ROOT_A`/`ROOT_B` (`09`, `04`, `06`) | `restricted_external_shortcut` | `restricted` | Không duyệt thư mục đích; lưu cảnh báo đối soát cho Admin. |
| Khóa học thương mại (`05`), sách bản quyền (`02`), Đại toàn thư (`00B`), bộ đề/ZIP bên thứ ba (`06` ZIP, `07`, `08`) | `restricted_third_party` | `restricted` | Không sao chép văn bản hay giải nén đề thi vào hệ thống; ngân hàng câu hỏi luyện tập trên ứng dụng dùng 100% nội dung tự soạn (`authored_original`). |
| Tài liệu hướng dẫn công khai / bộ sưu tập chờ rà soát (`00`, `01`, `04`, `06`) | `link_only_drive_acl` / `pending_owner_review` | `restricted` (chờ Admin duyệt) | Khi Admin chạy duyệt metadata, chỉ hiển thị thẻ tiêu đề + vòng ôn + liên kết mở trực tiếp trên Google Drive (giữ nguyên lớp kiểm soát ACL gốc của Drive). |
| Bảng Tracker 25 tabs (đã cắt bỏ cột `N–P`) | `owner_curated_public_facts_with_private_cols_stripped` | Công khai trong nhóm beta | Nạp từ `scripts/fixtures/public-tracker-programs.json` kèm `verification_status` và URL cổng tuyển chính thức. |

---

## 7. Hướng dẫn Vận hành CLI (Dry-Run, Duyệt Metadata, Đối soát & Quét Bí mật)

Toàn bộ lệnh được chạy từ thư mục gốc dự án:

```powershell
# 1. Phân tích lại bảng Tracker 25 tabs (Python stdlib 100%, không cần pip)
py -3 scripts/parse-tracker.py

# 2. Quét kiểm kê chỉ đọc Google Drive (tận dụng cache cục bộ hoặc thêm --refresh để quét mới)
node scripts/inventory-drive.mjs

# 3. Kiểm định an toàn infolist() tệp ZIP và xác minh header 2 mẫu PDF nhỏ
py -3 scripts/verify-samples.py

# 4. Chạy báo cáo kiểm thử nhập liệu (Dry-Run — không ghi trạng thái duyệt, cập nhật summary khử định danh)
node scripts/import-dry-run.mjs --dry-run

# 5. Duyệt các thẻ metadata an toàn thuộc nhóm pending_review vào sổ cái cục bộ
node scripts/import-dry-run.mjs --approve-safe-metadata

# 6. Đối soát lũy đẳng (Idempotent Reconcile theo source_id + checksum/revision, bảo toàn tiến độ đọc)
node scripts/import-dry-run.mjs --reconcile

# 7. Quét bảo mật toàn bộ repo (đảm bảo 0 Drive ID thực, 0 API key/JWT service_role, 0 tên tệp CV cá nhân)
node scripts/secret-scan.mjs
```


## Kiểm tra lại ngày 22/12/2026

Kết nối Google Drive của phiên hardening trả 404 khi đọc metadata của ROOT_A, ROOT_B, mục lục và tracker. Phiên trình duyệt đã đăng nhập đọc được hai root và xác nhận:

- ROOT_A hiển thị 12 mục trực tiếp, gồm thư mục 00B và tài liệu mục lục. Nhánh CV 03 giữ ngoài kiểm kê nội dung.
- ROOT_B hiển thị 13 PDF và breadcrumb xác nhận thuộc ROOT_A. Giữ một bản ghi canonical cho mỗi tệp.
- Nhánh 00 hiển thị 28 PDF, tăng 8 so với số 20 ghi trong báo cáo bàn giao. Chưa đối chiếu ID và revision để nhận diện từng tệp thay đổi.
- Tổng số trang vật lý đã xác minh và quyền nhập từng mục vẫn chưa có. Tracker chưa được đọc lại. Chưa có mục nào được nhập.

Hai chế độ dry-run và reconcile trên manifest mẫu báo 8 mục phát hiện, 7 mục duy nhất, 1 trùng, 1 loại trừ riêng tư, 2 hạn chế, 1 chờ duyệt và 0 nhập. Bước tiếp theo là dùng kết nối Drive API có quyền đọc đúng bốn nguồn, kiểm kê chỉ đọc và đối soát với catalogue staging.
