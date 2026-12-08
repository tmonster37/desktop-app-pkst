# Dashboard Desktop — Day 08 & Day 13 Live Synchronization

Dashboard dùng `DashboardPage` → các TanStack Query độc lập → service Day 05 → Electron Main → Spring Boot. `AuthProvider` quản lý phiên và xóa cache khi đăng xuất. Query key có origin backend và ID người dùng (`['api', scope, resource, user?.id]`); chỉ chạy sau khi phiên được xác thực. Nút **Làm mới** gọi lại các query đang được phép, không tải lại cửa sổ. Cấu hình Query mặc định: `staleTime` 30 giây, retry một lần cho lỗi mạng, timeout hoặc 503. Từ Day 13, Dashboard dùng chung query occupancy ([useParkingOccupancy](../src/renderer/src/api/useParkingOccupancy.ts)) với Parking Monitor & Reports và áp dụng chính sách adaptive polling ([pollingPolicy.ts](../src/renderer/src/api/pollingPolicy.ts)) cho occupancy, thiết bị (`deviceSummary`) và hoạt động gần đây (`scanLogs` / `parkingSessions`), giữ nguyên snapshot occupancy cuối gắn cờ stale khi lỗi kết nối tạm thời. Xem thêm [LIVE_MONITORING](LIVE_MONITORING.md).

## Nguồn dữ liệu và KPI

Dashboard chia sẻ query occupancy và quy tắc dữ liệu quá hạn với [Parking Monitor](PARKING_MONITOR.md).

| Hiển thị | Nguồn đã xác minh | Quy tắc và quyền |
| --- | --- | --- |
| Tổng, trống, đã đỗ, chưa xác định | `GET /api/v1/parking/occupancy` | Session USER/ADMIN. Tổng bằng `slots.length`, kiểm tra khớp `capacity` và các số đếm. Backend chuyển toàn bộ slot sang `UNKNOWN` khi cảm biến quá 15 giây. |
| Tỷ lệ sử dụng | Cùng endpoint | `occupiedCount / slots.length × 100`, làm tròn một chữ số thập phân. Chỉ hiện khi tổng > 0, dữ liệu còn mới, tất cả slot đã xác định và số đếm nhất quán. Donut có chú giải số lượng cho cả ba trạng thái. |
| Phiên đang mở | `openSessionCount` trong occupancy | Số đếm server, không suy từ một trang session. |
| Thẻ RFID đang hoạt động | `GET /api/v1/cards?effectiveStatus=ACTIVE&size=1` → `totalElements` | Backend đếm thẻ enabled còn hạn. ADMIN thấy tổng hệ thống, USER thấy tổng thẻ thuộc mình. Kích thước trang 1 giảm dữ liệu tải. |
| Thiết bị | `GET /api/v1/devices/summary` | Session. Backend trả một thiết bị `ESP32-01`, trạng thái `ONLINE`, `OFFLINE` hoặc `NEVER_SEEN` dựa trên heartbeat 15 giây. Kết nối backend không chứng minh thiết bị online. |
| Quét thẻ gần đây | `GET /api/v1/admin/access-events` | ADMIN thấy 5 quyết định mới nhất theo `receivedAt`, với 4 ký tự cuối UID. |
| Phiên gửi xe gần đây | `GET /api/v1/parking/sessions` | USER thấy 5 phiên của mình theo `entryAt`. Bộ lọc quyền sở hữu nằm ở backend. |
| Xu hướng lượt xe 7 ngày | Chưa có nguồn xác nhận lượt xe vật lý | Nhật ký ghi quyết định RFID. Phiên có thể được hiệu chỉnh thủ công và API lọc theo thời điểm vào, nên không dùng để suy ra tổng xe thực tế theo ngày. |

Nguồn: [WebController](../../backend/src/main/java/vn/parking/common/WebController.java), [ParkingService](../../backend/src/main/java/vn/parking/parking/ParkingService.java), [DeviceService](../../backend/src/main/java/vn/parking/devices/DeviceService.java), [QueryService](../../backend/src/main/java/vn/parking/common/QueryService.java), [API Reference](../../docs/API_REFERENCE.md).

Các section có loading, empty hoặc error riêng. Nếu một API lỗi, section còn lại vẫn hiển thị; HTTP 401 kích hoạt Session Manager, HTTP 403 không tự đăng xuất. Thời gian cập nhật là `dataUpdatedAt` của query thành công, thời gian cảm biến là `updatedAt` do backend trả về. Không dùng số liệu mock trong bản chạy thật.

Nút **Xem tất cả** mở route Xe vào/ra qua kiểm tra quyền hiện có. Liên kết ghi rõ Day 11 vì danh sách đầy đủ còn theo roadmap. Liên kết Thẻ RFID và Thiết bị cũng ghi ngày triển khai tương ứng. Biểu đồ donut dùng CSS và token của Design System.

Chạy `npm.cmd run test:api`, `npm.cmd run lint` và `npm.cmd run build` trong `desktop`. Chạy `npm.cmd exec -- electron scripts/login-smoke.mjs` với fixture hoặc cung cấp `PARKING_REAL_API_URL` và tài khoản thử để kiểm tra Spring Boot. Nếu terminal có `ELECTRON_RUN_AS_NODE`, xóa biến trong phiên terminal trước khi mở GUI. Day 08 chưa có xác nhận lượt xe theo ngày hoặc kiểm thử thiết bị ESP32 vật lý.
