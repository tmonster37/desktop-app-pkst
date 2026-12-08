# Day 13 — Live Monitoring (HTTP Polling)

## Kiến trúc và phạm vi

- **Client state (`zustand`):** [monitoringStore.ts](../src/renderer/src/stores/monitoringStore.ts) lưu tùy chọn cục bộ tại `localStorage` (`main-parking-monitoring`):
  - `autoRefresh`: bật/tắt tự làm mới (mặc định `true`).
  - `parkingIntervalMs`: `3000 | 5000 | 10000 | 15000` ms (mặc định `3000` ms).
  - `deviceIntervalMs`: `10000 | 15000 | 30000` ms (mặc định `10000` ms).
  - `activityIntervalMs`: `10000 | 15000 | 30000` ms (mặc định `10000` ms).
  - `lastUpdatedAt`: mốc đồng bộ dữ liệu thành công gần nhất (chỉ lưu trong bộ nhớ phiên).
- **Server state (`@tanstack/react-query`):**
  - `useParkingOccupancy` dùng chung cache giữa Dashboard, Parking Monitor và Reports, tự polling theo `parkingIntervalMs` khi `autoRefresh` bật và người dùng đã xác thực (`enabled: Boolean(origin && account)`).
  - Dashboard polling `deviceSummary` (`deviceIntervalMs`) và `scanLogs` / `parkingSessions` (`activityIntervalMs`) theo vai trò.
  - Màn `IoT Devices` polling `/admin/devices` theo `deviceIntervalMs` (chỉ ADMIN).
  - Tất cả query polling đặt `refetchIntervalInBackground: false` để tạm dừng khi cửa sổ ẩn và tránh request chồng chéo.
  - Khi đăng xuất hoặc hết phiên 401, `AuthProvider` xóa cache nghiệp vụ và `enabled` trở về `false`, dừng toàn bộ polling.

## Điều khiển trên UI

- **Header:** nút pill `Live · 3s` / `Tạm dừng` cho phép bật/tắt nhanh chế độ tự làm mới.
- **StatusBar:** hiển thị trạng thái kết nối Backend, chu kỳ tự làm mới hiện tại và thời điểm cập nhật thành công gần nhất.
- **Settings → Giám sát trực tiếp:** chỉnh từng chu kỳ polling hoặc khôi phục mặc định.
