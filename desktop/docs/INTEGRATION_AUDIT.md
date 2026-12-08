# Day 12 — Kiểm toán tích hợp Desktop

Ngày 05-12-2026. Kiểm tra source trên nhánh `feature/desktop-day-12-api-integration`. Các trạng thái dưới đây chỉ phản ánh bằng chứng đã có; **MOCK PASS** là fixture Electron, không phải nghiệm thu với Spring Boot/PostgreSQL thật. Bảng hợp đồng chi tiết nằm ở [Feature Mapping](../../docs/FEATURE_MAPPING.md) và [API Reference](../../docs/API_REFERENCE.md).

| Màn hình | UI/API hiện có | Quyền, trạng thái và tương tác | Kiểm chứng/giới hạn |
| --- | --- | --- | --- |
| Login | CSRF → login → `/me`, restore, logout | Session cookie trong Main; form báo lỗi và chặn gửi lặp | Day 06–07 từng kiểm Backend thật; vòng đời đầy đủ trên checkout này NOT VERIFIED |
| Dashboard | Occupancy, device summary, active cards, phiên hoặc lượt quét | ADMIN/USER thấy hoạt động theo quyền; loading/error từng nguồn | Đã có smoke fixture và lịch sử Backend; biểu đồ lượt xe 7 ngày không có dữ liệu đáng tin |
| Parking Monitor | Occupancy chung Dashboard | Tìm/lọc, map/list, chi tiết, UNKNOWN/stale | Smoke fixture; lưới là minh họa, không phải mặt bằng thật |
| Entry/Exit | Sessions và ADMIN access events, lọc/phân trang/chi tiết | USER chỉ thấy phiên sở hữu; quyền cuối cùng ở Backend | MOCK PASS; chưa nối correction phiên dù endpoint có sẵn |
| RFID | List, create, đổi trạng thái thẻ | ADMIN có form, xác nhận bằng modal, loading và cache invalidation; USER chỉ đọc | MOCK PASS; create/status chưa chạy Backend thật; gia hạn dùng Website |
| Users | List, create, update USER | ADMIN; form kiểm đầu vào, loading và invalidation | MOCK PASS; Backend không cho tạo/chỉnh role ADMIN qua API này |
| IoT Devices | ADMIN `/admin/devices` | Tìm/lọc local, chi tiết, loading/empty/error | MOCK PASS; không có API quản trị thiết bị |
| Transactions | Orders và ADMIN receipts | Lọc ngày/trạng thái, phân trang, chi tiết; PENDING khác PAID | MOCK PASS; không làm thanh toán trong Desktop |
| Reports | `totalElements` phiên/lượt quét theo kỳ, occupancy hiện tại | ADMIN có chỉ số quét; USER chỉ thấy phiên được phép | MOCK PASS; không có doanh thu, lịch sử occupancy hay exitAt aggregation |
| System Logs | ADMIN audit và access events | Lọc/phân trang/chi tiết; JSON audit trước/sau bị xóa trước Renderer | MOCK PASS; không đọc file log máy chủ |
| Settings | Theme/sidebar local, probe Backend | Loading/lỗi kết nối, phiên bản; cấu hình origin chỉ đọc | Fixture đã kiểm; không có API cấu hình hệ thống |

## Đối chiếu hợp đồng và bảo mật

- [WebController](../../backend/src/main/java/vn/parking/common/WebController.java), [AuthController](../../backend/src/main/java/vn/parking/auth/AuthController.java) và [QueryService](../../backend/src/main/java/vn/parking/common/QueryService.java) xác nhận các endpoint/DTO đang dùng, quyền ADMIN cho `/admin/**`, lọc owner cho cards/orders/sessions, `to` là mốc loại trừ và `totalElements` là số đếm toàn bộ phạm vi lọc.
- [IPC](../src/main/api/ipc.ts) chỉ nhận resource/action allowlist, xác minh sender, session, CSRF và schema phản hồi. [HTTP client](../src/main/api/client.ts) phân biệt 400/401/403/404/409/429/5xx, timeout, mạng và hủy; 403 không làm hết phiên. Các request cũ bị chặn theo generation khi đổi phiên.
- [AuthProvider](../src/renderer/src/auth/AuthProvider.tsx) hủy/xóa query nghiệp vụ khi logout hoặc hết phiên. Query quản lý vẫn dùng key theo resource/filter và dựa vào cleanup này; kiểm thử đổi tài khoản liên tiếp với Backend thật còn thiếu.
- Không tìm thấy fake authentication hay mock business data trong luồng Renderer production. Fixture nằm trong `desktop/scripts/`; `paymentMode: mock` là trạng thái do Backend trả về, không phải dữ liệu Desktop tự tạo.
- Day 12 đã loại request occupancy dư khi mở Reports sau Dashboard bằng cách dùng [useParkingOccupancy](../src/renderer/src/api/useParkingOccupancy.ts) chung. Smoke Electron chứng minh 2 request trước sửa và 1 request sau sửa trong cùng phiên dữ liệu còn mới.

## Chưa nghiệm thu và chuẩn bị Day 13

Máy hiện không có dịch vụ lắng nghe ở 3000/8080, không có Docker CLI hoặc PostgreSQL CLI. Vì vậy các ca CRUD thật, lỗi server theo từng status, đối chiếu Web–Desktop cùng DB/tài khoản, và bản đóng gói mới đều **NOT TESTED/BLOCKED**. Không chạy thao tác ghi trên dữ liệu production. Cần Backend/PostgreSQL thử nghiệm và tài khoản ADMIN/USER dùng riêng cho test, sau đó chạy TC12-01–12 trong [TESTING](../../docs/TESTING.md). Day 13 chỉ nên thêm polling tuần tự sau khi các ca cơ sở này được xác minh.
