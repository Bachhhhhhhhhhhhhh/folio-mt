# FOLIO MT — DESIGN SYSTEM (Editorial Forest Minimalism)

## 1. Triết lý thị giác
Folio MT kết hợp sự tập trung học thuật của **Apple Books / NotebookLM** với tốc độ điều hướng chuẩn mực của **Linear**:
- **Không AI Slop:** Tuyệt đối không dùng gradient tím/neon, glassmorphism loè loẹt, đổ bóng dày, blob trang trí, biểu đồ giả, câu khẩu hiệu sáo rỗng hay trang thẻ lưới lặp lại vô hồn.
- **Ưu tiên độ đọc & mật độ thông tin hợp lý:** Khoảng cách theo hệ cơ số `4 / 8 / 12 / 16 / 24 / 32 / 48`, đường viền mảnh `1px` (`#DFE3DB` ở chế độ Sáng, `#38433A` ở chế độ Tối), độ rộng cột đọc giới hạn `72ch` với `Source Serif 4` hỗ trợ đầy đủ dấu tiếng Việt.

---

## 2. Bảng màu ngữ nghĩa & Kiểm chứng tương phản WCAG 2.2 AA

Dùng chung qua `packages/design/src/index.ts` (Native Mobile) và CSS Variables trong `apps/web/src/styles/globals.css`:

| Token | Light Mode | Dark Mode | Tỷ lệ tương phản kiểm chứng |
|---|---|---|---|
| `bg` | `#F8F9F6` | `#151916` | Nền giấy ấm dịu mắt khi đọc lâu |
| `surface` | `#FFFFFF` | `#202622` | Bề mặt thẻ / bảng |
| `subtleSurface` | `#F0F2ED` | `#28302B` | Vùng phụ trợ / thanh lọc |
| `text` | `#263C30` | `#EBEFE9` | `11.5:1` (Light AAA) · `14.8:1` (Dark AAA) |
| `textSecondary` | `#53635C` | `#ADB9AE` | `5.9:1` (Light AA) · `7.4:1` (Dark AAA) |
| `primary` | `#3B5D46` | `#A4C5A4` | Nút chính (`onPrimary`: `#FFFFFF` `7.2:1` / `#152118` `9.1:1`) |
| `accent` | `#DCE6DD` | `#2C382F` | Trạng thái đang chọn (`selected`) |
| `border` | `#DFE3DB` | `#38433A` | Đường chia cấu trúc |
| `danger` | `#B42318` | `#F97066` | `6.28:1` trên nền sáng · `6.4:1` trên nền tối |
| `focusRing` | `#527C5F` | `#84B089` | Outline bàn phím `2px` rõ nét |

---

## 3. Hệ thống điều hướng thích ứng (Responsive Architecture)

1. **Desktop (`>= 1024px`):**
   - Thanh bên (`238px`, có nút thu gọn về `68px`), nhóm rõ 3 cụm: *Trọng tâm*, *Học liệu & Luyện thi*, *Ứng tuyển & Nhóm*.
   - Phím tắt `Ctrl/Cmd + K` mở hộp chuyển nhanh.
   - Bố cục trang tùy biến theo bản chất tác vụ:
     - **Today:** 2 cột bất đối xứng (`7 : 5`).
     - **Library Reader & Case Studio:** Split-pane 2 khung song song.
     - **Applications Tracker:** Bảng dữ liệu có cấu trúc (`<table>`) với huy hiệu xác minh nguồn.
2. **Tablet (`768px – 1023px`):**
   - Thanh trên gọn + ngăn kéo trượt (Slide-over Drawer) có khóa tiêu điểm và đóng bằng phím `Esc`.
3. **Mobile (`<= 767px`, kiểm thử xuống tận `320px`):**
   - Thanh điều hướng đáy cố định 5 điểm đến (`Hôm nay`, `Học liệu`, `Luyện thi`, `Theo dõi`, `Mở rộng`) kèm thanh chuyển phân hệ con ngang không tràn khung (`scrollWidth <= clientWidth`).
   - Toàn bộ vùng chạm tương tác đạt tối thiểu `44×44 CSS px / dp` và tôn trọng `env(safe-area-inset-bottom)`.
