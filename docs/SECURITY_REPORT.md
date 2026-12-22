# Rà soát bảo mật

| Mức | Phạm vi | Xử lý và bằng chứng |
| --- | --- | --- |
| Cao | Dữ liệu cloud | Xác thực Supabase trước đây vẫn dùng PGlite và hệ thống tệp cục bộ. Cloud giờ chọn PostgreSQL TLS, mỗi transaction đặt role và UID, và lưu CV trong private Storage. Đã kiểm tra local; staging là điều kiện phát hành. |
| Cao | Native và quyền thành viên | API xác minh access token tại Supabase. Expo lấy trạng thái thành viên từ API của workspace. Dev fixture yêu cầu bật tường minh, bị chặn khi có cấu hình cloud và trong production. |
| Cao | Phạm vi CV | Bucket cấm truy cập chéo theo UID và membership. Link ứng dụng còn kiểm tra CV đang được tham chiếu. Có bài E2E thay file và tài khoản thứ hai trong fixture. Cần xác minh policy qua Supabase Storage staging. |
| Trung bình | PWA và cache | Service worker chỉ giữ tài nguyên tĩnh công khai, cập nhật cache theo namespace riêng và dùng trang mất mạng tĩnh. Trang đã xác thực và API vẫn đi qua network. |
| Trung bình | Bootstrap cloud | Hàm cấp profile kiểm tra Auth user đã xác nhận email, đặt trong schema nội bộ và không ghi đè membership có sẵn. Kiểm thử PostgreSQL/PGlite dùng role thật của engine. |

Các cổng còn thiếu gồm Google OAuth và refresh/revoke thật, truy cập trực tiếp Data API và Storage từ hai tenant staging, hành vi rollback giữa lưu metadata và object Storage, thời gian cache khi đổi tài khoản, kiểm tra ingress giới hạn upload trên Vercel, và quét bundle native ký thật. Storage và PostgreSQL có vòng đời riêng. Sau gián đoạn cần đối soát các CV object chưa tham chiếu trong môi trường được phép, với log lỗi đã loại dữ liệu cá nhân.

Dữ liệu nhạy cảm gồm CV, ghi chú, kết quả, trạng thái hồ sơ, khóa OAuth và deployment. Giữ log, screenshot và manifest riêng tư trong phạm vi tài khoản đã cấp quyền.
