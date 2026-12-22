# Tham chiếu REST API

> Đối chiếu source ngày 05-12-2026: bảng dưới là các endpoint Backend hiện có. Bridge Desktop đã hỗ trợ query filter/paging động và bốn mutation Day 10; các thao tác đó mới qua fixture, chưa nghiệm thu với Backend thật. Xem [kiểm toán 11 màn](../desktop/docs/INTEGRATION_AUDIT.md), [feature mapping](FEATURE_MAPPING.md) và [roadmap](DEVELOPMENT_PLAN.md). Không có API báo cáo tổng hợp, export server, quản trị thiết bị, cấu hình hệ thống, mặt bằng slot hoặc xác nhận chuyển động cổng. Những API này chỉ là đề xuất cần duyệt nếu bắt buộc.

> Day 10 đã bổ sung bridge riêng cho query động của sessions/scans/cards/users và bốn thao tác ghi createCard/cardStatus/createUser/updateUser. Bảng `Client` bên dưới là ảnh chụp khảo sát Day 05, không phản ánh hết Day 10; xem [mapping chi tiết](FEATURE_MAPPING.md#day-10--hợp-đồng-chi-tiết). Chưa xác minh các mutation trên Backend thử nghiệm.

> Day 11 mở rộng bridge đọc cho renewal-orders, payment-receipts và audit-logs. Báo cáo theo kỳ dùng `totalElements` từ query Backend (size=1); occupancy là snapshot hiện tại, không chịu bộ lọc ngày. Schema audit loại `beforeJson`/`afterJson` trước khi trả dữ liệu sang Renderer. Xem [mapping Day 11](FEATURE_MAPPING.md#day-11--hợp-đồng-chi-tiết). Chưa có API tổng doanh thu hoặc thống kê theo `exitAt`.

Base path /api/v1. Session dùng cookie JSESSIONID cho USER và ADMIN. Owner yêu cầu chủ tài nguyên hoặc ADMIN. Request ghi của người dùng cần CSRF, kể cả đăng ký và đăng nhập. Device dùng ID/key, webhook dùng chữ ký payOS. Day 05 dùng endpoint CSRF làm probe và cung cấp service đọc cho các route ghi Desktop ở bảng. Header CSRF do phản hồi cung cấp. Các trang nghiệp vụ sẽ sử dụng các service theo roadmap.

[OpenAPI](openapi.yaml) lưu định nghĩa schema, tham số và nhóm lỗi JSON (code, message, fieldErrors, traceId). Mã lỗi trong bảng là nhóm theo contract, tùy nhánh xử lý.

Dashboard Day 08 đọc occupancy, tóm tắt thiết bị, thẻ ACTIVE và hoạt động gần đây. `GET /cards?effectiveStatus=ACTIVE&size=1` trả `totalElements` đã lọc theo quyền sở hữu. Dashboard dùng `GET /parking/sessions` cho USER và `GET /admin/access-events` cho ADMIN. Xem [quy tắc tính KPI](../desktop/docs/DASHBOARD.md).

Parking Monitor Day 09 dùng cùng `GET /parking/occupancy` với Dashboard. `slotId` định danh vị trí, `state` là trạng thái hiệu lực, `reportedState` và `reportedAt` mô tả lần cảm biến báo cuối. Xem [Parking Monitor](../desktop/docs/PARKING_MONITOR.md).

| Method và endpoint | Mục đích | Xác thực / vai trò | Tham số | JSON request | Thành công / JSON response | Lỗi HTTP | Nguồn | Client |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /auth/csrf` | Lấy CSRF | Công khai | — | — | 200 CsrfView | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web, Desktop Day 05 |
| `POST /auth/register` | Đăng ký USER | Công khai | X-CSRF-TOKEN (header) | RegisterRequest | 201 UserView | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web |
| `POST /auth/login` | Đăng nhập | Công khai, CSRF theo phiên | X-CSRF-TOKEN (header) | LoginRequest `{ username, password }` | 200 UserView và đổi session ID | 400 username sai định dạng, 401 thông tin sai hoặc tài khoản bị vô hiệu hóa, 403 CSRF, 413 quá kích thước, 429 giới hạn thử, 503 database | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web, Desktop Day 06 |
| `POST /auth/logout` | Đăng xuất | Session | X-CSRF-TOKEN (header) | — | 204 — | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web, Desktop Day 07 |
| `GET /me` | Xem tài khoản | Session | — | — | 200 UserView | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web, Desktop Day 05 |
| `PATCH /me` | Sửa hồ sơ | Session | X-CSRF-TOKEN (header) | ProfileRequest | 200 UserView | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web |
| `PUT /me/password` | Đổi mật khẩu | Session | X-CSRF-TOKEN (header) | PasswordRequest | 204 — | 400, 401, 403, 404, 409, 413, 429, 503 | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Web |
| `GET /admin/users` | Liệt kê người dùng | Session ADMIN | page (query), size (query), search (query), status (query), sort (query) | — | 200 UserViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `POST /admin/users` | Tạo người dùng | Session ADMIN | X-CSRF-TOKEN (header) | CreateUserRequest | 201 UserView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `PATCH /admin/users/{id}` | Sửa người dùng | Session ADMIN | id (path), X-CSRF-TOKEN (header) | UpdateUserRequest | 200 UserView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `GET /cards` | Liệt kê thẻ | Session | page (query), size (query), ownerId (query), search (query), effectiveStatus (query), sort (query) | — | 200 CardViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /cards/{id}` | Xem thẻ | Owner | id (path) | — | 200 CardView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `POST /admin/cards` | Gán thẻ | Session ADMIN | X-CSRF-TOKEN (header) | CreateCardRequest | 201 CardView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `PATCH /admin/cards/{id}/status` | Khóa hoặc bật thẻ | Session ADMIN | id (path), X-CSRF-TOKEN (header) | CardStatusRequest | 200 CardView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `GET /renewal-packages` | Xem gói | Session | — | — | 200 PackageView[] | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `POST /cards/{id}/renewal-orders` | Tạo đơn | Owner | id (path), X-CSRF-TOKEN (header), Idempotency-Key (header) | CreateOrderRequest | 201 OrderView, 200 OrderView, 202 OrderView | 400, 401, 403, 404, 409, 413, 429, 503 | [PaymentController](../backend/src/main/java/vn/parking/payments/PaymentController.java) | Web |
| `GET /renewal-orders` | Liệt kê đơn | Session | page (query), size (query), cardId (query), status (query), applied (query), from (query), to (query), sort (query) | — | 200 OrderViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /renewal-orders/{id}` | Xem đơn | Owner | id (path) | — | 200 OrderView | 400, 401, 403, 404, 409, 413, 429, 503 | [PaymentController](../backend/src/main/java/vn/parking/payments/PaymentController.java) | Web |
| `POST /renewal-orders/{id}/reconcile` | Đối soát | Owner | id (path), X-CSRF-TOKEN (header) | ReconcileRequest (acceptLatePayment chỉ ADMIN) | 200 OrderView | 400, 401, 403, 404, 409, 413, 429, 503 | [PaymentController](../backend/src/main/java/vn/parking/payments/PaymentController.java) | Web |
| `GET /parking/sessions` | Xem phiên | Session | page (query), size (query), cardId (query), status (query), from (query), to (query), sort (query) | — | 200 SessionViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /parking/occupancy` | Xem chỗ đỗ | Session | — | — | 200 OccupancyView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /devices/summary` | Xem trạng thái thiết bị | Session | — | — | 200 DeviceSummary | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /admin/devices` | Xem chi tiết thiết bị | Session ADMIN | — | — | 200 DeviceView[] | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /admin/access-events` | Xem lượt quét | Session ADMIN | page (query), size (query), uid (query), gate (query), decision (query), from (query), to (query), sort (query) | — | 200 AccessEventViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `POST /admin/parking/sessions/{id}/corrections` | Hiệu chỉnh phiên | Session ADMIN | id (path), X-CSRF-TOKEN (header) | CorrectionRequest | 200 SessionView | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web |
| `GET /admin/audit-logs` | Xem audit | Session ADMIN | page (query), size (query), entityType (query), entityId (query), from (query), to (query), sort (query) | — | 200 AuditViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `GET /admin/payment-receipts` | Xem biên nhận | Session ADMIN | page (query), size (query), orderId (query), processingStatus (query), from (query), to (query), sort (query) | — | 200 PaymentReceiptViewPage | 400, 401, 403, 404, 409, 413, 429, 503 | [WebController](../backend/src/main/java/vn/parking/common/WebController.java) | Web, Desktop Day 05 |
| `POST /device/heartbeats` | Báo heartbeat | Device ID/key | X-Device-Id, X-Device-Key (header) | HeartbeatRequest | 200 HeartbeatResponse | 400, 401, 403, 404, 409, 413, 429, 503 | [DeviceController](../backend/src/main/java/vn/parking/devices/DeviceController.java) | ESP32 |
| `POST /device/access-events` | Gửi lượt quét | Device ID/key | X-Device-Id, X-Device-Key (header) | ScanRequest | 200 ScanResponse | 400, 401, 403, 404, 409, 413, 429, 503 | [DeviceController](../backend/src/main/java/vn/parking/devices/DeviceController.java) | ESP32 |
| `POST /payments/webhooks/payos` | Nhận webhook | Chữ ký payOS | — | PayosWebhook | 200 Ack | 400, 401, 403, 404, 409, 413, 429, 503 | [PaymentController](../backend/src/main/java/vn/parking/payments/PaymentController.java) | payOS |
| `POST /admin/dev/renewal-orders/{id}/simulate-payment` | Mô phỏng ADMIN | Session ADMIN | id (path), X-CSRF-TOKEN (header) | SimulationRequest (dev + mock, có FAILURE theo service) | 200 OrderView | 400, 401, 403, 404, 409, 413, 429, 503 | [MockPaymentController](../backend/src/main/java/vn/parking/payments/MockPaymentController.java) | Dev/test |
| `POST /renewal-orders/{id}/simulate-payment` | Mô phỏng chủ đơn (dev + mock) | Owner + CSRF | id (path), CSRF (header) | Simulation {scenario: SUCCESS hoặc FAILURE} | 200 OrderView | 400 invalid scenario, 401, 403, 404, 409 order status | [MockPaymentController](../backend/src/main/java/vn/parking/payments/MockPaymentController.java) | Web demo |

Health/probes của Actuator dùng cổng 8081 bind loopback theo [application.yml](../backend/src/main/resources/application.yml), ngoài 32 operations nghiệp vụ. `GET /actuator/health` công khai trên cổng quản trị, không có tham số/body, phản hồi JSON có `status` và trả 200 khi UP hoặc 503 khi DOWN/OUT_OF_SERVICE theo Actuator. Gateway Compose không định tuyến path này sang Spring Boot. Desktop dùng `GET /api/v1/auth/csrf` và kiểm tra `{ token, headerName }` mà không đưa chúng ra UI.

Đối với các GET nghiệp vụ, 400 có thể đến từ filter/pagination không hợp lệ, 401 gồm `AUTH_REQUIRED` hoặc `SESSION_INVALID`, 403 do thiếu ADMIN/quyền tài nguyên, 404 khi đối tượng không tồn tại, 503 khi thao tác database không thực hiện được. Bảng nêu các nhóm lỗi chung và không hàm ý mỗi endpoint phát sinh đủ các mã. Nguồn [SecurityConfig](../backend/src/main/java/vn/parking/auth/SecurityConfig.java), [RequestGuard](../backend/src/main/java/vn/parking/auth/RequestGuard.java), [Errors](../backend/src/main/java/vn/parking/common/Errors.java), [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java).

Desktop dùng occupancy cho các slot và renewal orders/receipts cho giao dịch. Không có route tổng hợp báo cáo, route slot riêng hay refresh token trong controller hiện tại. Firmware tiếp tục dùng hai route device với header định danh. Web dùng Next rewrite `/api` hoặc gateway cùng origin.

OpenAPI thiếu route mock của chủ đơn và giá trị FAILURE trong enum mock admin. Xem [kết quả kiểm tra](TESTING.md).

## Phí gửi xe, báo cáo tiền mặt và realtime vận hành

Phí theo phiên và phiếu thu tiền mặt được quản lý qua API admin. [Đường dẫn và phạm vi báo cáo](day-25/reporting-api.md). Web nhận invalidation tại `/api/v1/realtime/operations`. Desktop 1.0.0 tiếp tục dùng `/api/v1/realtime/parking`. [Hợp đồng realtime](day-26/event-contract.md).

## Booking passage pilot

[Device API, xác thực và idempotency](day-26/closeout-day-20-to-26.md).

## Day 27–35

GET /api/v1/parking/occupancy và POST /api/v1/device/heartbeats bổ sung suggestedSlot (S1, S2, S3 hoặc null). Chỉ dùng khi dữ liệu mới, còn khả năng tiếp nhận và slot FREE. Gợi ý không giữ chỗ. Client cũ có thể bỏ qua.

## Bổ sung biển số cổng
DTO phiên có entryPlate và exitPlate, nhật ký quét có observedPlate, đều có thể null. Hợp đồng thiết bị giữ nguyên. Các lý do từ chối mới gồm CAMERA_UNAVAILABLE, CAMERA_BUSY, PLATE_UNREADABLE, PLATE_AMBIGUOUS, PLATE_NO_ENTRY và PLATE_MISMATCH. Khi cổng khác đang xử lý có thể nhận HTTP 409 CAMERA_BUSY. Không tự động chuyển lỗi AI của booking thành lượt vào thông thường.
