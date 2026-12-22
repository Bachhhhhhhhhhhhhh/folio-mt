# ADR-002: Chính sách Bản quyền, Quyền riêng tư & Kiểm kê Nguồn Google Drive

- **Trạng thái:** Accepted
- **Ngày:** 2026-12-22

## Bối cảnh
Kho tài liệu gốc của chủ dự án trên Google Drive gồm nhiều nhóm tài liệu có bản chất pháp lý và quyền riêng tư rất khác nhau:
- Hồ sơ cá nhân nhạy cảm (`03. CV & Hồ sơ MT cá nhân`).
- Tài liệu khóa học thương mại (`05. CASE MASTERY — Tomorrow Marketers`), sách casebook quốc tế (`Case in Point`, `Cracked It`, Ross/Kellogg, Wharton...), bộ đề thi thử từ bên thứ ba (JobTestPrep, SHL, BIG4 ZIP).
- Shortcut dẫn sang thư mục có thể nằm ngoài phạm vi hai root được cấp (`09. GIẢI CASE STUDY`).
- Bảng tổng hợp chương trình MT 25 tabs (`MT & Tài năng trẻ | Việt Nam và quốc tế 2026–2027`) có chứa cột kế hoạch cá nhân `N–P` và mốc rà soát `27/11/2026`.

## Quyết định
1. **Chỉ đọc tuyệt đối (`gdrive readonly`):** Không bao giờ sửa tên, di chuyển, xóa hay thay đổi quyền chia sẻ trên Drive của người dùng.
2. **Loại trừ cứng thư mục cá nhân (`03. CV & Hồ sơ MT cá nhân`):** Ngay khi gặp thư mục `03`, đánh dấu `excluded_private` ở cấp thư mục và **không liệt kê, không tải, không lập chỉ mục** bất kỳ tệp con nào bên trong.
3. **Khử trùng lặp `ROOT_B` lồng trong `ROOT_A`:** Duy trì tập `visitedIds` theo canonical Drive file ID; mọi nhánh đã duyệt không quét lại và ghi rõ quan hệ `nested_root` trong báo cáo đối soát.
4. **Kiểm soát Shortcut ngoài phạm vi (`09. GIẢI CASE STUDY`):** Chỉ kiểm tra metadata của shortcut; nếu `targetId` có `parents` nằm ngoài tập thư mục thuộc `ROOT_A`/`ROOT_B`, dừng ngay, không duyệt nội dung đích và gắn trạng thái `unresolved_out_of_scope_shortcut`.
5. **Tách biệt Manifest riêng tư và Mã nguồn Repo:**
   - Manifest chi tiết chứa Drive File ID thực và tên tệp riêng được lưu tại `.local-data/manifests/` (đã khóa trong `.gitignore` và kiểm tra bằng `scripts/secret-scan.mjs`).
   - Trong repo chỉ lưu schema mẫu đã khử định danh (`scripts/schemas/manifest.sample.json`) và dữ liệu danh mục chương trình MT công khai (đã cắt bỏ hoàn toàn cột cá nhân `N–P`).
6. **Chính sách hiển thị học liệu & câu hỏi:**
   - Mọi mục tài liệu từ Drive mặc định có `visibility = 'restricted'` và `rights_status = 'link_only_drive_acl'` hoặc `'pending_owner_review'`; chỉ khi Admin duyệt mới xuất hiện trong catalog nhóm dưới dạng thẻ metadata + liên kết mở trực tiếp trên Google Drive (giữ nguyên lớp kiểm soát quyền của Drive).
   - Hệ thống bài tập Aptitude, Case Lab và Interview sử dụng **100% câu hỏi/tình huống tự soạn nguyên bản (`authored_original`)** kèm nhãn minh bạch, không sao chép nguyên văn bộ đề thương mại.
7. **Tính trung thực về thời gian của Tracker:**
   - Lưu nguyên văn `original_date_text`, `source_reviewed_at = '2026-11-27'`, `timezone = 'Asia/Ho_Chi_Minh'`. Các chương trình ghi `"Đang mở"` tại ngày 27/11/2026 nhưng chưa có hạn đóng cụ thể hoặc đã qua mốc thời gian hiện tại (`2026-12-22`) được gắn `verification_status = 'needs_reverification'` ("Cần xác minh lại trên cổng chính thức") thay vì khẳng định đang mở theo thời gian thực.
