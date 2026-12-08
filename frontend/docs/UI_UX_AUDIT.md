# Báo cáo Kiểm toán UI/UX — MAIN Smart Parking Website

**Ngày kiểm toán:** 08-12-2026  
**Nhánh:** `feature/web-ui-ux-redesign`  
**Phạm vi:** `frontend/` (`src/app/layout.tsx`, `src/app/globals.css`, `src/components/ParkingApp.tsx`, `src/lib/api.ts`, `src/lib/useResource.ts`)  
**Ảnh chụp hiện trạng (Before):** `frontend/docs/screenshots/before-*.png`

---

## 1. Tổng quan hiện trạng

Website sử dụng Next.js 16 App Router (`src/app/[[...slug]]/page.tsx`) kết xuất client shell `ParkingApp.tsx` (1.981 dòng) cùng một file `globals.css` (1.523 dòng). Toàn bộ luồng nghiệp vụ (đăng ký, đăng nhập, CSRF, session cookie, polling 3 giây có tạm dừng khi tab ẩn, thẻ RFID, gói gia hạn, thanh toán mock/payOS, lịch sử đỗ xe, quản trị người dùng/thẻ/thanh toán/thiết bị/nhật ký quét/audit) đã hoạt động ổn định.

Tuy nhiên, giao diện hiện tại bộc lộ nhiều hạn chế lớn về kiến trúc UI, khả năng sử dụng trên thiết bị di động, hệ thống màu thương hiệu, khả năng truy cập (WCAG AA) và trực quan hóa dữ liệu.

---

## 2. Phân loại vấn đề (P0 / P1 / P2)

### Mức P0 — Ảnh hưởng nghiêm trọng đến khả năng sử dụng & độ ổn định

1. **P0-1 · Mobile Navigation chiếm cố định 74px và trùng icon không nhãn (`globals.css:1260-1296`):**
   - Ở màn hình `≤ 800px` (kể cả điện thoại `390×844` và `320×568`), `.sidebar` giữ cố định `width: 74px`, chiếm 19–23% chiều ngang màn hình, ẩn toàn bộ chữ (`font-size: 0`) nhưng không có Mobile Drawer hay Tooltip.
   - 10 mục điều hướng chỉ dùng 5 icon lặp lại (3 mục dùng chung icon đồng hồ `history`, 3 mục dùng chung icon thẻ `card`, 2 mục dùng chung icon `user`), khiến người dùng trên điện thoại/tablet không thể phân biệt `Lịch sử đỗ xe`, `Nhật ký quét` và `Nhật ký quản trị`.
2. **P0-2 · Nguy cơ crash runtime khi xem chi tiết Audit Log (`ParkingApp.tsx:1973-1975`):**
   - `JSON.parse(selected.beforeJson)` được gọi trực tiếp không kiểm tra `null` hoặc `try/catch`. Với các bản ghi tạo mới (`beforeJson === null`), mở modal chi tiết sẽ ném lỗi runtime làm vỡ giao diện.
3. **P0-3 · Kích thước chữ vi phạm nghiêm trọng khả năng đọc & WCAG AA trên Mobile (`globals.css:1403-1522`):**
   - Nhiều nhãn và badge trên mobile bị ép xuống `6px`, `7px`, `8px`, `9px` (`.slot-top span { font-size: 6px }`, `.lane { font-size: 7px }`, `footer { font-size: 7px }`, `.slot .badge { font-size: 8px }`), không thể đọc trên điện thoại thực tế.
4. **P0-4 · Không đồng bộ nhận diện thương hiệu & thiếu hoàn toàn Dark Mode:**
   - Website dùng bảng màu xanh rêu cũ (`#20775c`, `#153e32`, `#f6f8f7`) và font `Arial`, lệch hẳn với Design System chuẩn của hệ sinh thái MAIN Smart Parking (`Indigo #4F46E5`, `Sidebar #111827`, `Slate #0F172A / #64748B`, `Cyan Accent #06B6D4`, `Inter / Geist`).
   - Hoàn toàn chưa hỗ trợ Dark Mode / System Theme, gây chói mắt cho nhân viên trực vận hành ban đêm và không dùng biến màu semantic cho biểu đồ/bảng/modal.

### Mức P1 — Cần cải thiện để nâng cao trải nghiệm vận hành & người dùng

1. **P1-1 · Hardcode sức chứa bãi xe trên Dashboard (`ParkingApp.tsx:576, 595`):**
   - Hiển thị cứng `/ 3` và `o?.unknownCount ?? 3` thay vì tính động từ `o?.capacity ?? o?.slots?.length`.
2. **P1-2 · Thiếu màn hình trung tâm Parking Monitor (`/parking`) & Reports (`/reports`):**
   - Sơ đồ bãi xe trên Dashboard chỉ hiển thị tĩnh, không click chọn slot để xem chi tiết thời điểm cảm biến báo (`reportedAt`, `reportedState`), không có tìm kiếm mã vị trí, lọc trạng thái hay chuyển đổi Map/List view.
   - Chưa có màn hình Báo cáo & Phân tích (`/reports`) trực quan hóa tỷ lệ lấp đầy (Donut Chart) và số liệu phiên/lượt quét thực tế từ `totalElements` (Bar Chart) kèm xuất CSV.
3. **P1-3 · Trải nghiệm Form, Loading & Feedback còn sơ sài:**
   - Ô mật khẩu ở `Login`, `Register` và `Profile` không có nút ẩn/hiện mật khẩu.
   - `DataTable` chỉ hiện dòng chữ `"Đang tải dữ liệu…"` thay vì Skeleton Loading giữ ổn định bố cục.
   - Sidebar trên Desktop/Laptop không hỗ trợ thu gọn (Expand/Collapse) để mở rộng không gian bảng dữ liệu.
4. **P1-4 · Bộ icon tự vẽ hạn chế (`ParkingApp.tsx:46-73`):**
   - Chỉ có 9 đường path SVG đơn giản, thiếu ngữ nghĩa rõ ràng cho từng nhóm chức năng (giám sát bãi, thiết bị IoT, thanh toán, báo cáo, cài đặt, cảnh báo, bộ lọc).

### Mức P2 — Cải tiến thẩm mỹ, kiến trúc mã nguồn & hoàn thiện sản phẩm

1. **P2-1 · Monolith Component & Hardcoded CSS (`ParkingApp.tsx` + `globals.css`):**
   - Gần 2.000 dòng JSX và hơn 50 mã màu hex rời rạc trong một file gây khó bảo trì. Cần tách hệ thống Design Tokens (Light/Dark), Shared UI Components, Layout (Sidebar/Header/MobileDrawer) và các màn hình nghiệp vụ rõ ràng mà vẫn bảo toàn 100% hợp đồng route/API/E2E.
2. **P2-2 · Typography & Tabular Numbers:**
   - Số liệu KPI, đồng hồ đếm ngược QR thanh toán, tiền tệ VND và thời gian chưa bật `font-variant-numeric: tabular-nums`, gây nhảy chữ khi cập nhật thời gian thực.
3. **P2-3 · Phân tách trải nghiệm User Portal vs Admin Operations:**
   - Người dùng thường (`USER`) cần giao diện gọn nhẹ, ưu tiên thao tác nhanh trên điện thoại (xem chỗ trống, trạng thái thẻ cá nhân, gia hạn QR, lịch sử gửi xe), trong khi `ADMIN` cần trung tâm điều hành đầy đủ công cụ lọc, tra soát và xuất CSV.
