# Cài đặt ứng dụng (Day 11 → Day 14)

Settings tổ chức thành 7 tab với hỗ trợ điều hướng bàn phím: **Giao diện**, **Giám sát trực tiếp**, **Thông báo**, **Desktop**, **Kết nối backend**, **Tài khoản & Phiên** và **Giới thiệu**.

- **Giao diện & Sidebar:** Lưu theme Sáng/Tối/Hệ thống và trạng thái thu gọn sidebar cục bộ (`localStorage`).
- **Giám sát trực tiếp (Day 13):** Bật/tắt tự làm mới, chỉnh chu kỳ bãi đỗ (`2s–60s`), thiết bị/hoạt động (`10s–60s`) và **Khôi phục mặc định** (`parseMonitoringPreferences` validate đầu vào).
- **Thông báo & Desktop (Day 14):** Lưu trong `<userData>/native-preferences.json` qua IPC có Zod validation ([NATIVE_FEATURES](NATIVE_FEATURES.md)) gồm: bật/tắt thông báo Windows tổng & từng nhóm (`backend`, `device`, `capacity`, `rfid`), **Gửi thông báo thử**, `minimizeToTray`, `closeToTray`, `backgroundMonitoring` (mặc định tắt), `rememberWindowSize`, `rememberWindowPosition`, và nút **Thoát ứng dụng**. Không lưu token, mật khẩu hoặc device key.
- **Kết nối backend & Giới thiệu:** URL Backend và timeout đọc từ biến môi trường lúc khởi động; kiểm tra kết nối qua `GET /api/v1/auth/csrf`. Tab **Giới thiệu** hiển thị tên app, phiên bản app, phiên bản Electron, hệ điều hành từ `NativeSystemInfo` và trạng thái Day 14.
