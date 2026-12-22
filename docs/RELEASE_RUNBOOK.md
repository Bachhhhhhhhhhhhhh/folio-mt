# Phát hành Folio MT

Trạng thái hiện tại **NO_GO**. Nhánh xét duyệt dùng `feat/folio-mt-build` làm base vì đây là nhánh mặc định đã xác minh trên GitHub. GitHub Deployments chưa trả về bản triển khai. Dashboard Vercel không tìm thấy dự án Folio trong phạm vi đang truy cập. Project Supabase duy nhất hiện thấy đang tạm dừng và chưa có liên kết được xác minh với Folio.

## Chuẩn bị staging

1. Xác nhận project Vercel và Supabase staging hiện có. So đối chiếu repo, nhánh production, vùng, project ref và commit. Kiểm tra staging tách production trước mọi phép ghi.
2. Kiểm kê migration và bucket hiện có. Trước khi áp dụng SQL, xác minh phạm vi sao lưu PostgreSQL và Storage, diễn tập khôi phục trên staging, lưu bằng chứng và xác nhận quyền thay đổi. Dùng migration history của Supabase làm căn cứ. Nếu `0001` đã chạy thì giữ nguyên lịch sử và đối chiếu schema đang tồn tại.
3. Trên staging, áp dụng các migration chưa có theo thứ tự `0001`–`0004`. Phiên bản `0001` trong nhánh này giữ các hàm Auth có sẵn. `0004` yêu cầu bucket `personal-docs` riêng tư. Nếu bucket đã tồn tại, đối chiếu MIME và giới hạn dung lượng trước khi thử ghi.
4. Cấp login PostgreSQL riêng cho Folio, với quyền thành viên của `folio_runtime` để có thể chuyển role trong transaction. Xác minh login không có quyền superuser, BYPASSRLS, CREATEDB, CREATEROLE hoặc service_role. Web cần URL PostgreSQL pooler dùng login này trong `FOLIO_DATABASE_URL`, đặt server-side. Nếu cần CA cho endpoint, cấu hình PEM trong `FOLIO_DATABASE_CA`. Giữ cùng project với `NEXT_PUBLIC_SUPABASE_URL` và publishable key.
5. Cấu hình Google OAuth cho staging với callback web và `foliomt://auth/callback`. Đặt URL gốc staging chính xác trong `NEXT_PUBLIC_APP_URL`. Cấp quản trị lần đầu qua địa chỉ được chủ dự án xác nhận, và đặt khóa riêng server `FOLIO_SESSION_SIGNING_SECRET` để cấp link CV. Native dùng URL API staging cùng project Auth.
6. Xác nhận catalogue được phép và danh sách chương trình có nguồn được duyệt. Fixture địa phương được nạp bởi PGlite và không tự chép sang staging.
7. Triển khai preview từ commit đã review trên project hiện có. Xác minh commit, domain, root, biến môi trường, DB target và deployment protection. Dùng hai người dùng staging và fixture tổng hợp để chạy ma trận trong [QUALITY_GATE.md](./QUALITY_GATE.md).

## Production và khôi phục

Trước release, giữ bản sao DB/Storage đã kiểm thử khôi phục, xác nhận SHA, preview, đường rollback, quyền nguồn và chấp thuận của chủ dự án. Áp dụng migration và promote production theo thứ tự đã diễn tập. Đối chiếu SHA trên GitHub, deployment và domain thật sau mỗi lần chuyển. Smoke production với tài khoản test riêng và theo dõi lỗi.

Nếu bản mới lỗi, promote lại deployment tương thích đã xác minh và dừng ghi mới nếu có rủi ro mất dữ liệu. Các migration mới bổ sung role, function và chính sách. Không tự gỡ chúng trong lúc khẩn cấp hoặc dùng rollback SQL phá dữ liệu. Khi cần khôi phục dữ liệu, diễn tập từ bản sao trong môi trường an toàn trước.

PWA dùng HTTPS. Safari iOS có **Thêm vào Màn hình chính** trong menu Chia sẻ. Chrome Android dùng **Cài đặt ứng dụng** khi menu khả dụng. Xác minh launch, update và offline trên thiết bị thật sau khi có URL. Android APK và iOS/TestFlight cần EAS project hiện có, signing và bằng chứng cài/chạy.


Tham chiếu triển khai [kết nối PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres), [cookie SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) và [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/).
