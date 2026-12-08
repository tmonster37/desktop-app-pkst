# MAIN Smart Parking Desktop UI Redesign Implementation Plan

**Mục tiêu** — Hiện đại hóa UI Desktop phục vụ ca trực và quản trị, giữ contract của Electron và backend.

**Kiến trúc** — Thay đổi renderer bằng semantic CSS và shared components hiện có. Các trang tiếp tục dùng route guard, preload bridge, TanStack Query và preferences hiện hành.

**Phạm vi** — Brief MAIN Smart Parking Desktop UI/UX Redesign và [kiểm toán bản cơ sở](UI_UX_AUDIT.md). Bản v0 nằm ở `desktop/out/ui-redesign-v0.html`.

- [x] Chuẩn hóa `styles/tokens.css`, `themes.css`, `global.css`, `components.css` và các primitive trong `components/ui/`. Kiểm tra focus, loading, empty và error trong theme sáng/tối.
- [x] Cập nhật `layout/`, `styles/layout.css` và cấu hình nhóm điều hướng. Kiểm tra quyền route, thu gọn, thao tác bàn phím và overflow ở 1024 × 700.
- [x] Cập nhật Login, Dashboard và Parking Monitor cùng CSS riêng. Kiểm tra form thật, dữ liệu thiếu hoặc cũ, màu trạng thái và số request cho cache occupancy dùng chung.
- [x] Áp dụng shared components cho Management, Operations, Settings. Kiểm tra phân biệt lượt quét và phiên đỗ, CRUD, phân trang, CSV, phân quyền, thiết bị và cấu hình giám sát.
- [x] Chạy typecheck, lint, build, API, unit, Electron smoke và Playwright. Chụp ảnh trước/sau, kiểm tra các kích thước theo brief và ghi rõ fixture hay backend thật.
- [x] Cập nhật Design System, Project Status và Testing. Kiểm Git diff, xác minh baseline Day 13 và thay đổi redesign trước khi commit hoặc mở PR.

## Triển khai

- Sidebar có nhóm Phân tích và khu vực tài khoản. Header thu gọn breadcrumb và tên người dùng trên cửa sổ hẹp để giữ các điều khiển. Vùng nội dung có một thanh cuộn dọc cấp màn hình.
- Login giữ bố cục hai vùng và biểu mẫu xác thực thật, điều chỉnh tỷ lệ vùng thương hiệu và sơ đồ minh họa.
- Dashboard đưa KPI ra khỏi panel, đặt donut cạnh danh sách xem nhanh vị trí và đưa số phiên đang mở vào phần giám sát. Bỏ panel xu hướng 7 ngày chưa có số liệu. Sơ đồ xem nhanh đọc cùng snapshot, nên không phát sinh request.
- Parking Monitor dùng chung nhãn trạng thái với Dashboard, giữ bộ lọc và chuyển Sơ đồ/Danh sách, bổ sung thanh làn xe/cổng (`↑ Cổng vào`, `Làn xe chính · Sơ đồ logic`, `Cổng ra ↑`). Chi tiết nằm cạnh sơ đồ ở viewport đủ rộng.
- Xe vào/ra, RFID, Người dùng, Giao dịch, Nhật ký, Thiết bị, Báo cáo dùng theme và bảng chung. Bảng Người dùng hiển thị avatar chữ cái đầu; Thiết bị IoT hỗ trợ chuyển chế độ Lưới/Bảng kèm chu kỳ tự làm mới; các luồng, bộ lọc và mutation hiện có tiếp tục do từng trang sở hữu.
- Cài đặt cải thiện thao tác tab bằng bàn phím và tiếp tục dùng tùy chọn đã lưu của Day 13.

## Bằng chứng và giới hạn

Ảnh trước nằm trong `desktop/out/before`. Playwright Electron chụp 24 ảnh Dashboard và Parking Monitor ở sáu viewport CSS, hai theme, lưu trong `desktop/out/after` khi bàn giao cục bộ. Các ảnh kiểm thử dùng fixture và được che tên tài khoản trong ma trận ảnh sau.

Chưa có bằng chứng tích hợp Spring Boot/PostgreSQL thật, ESP32 thật, bản installer Windows hoặc kiểm thử từng nút của mọi màn hình ở cả sáu kích thước. Tỷ lệ sử dụng hiển thị chưa xác định khi cảm biến thiếu dữ liệu. Báo cáo và biểu đồ dùng các nguồn dữ liệu có sẵn. Xem [kết quả kiểm thử](../../docs/TESTING.md).
