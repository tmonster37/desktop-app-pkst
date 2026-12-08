# Day 14 — Native Windows Features & Data Export

## 1. Kiến trúc IPC & Native Services ([src/main/native](../src/main/native))

Tất cả native API của Electron chạy trong Main Process, xác thực qua `assertTrustedSender` và schema Zod (`nativePreferencesPatchSchema`, `notifyRequestSchema`, `csvExportRequestSchema`, `traySessionSchema` tại [native/ipc.ts](../src/main/native/ipc.ts)), chỉ expose qua `window.parkingDesktop.native` ([preload/index.ts](../src/preload/index.ts)):

| Service | Vai trò | Cơ chế & Bảo mật |
| --- | --- | --- |
| [logger.ts](../src/main/native/logger.ts) | `ApplicationLogger` | Ghi vào `<userData>/logs/app.log`, xoay vòng theo kích thước `1 MB` (tối đa 3 bản `.1..3`), tự động ẩn `password`, `token`, `cookie`, `secret`, `JSESSIONID`. |
| [windowBounds.ts](../src/main/native/windowBounds.ts) | `validateWindowBounds` | Khôi phục kích thước, vị trí, `maximized`, kẹp tối thiểu `1024×700` và tự căn giữa màn hình chính nếu màn hình phụ bị ngắt kết nối. |
| [preferences.ts](../src/main/native/preferences.ts) | `NativePreferencesService` | Lưu `<userData>/native-preferences.json`, debounce lưu bounds `350 ms`, kiểm tra schema trước khi áp dụng. |
| [exportService.ts](../src/main/native/exportService.ts) | `exportCsvWithDialog` | Dùng `dialog.showSaveDialog` native, làm sạch tên file, xuất UTF-8 BOM `\uFEFF`, chống formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`), báo lỗi khi ghi thất bại hoặc hủy an toàn. |
| [notifications.ts](../src/main/native/notifications.ts) | `NotificationService` | Electron `Notification` kiểm tra cờ tổng + từng nhóm (`backend`, `device`, `capacity`, `rfid`, `test`), deduplication & cooldown (`NotificationDeduper`), chuyển trang đúng quyền khi nhấn. |
| [tray.ts](../src/main/native/tray.ts) | `TrayService` | Một `Tray` duy nhất dùng `resources/icon.png`, nhấn đúp để mở/restore cửa sổ, menu bám theo trạng thái đăng nhập & vai trò `ADMIN`/`USER`, dọn dẹp sạch khi thoát. |

## 2. Single Instance & Vòng đời Cửa sổ ([src/main/index.ts](../src/main/index.ts))

- `app.requestSingleInstanceLock()` chặn mở nhiều phiên song song; lần mở thứ hai kích hoạt sự kiện `second-instance` để khôi phục, hiện và focus cửa sổ đang chạy mà không làm mất trạng thái hoặc tạo thêm polling/DB session.
- **Minimize / Close / Quit:** Khi bật **Thu nhỏ xuống khay hệ thống** (`minimizeToTray`) hoặc **Đóng cửa sổ ẩn xuống khay** (`closeToTray`), cửa sổ được ẩn xuống System Tray và phát `native:window-visibility`. Lần đầu đóng cửa sổ xuống tray gửi một thông báo hướng dẫn; chọn **Thoát ứng dụng** từ Tray hoặc Settings đặt `isQuitting = true`, flush cấu hình, hủy Tray và thoát hẳn.

## 3. Chính sách Background Monitoring

- Mặc định `backgroundMonitoring = false`.
- Khi cửa sổ ẩn/thu nhỏ (`windowHidden = true`):
  - Nếu tắt: toàn bộ query polling trả về `false` (tạm dừng).
  - Nếu bật và người dùng đã xác thực: tái sử dụng engine `computeAdaptiveInterval` của Day 13 với chu kỳ chậm hơn (`Math.max(baseIntervalMs * 3, 15.000) ms`, trần `60.000 ms`), tiếp tục dừng ngay nếu gặp `401/403` hoặc đăng xuất.

## 4. Phím tắt ứng dụng & Xuất CSV/Excel

- **Phím tắt ([useNativeFeatures.ts](../src/renderer/src/hooks/useNativeFeatures.ts)):** `Ctrl+1..5` (Tổng quan / Bãi đỗ xe / Xe vào-ra / Thẻ RFID / Người dùng, kiểm tra RBAC), `Ctrl+,` (Cài đặt), `Ctrl+R` (Làm mới dữ liệu), `Ctrl+F` (Focus ô tìm kiếm), `Ctrl+E` (Kích hoạt nút `Xuất CSV` đang bật trên màn hình), `Escape` (đóng modal). Bị bỏ qua tự động khi đang nhập liệu trong `input`/`textarea`/`select`.
- **Xuất CSV:** Triển khai với Native Save Dialog cho **Thẻ RFID**, **Người dùng**, **Thiết bị IoT**, **Xe vào/ra**, **Báo cáo**, **Giao dịch**, **Nhật ký hệ thống** theo trang/bộ lọc hiện tại (không export mật khẩu/token).
- **Excel XLSX:** **OPTIONAL / NOT STARTED** (chưa thêm thư viện XLSX ngoài; không tạo nút giả).
