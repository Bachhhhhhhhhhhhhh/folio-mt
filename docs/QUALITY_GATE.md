# Ma trận nghiệm thu

Trạng thái là kết quả của checkpoint trên nhánh hardening. Fixture local sử dụng PostgreSQL/PGlite và tài khoản tổng hợp. Bằng chứng chi tiết trong [QA.md](./QA.md).

| ID | Phạm vi | Kết quả và bằng chứng |
| --- | --- | --- |
| AUTH-01 | Google OAuth | BLOCKED. Chưa xác minh được project, callback và consent trên staging. |
| ACL-01 | Tenant isolation | BLOCKED cho Supabase Data API. RLS PGlite và browser fixture kiểm tra từ nhiều tài khoản. |
| ACL-02 | Group và Storage | BLOCKED cho Storage thật. Có kiểm thử RLS nhóm, CV qua Chromium và migration Storage với bảng mô phỏng trên PostgreSQL/PGlite. |
| SYNC-01 | Nhiều thiết bị | BLOCKED trên cloud. Chromium đã chạy hai context cùng UID trên fixture. |
| TODAY-01 | Dashboard | Kiểm thử fixture đã mở CTA. NOT_RUN cho toàn bộ dữ liệu và trường hợp rỗng. |
| ROAD-01 | Lộ trình | Kiểm thử fixture đã lưu mục tiêu. NOT_RUN cho toàn bộ vòng đời milestone. |
| LIB-01 | Thư viện | Kiểm thử fixture tìm không dấu, bookmark, highlight và đọc tiếp. BLOCKED cho PDF/Drive được duyệt. |
| IMP-01 | Drive import | BLOCKED. Kết nối API trả 404. Đã kiểm tra danh sách lớp đầu của hai root bằng trình duyệt. Chờ đối soát đệ quy, quyền và trang vật lý. |
| TRACK-01 | Tracker | Fixture chạy trên Chromium. BLOCKED cho đối soát chương trình và link chính thức. |
| QUIZ-01 | Practice | NOT_RUN toàn bộ practice, giải thích và kỹ năng. |
| QUIZ-02 | Timed mock | Fixture kiểm tra đáp án ẩn và chấm điểm. NOT_RUN toàn bộ deadline/reload trên cloud. |
| CASE-01 | Case Lab | Fixture kiểm tra mở lời giải sau nộp. NOT_RUN toàn bộ rubric và draft. |
| INT-01 | Interview và AC | Fixture STAR và CV. NOT_RUN toàn bộ AC/rubric. |
| PLAN-01 | Planner | NOT_RUN luồng lịch, reminder, focus timer và reconnect. |
| NOTE-01 | Notes | Fixture kiểm tra lưu, khử nội dung không an toàn và xung đột. NOT_RUN toàn bộ retry/export. |
| SRS-01 | Flashcards | Fixture kiểm tra thẻ và một lượt SRS. NOT_RUN đủ bốn rating và reload. |
| INS-01 | Insights | NOT_RUN đối chiếu thành phần thống kê với dữ liệu gốc. |
| GROUP-01 | Study groups | Fixture RLS cho chia sẻ/revoke. NOT_RUN toàn bộ vòng đời mời. |
| SETTINGS-01 | Settings | NOT_RUN export, erase và timezone qua hai thiết bị. |
| AI-01 | AI Coach | BLOCKED. Chưa cấp cấu hình và quyền dữ liệu staging. |
| UX-01 | Desktop/tablet | Chromium/Axe và screenshot đối với tuyến có trong suite. NOT_RUN toàn bộ bàn phím/tuyến. |
| UX-02 | Mobile browser | Chromium responsive fixture. NOT_RUN trên Safari/thiết bị thật. |
| PERF-01 | Hiệu năng | NOT_RUN phép đo baseline/after tương đương. |
| PWA-01 | PWA | Có smoke local production cho manifest/cache/offline. BLOCKED cho HTTPS preview và cài trên thiết bị. |
| NATIVE-01 | Android | Expo Doctor 20/20 và export Hermes thành công. BLOCKED cho build, ký, cài và OAuth thiết bị. |
| NATIVE-02 | iOS | Expo Doctor 20/20 và export Hermes thành công. BLOCKED cho simulator hoặc thiết bị ký. |
| CI-01 | Build và CI | Xem kết quả lệnh trong [QA.md](./QA.md) và GitHub Actions của PR. |
| REL-01 | Release | BLOCKED. Thiếu preview và cổng staging, chưa có phê duyệt production. |
