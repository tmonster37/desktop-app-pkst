# Parking Monitor — Day 09

Mở **Bãi đỗ xe** từ Sidebar. Chọn một vị trí qua chuột hoặc Tab rồi Enter/Space. Hai chế độ **Sơ đồ** và **Danh sách** dùng chung dữ liệu, bộ lọc và vị trí đang chọn. Nếu backend xóa vị trí, khung chi tiết trở về hướng dẫn chọn. Tìm kiếm theo mã vị trí. Bộ lọc chỉ đổi kết quả hiển thị và giữ nguyên thống kê cả bãi.

## Nguồn dữ liệu và sơ đồ

Route `#/parking` nằm sau guard phiên và quyền hiện có cho ADMIN và USER. `ParkingPage` → `useParkingOccupancy` → service Day 05 → IPC có danh sách thao tác cố định → `GET /api/v1/parking/occupancy`. Query key là `['api', origin, 'occupancy', account]`, cùng key với Dashboard. Tầng API hiện có hỗ trợ hủy, retry có giới hạn và xử lý HTTP 401. HTTP 403 báo thiếu quyền và giữ phiên.

Sơ đồ CSS Grid dùng `slots[].slotId` làm định danh và giữ thứ tự trả về từ backend. Không gán tọa độ vật lý, sơ đồ cổng, vùng hay biển số xe vì payload không chứa những dữ liệu này. Số vị trí dựa vào mảng slot. Snapshot có mã trùng, số đếm hoặc sức chứa mâu thuẫn sẽ báo lỗi.

| Nội dung | Quy tắc |
| --- | --- |
| Tổng vị trí | Độ dài `slots` đã xác minh khớp `capacity`. |
| Trống, đang sử dụng, chưa xác định | `FREE`, `OCCUPIED`, `UNKNOWN` từ trạng thái hiệu lực. Lược đồ API từ chối giá trị ngoài hợp đồng. |
| Tỷ lệ sử dụng | Số vị trí có xe chia tổng vị trí, làm tròn một chữ số thập phân. Bãi rỗng hoặc có vị trí chưa xác định hiển thị dấu gạch ngang. |
| Snapshot quá hạn | Spring Boot chuyển trạng thái hiệu lực sang UNKNOWN khi thiếu báo cáo hoặc báo cáo quá 15 giây. Desktop tính thêm thời gian còn lại từ `serverTime` và `updatedAt`. Sau khi hết thời gian này hoặc xảy ra lỗi kết nối khi làm mới, trạng thái hiện tại là UNKNOWN. |
| Lần ghi nhận cuối | `reportedState` và `reportedAt` hiển thị riêng trong khung chi tiết. Lỗi thiếu quyền và lỗi payload không hiển thị dữ liệu cache. |
| Kết nối thiết bị | Occupancy không có trạng thái kết nối từng cảm biến. Không suy ra mất kết nối thiết bị từ trạng thái vị trí hoặc lần làm mới thất bại. |

Mã nguồn xác minh gồm [WebController](../../backend/src/main/java/vn/parking/common/WebController.java), [ParkingService](../../backend/src/main/java/vn/parking/parking/ParkingService.java), [schema cơ sở dữ liệu](../../docs/DATABASE_SCHEMA.md), [Dashboard Web](../../frontend/src/components/ParkingApp.tsx) và [sketch ESP32](../../firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino). Theo sketch, S1 dùng TRIG27/ECHO36, S2 dùng TRIG26/ECHO39, S3 dùng TRIG25/ECHO13. Desktop nhận kết quả từ Spring Boot và không điều khiển ESP32.

## Kiểm tra Windows

Trong `desktop`, chạy `npm run typecheck`, `npm run lint -- --quiet`, `npm run test:api`, `npm run test:unit`, `npm run build` và `npm run test:e2e:mock` (hoặc `npm run test:e2e:integration` khi có Backend local). Nút **Làm mới** phối hợp với query dùng chung; từ Day 13 sử dụng [useParkingOccupancy](../src/renderer/src/api/useParkingOccupancy.ts) kết hợp [pollingPolicy.ts](../src/renderer/src/api/pollingPolicy.ts) (tự làm mới mặc định 3s, adaptive backoff khi lỗi, tôn trọng `Retry-After`, tạm dừng khi cửa sổ ẩn, giữ snapshot cuối đánh dấu stale khi mất kết nối tạm thời và hiển thị [MonitoringStatus](../src/renderer/src/components/MonitoringStatus.tsx)). Chi tiết xem [LIVE_MONITORING](LIVE_MONITORING.md).
