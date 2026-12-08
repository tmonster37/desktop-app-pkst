# Day 13 — Live Monitoring, Adaptive Polling & Connection Recovery (HTTP Polling)

## 1. Kiến trúc Polling & Đồng bộ hóa

- **Khảo sát chu kỳ Firmware ESP32 ([SPS_24_Doi_Cong.ino](../../firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino)):** ESP32 gửi `POST /api/v1/device/heartbeats` định kỳ mỗi **5.000 ms** (hoặc nhanh tối đa mỗi **1.000 ms** sau debounce **300 ms** khi slot thay đổi trạng thái) và đánh dấu lỗi backend sau **15.000 ms** không có heartbeat.
- **Chính sách Polling tập trung ([pollingPolicy.ts](../src/renderer/src/api/pollingPolicy.ts)):**
  - `computeAdaptiveInterval(...)` điều phối chu kỳ tự làm mới cho `useParkingOccupancy`, `DashboardPage` (`deviceSummary`, `scanLogs`, `parkingSessions`) và `DevicesPage` (`/admin/devices`).
  - **Không** polling lịch sử dài hạn, Reports hay Settings liên tục; không tạo timer riêng cho từng `ParkingSlot`.
  - **Hợp lệ mặc định:** Occupancy **3.000 ms** (`2s | 3s | 5s | 10s | 30s | 60s`), IoT Devices **10.000 ms**, Hoạt động gần đây **10.000 ms** (`10s | 15s | 30s | 60s`).
  - **Health probe ([useBackendConnection.ts](../src/renderer/src/api/useBackendConnection.ts)):** **60.000 ms** khi bình thường (`HEALTH_HEALTHY_MS`), tự chuyển **15.000 ms** (`HEALTH_DEGRADED_MS`) khi lỗi và tự khôi phục.
- **Shared Query Cache:** `useParkingOccupancy` dùng chung key `['api', origin, 'occupancy', account]` giữa Dashboard, Parking Monitor và Reports với `staleTime = min(occupancyFreshFor, parkingIntervalMs)` để tránh gọi trùng khi chuyển màn hình.

## 2. Xử lý lỗi & Connection Recovery

- **`Retry-After` ([client.ts](../src/main/api/client.ts)):** Main Process parse header `Retry-After` (giây nguyên hoặc HTTP-date) cho các phản hồi lỗi (kể cả HTTP `429`/`503`), giới hạn an toàn `[1.000, 120.000] ms`, truyền về `ApiErrorInfo.retryAfterMs`.
- **Adaptive Backoff & Recovery:** Khi gặp lỗi tạm thời (`network`, `timeout`, `unavailable`, `server`, `rate-limited`), `computeAdaptiveInterval` dùng backoff lũy thừa có trần (`MAX_BACKOFF_MS = 30.000 ms`, `MAX_RETRY_AFTER_MS = 120.000 ms`) hoặc tôn trọng `Retry-After`; tự động quay về chu kỳ bình thường ngay khi API thành công và kích hoạt trạng thái `restored` (`connectionRestoredAt`, tự xóa sau 8 giây).
- **Lỗi xác thực / phân quyền:** Gặp `HTTP 401` hoặc `403`, polling dừng ngay (`return false`); `HTTP 401` kích hoạt `parking:session-expired`, `AuthProvider` xóa cache nghiệp vụ và gọi `resetSessionState()`. `HTTP 403` giữ phiên làm việc để báo thiếu quyền. Không tự logout khi mất kết nối tạm thời.
- **Bảo toàn snapshot cuối:** Khi lỗi mạng/timeout/5xx tạm thời, `DashboardPage` và `ParkingPage` giữ snapshot thành công gần nhất và gắn cờ stale + cảnh báo `StaleDataWarning`, không chuyển thành số `0` hoặc `Available` giả.

## 3. Vòng đời Query & Chính sách ẩn cửa sổ (Day 13 + Day 14 Background Monitoring)

- Toàn bộ query polling đặt `enabled` theo trạng thái xác thực, `origin` hợp lệ và vai trò (`ADMIN`/`USER`).
- Từ Day 14, chính sách chạy nền kết nối trực tiếp với [nativeStore.ts](../src/renderer/src/stores/nativeStore.ts) (`backgroundMonitoring` mặc định `false`, `windowHidden` đồng bộ từ Electron Main):
  - Khi cửa sổ ẩn/thu nhỏ và `backgroundMonitoring = false`: toàn bộ polling tạm dừng (`false`).
  - Khi `backgroundMonitoring = true` và đang đăng nhập: giữ nguyên một polling engine duy nhất trong Renderer, giảm tần suất xuống `Math.max(baseIntervalMs * 3, 15.000) ms` (trần `60.000 ms`), vẫn tuân thủ backoff lỗi và dừng ngay khi `401/403` hoặc đăng xuất/thoát.
- [DevicesPage](../src/renderer/src/pages/OperationsPages.tsx) dùng key `['api', origin, 'devices', user?.id]` tách biệt cache theo origin và account.

## 4. Monitoring UI & Cấu hình ([monitoringStore.ts](../src/renderer/src/stores/monitoringStore.ts))

- **[MonitoringStatus.tsx](../src/renderer/src/components/MonitoringStatus.tsx):** `LiveStatusBadge` (`live`, `refreshing`, `waiting`, `paused`, `stale`, `failed`, `denied`, `restored`), `LastUpdatedText` (tách biệt mốc Desktop nhận API với `updatedAt` của cảm biến) và `StaleDataWarning`.
- **Header & StatusBar:** Nút `Live · <n>s` / `Tạm dừng`, hiển thị chu kỳ hiện tại, mốc cập nhật và trạng thái `Đã khôi phục`.
- **Settings → Giám sát trực tiếp:** Chọn chu kỳ bãi đỗ (`2s/3s/5s/10s/30s/60s`), thiết bị/hoạt động (`10s/15s/30s/60s`), bật/tắt `autoRefresh`, **Khôi phục mặc định** (`DEFAULT_MONITORING`). Toàn bộ tùy chọn đọc từ `localStorage` qua `parseMonitoringPreferences` có validate đầu vào; không lưu credential hay server state.

## 5. Giới hạn & Độ trễ quan sát

- HTTP Polling không phải real-time tức thời: độ trễ end-to-end từ cảm biến → Desktop phụ thuộc chu kỳ heartbeat ESP32 (tối đa 5 giây định kỳ hoặc 1 giây khi đổi trạng thái) + chu kỳ polling Desktop (mặc định 3 giây) + RTT mạng local/LAN.
- Các nguồn dữ liệu lịch sử 7 ngày, doanh thu hoặc điều khiển thiết bị trực tiếp vẫn giữ nguyên giới hạn Backend đã ghi nhận ở Day 12.
