# Feature Mapping — Website, Backend, Desktop

**Day 12:** Bảng bên dưới giữ đối chiếu hợp đồng; trạng thái nghiệm thu từng màn nằm ở [Integration Audit](../desktop/docs/INTEGRATION_AUDIT.md). Nhiều dòng mô tả mốc Day 09 trước khi Day 10–11 được triển khai, nên không dùng cột “Desktop hiện tại” của bảng tổng quan làm trạng thái hiện hành. Backend thật chưa chạy trong phiên Day 12.

Khảo sát checkout `8f1e4fb` ngày 05-12-2026. `Reuse directly` nghĩa là dùng lại hợp đồng hoặc ý tưởng độc lập Next.js; chưa có package mã nguồn dùng chung. `Reuse with adaptation` cần đổi transport, kiểu dữ liệu hoặc cách quản lý state. `Implement new desktop UI` là màn hình React riêng. `Backend capability missing` cần trình chủ dự án duyệt trước khi sửa backend. Nguồn: [Web](../frontend/src/components/ParkingApp.tsx), [Web API](../frontend/src/lib/api.ts), [Web query](../frontend/src/lib/useResource.ts), [Desktop routes](../desktop/src/renderer/src/routes/AppRouter.tsx), [Desktop bridge](../desktop/src/shared/apiTypes.ts), [controller](../backend/src/main/java/vn/parking/common/WebController.java), [API reference](API_REFERENCE.md).

| Website / nghiệp vụ | Backend hiện có | Desktop hiện tại → đích | Phân loại |
| --- | --- | --- | --- |
| Login, logout, hồ sơ (`AuthPage`, `Profile`) | `GET /auth/csrf`, `POST /auth/login`, `POST /auth/logout`, `GET/PATCH /me`, `PUT /me/password` | Login và phiên đã chạy; hồ sơ/đổi mật khẩu chưa có | Reuse directly hợp đồng session/CSRF; Implement new desktop UI cho hồ sơ |
| Dashboard (`Dashboard`) | `GET /parking/occupancy`, `/devices/summary`, `/cards`, `/parking/sessions`, `/admin/access-events` | Dashboard đã có dữ liệu theo vai trò | Reuse with adaptation: KPI, nhãn trạng thái, định dạng; query riêng của Desktop |
| Bãi đỗ trên Dashboard | `GET /parking/occupancy` | Parking Monitor đã có sơ đồ, list, tìm/lọc và chi tiết slot | Reuse directly DTO; Implement new desktop UI đã thực hiện |
| Lịch sử gửi xe (`History`) và lượt quét (`Events`) | `GET /parking/sessions`, `GET /admin/access-events`, `POST /admin/parking/sessions/{id}/corrections` | Xe vào/ra còn placeholder; bridge đã có GET tĩnh, chưa có filter động hoặc correction | Reuse with adaptation bộ lọc; Implement new desktop UI và IPC ghi có quyền |
| Thẻ (`Cards`, `CardDetail`, `CreateCard`) | `GET /cards`, `/cards/{id}`, `POST /admin/cards`, `PATCH /admin/cards/{id}/status` | RFID còn placeholder; bridge có danh sách đọc | Reuse with adaptation validation và nhãn; Implement new desktop UI, IPC ghi |
| Người dùng (`Users`) | `GET/POST /admin/users`, `PATCH /admin/users/{id}` | Users còn placeholder; bridge có danh sách đọc | Reuse with adaptation form/filter; Implement new desktop UI, IPC ghi; ADMIN |
| Thiết bị (`Devices`) | `GET /devices/summary`, `GET /admin/devices` | IoT còn placeholder; bridge có GET | Reuse directly trạng thái; Implement new desktop UI; chi tiết ADMIN |
| Gia hạn, thanh toán (`Payment`, `Payments`) | `GET /renewal-packages`, `POST /cards/{id}/renewal-orders`, `GET /renewal-orders[/{id}]`, `POST /renewal-orders/{id}/reconcile`, `GET /admin/payment-receipts` | Transactions còn placeholder; bridge có orders/receipts đọc | Reuse with adaptation trạng thái và tiền; Implement new desktop UI. Không coi PENDING là PAID |
| Nhật ký (`Audit`) | `GET /admin/audit-logs` | Logs còn placeholder; bridge có GET | Reuse with adaptation lọc/ngày; Implement new desktop UI; ADMIN |
| Báo cáo | Không có endpoint tổng hợp báo cáo/export | Reports còn placeholder | Implement new desktop UI cho tổng hợp có truy vết từ các trang API; Backend capability missing nếu cần báo cáo toàn tập dữ liệu hoặc export server |
| Cài đặt | Không có API cấu hình hệ thống | Theme, sidebar, kết nối và phiên bản đã có | Reuse directly cấu hình local; Backend capability missing cho cấu hình hệ thống từ xa |

## Khả năng tái sử dụng theo lớp

### Day 10 — hợp đồng chi tiết

| Website feature | Desktop screen | Method / endpoint | Request DTO | Response DTO | Quyền | Component dùng lại | Trạng thái Day 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `History` | Xe vào/ra, phiên | `GET /parking/sessions` | Query page, size, cardId, status, from, to | SessionViewPage | Session, owner hoặc ADMIN | DataTable, Select, Input, Modal, Pagination | Đã nối danh sách, filter ngày/status, chi tiết |
| `Events` | Xe vào/ra, quét RFID | `GET /admin/access-events` | Query page, size, uid, gate, decision, from, to | AccessEventViewPage | ADMIN | Như trên | Đã nối UID/gate/decision/ngày |
| `Cards` | RFID | `GET /cards` | Query page, size, search, effectiveStatus | CardViewPage | Session; USER theo owner | DataTable, Badge, Modal | Đã nối |
| `CreateCard` | RFID | `POST /admin/cards` | CreateCard `{uid, ownerId}` | CardView | ADMIN | Input, Modal, Toast | Đã nối; cần smoke backend thử nghiệm |
| `Cards` | RFID | `PATCH /admin/cards/{id}/status` | Status `{status, reason}` | CardView | ADMIN | Modal, Input, Toast | Đã nối; cần smoke backend thử nghiệm |
| `Users` | Người dùng | `GET /admin/users` | Query page, size, search, status | UserViewPage (chỉ USER) | ADMIN | DataTable, Select, Input, Modal | Đã nối |
| `Users` | Người dùng | `POST /admin/users` | CreateUser `{username, initialPassword, fullName, phone}` | UserView | ADMIN | Input, Modal, Toast | Đã nối; cần smoke backend thử nghiệm |
| `Users` | Người dùng | `PATCH /admin/users/{id}` | UpdateUser `{fullName, phone, status}` | UserView | ADMIN; backend giới hạn USER | Input, Select, Modal, Toast | Đã nối; cần smoke backend thử nghiệm |

Các tên DTO trong bảng lấy từ [WebController](../backend/src/main/java/vn/parking/common/WebController.java); `UserViewPage`, `CardViewPage` v.v. là tên mô tả response trong API reference, không phải Java class mới.

### Day 11 — hợp đồng chi tiết

| Website feature | Desktop screen | Method / endpoint | Request contract | Response contract | Quyền | Nguồn | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `Devices` | IoT Devices | `GET /admin/devices` | Không có | `DeviceView[]` | ADMIN | [DeviceService](../backend/src/main/java/vn/parking/devices/DeviceService.java) | Đã nối, lọc local; API không có paging |
| `Dashboard` | Reports snapshot | `GET /parking/occupancy` | Không có | `OccupancyView` | Session | [ParkingService](../backend/src/main/java/vn/parking/parking/ParkingService.java) | Đã nối biểu đồ trạng thái hiện tại |
| `History` | Reports phiên vào | `GET /parking/sessions` | Query `from`, `to`, `size=1` | `SessionViewPage.totalElements` | Session, owner/ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối tổng theo `entryAt` |
| `Events` | Reports lượt quét | `GET /admin/access-events` | Query `from`, `to`, `gate`, `decision`, `size=1` | `AccessEventViewPage.totalElements` | ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối tổng quyết định quét theo `receivedAt` |
| `Payments` | Transactions | `GET /renewal-orders` | Query `page`, `size`, `status`, `from`, `to` | `OrderViewPage` | Session, owner/ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối danh sách/chi tiết từ row |
| `Payments` | Transactions receipts | `GET /admin/payment-receipts` | Query `page`, `size`, `processingStatus`, `from`, `to` | `PaymentReceiptViewPage` | ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối danh sách/chi tiết từ row |
| `Audit` | System Logs | `GET /admin/audit-logs` | Query `page`, `size`, `entityType`, `from`, `to` | `AuditViewPage` | ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối; JSON trước/sau được xóa trước Renderer |
| `Events` | System Logs scans | `GET /admin/access-events` | Query `page`, `size`, `decision`, `from`, `to` | `AccessEventViewPage` | ADMIN | [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java) | Đã nối |
| Settings local | Settings | `GET /auth/csrf` để probe | Không có | `CsrfView`, token không đưa ra UI | Session không cần | [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java) | Probe, theme/sidebar và thông tin app đã có |

Không có API tổng doanh thu, xe ra theo `exitAt`, lịch sử occupancy, chỉnh cấu hình hệ thống hoặc device management. Màn Reports chỉ trình bày chỉ số có nguồn trực tiếp và ghi rõ khác biệt giữa quyết định quét với lượt xe vật lý.

- **React components:** Web tập trung trong `ParkingApp.tsx`: `Badge`, `ErrorBox`, `Empty`, `Heading`, `Field`, `Form`, `DataTable`, `Modal` và các màn nghiệp vụ. Desktop đã có `PageHeader`, `DataTable`, `Modal`, controls, loading/empty/error và theme tokens. Dùng component Desktop; tham khảo hành vi và nhãn Web, không copy JSX hay Next navigation.
- **API services/types:** Web `api.ts` dùng `fetch` tương đối `/api/v1`, `credentials: include`, CSRF, `Row = Record<string, any>`. Desktop dùng `Session.fetch` trong Main, IPC allowlist, Zod DTO tại `shared/apiContracts.ts`; dùng hợp đồng backend, không chuyển nguyên Web API hoặc kiểu `Row` sang Desktop.
- **Authentication/authorization:** Web kiểm `/me`, dùng `USER`/`ADMIN` để điều hướng; Desktop đã có restore/logout và route guard. Quyền cuối cùng thuộc backend. Chỉ hai vai trò hiện có. Không dùng fake auth.
- **Validation/business rules:** Web có kiểm trường/form và hiển thị lỗi; tham khảo UX, nhưng backend là nguồn quyết định UID, chủ sở hữu, phiên OPEN/CLOSED/VOIDED, sức chứa, idempotency và thanh toán. Desktop chỉ kiểm đầu vào để hỗ trợ người dùng.
- **Formatting/query:** Web có `date`, `money`, `useResource` với polling 3 giây tuần tự, ngừng khi trang ẩn. Desktop dùng `Intl` và TanStack Query. Áp dụng quy tắc ngày/tiền, loading/empty/error, hủy request và tránh request chồng; không copy hook phụ thuộc môi trường Web.

## Khoảng trống và quyết định cần duyệt

1. Báo cáo tổng hợp toàn bộ tập dữ liệu không chính xác nếu chỉ cộng các trang đã phân trang. Giai đoạn UI chỉ trình bày các chỉ số có nguồn trực tiếp hoặc phạm vi trang rõ ràng. Nếu cần tổng toàn kỳ hay export tin cậy, đề xuất API mới để chủ dự án duyệt.
2. Chưa có endpoint quản trị thiết bị, cấu hình hệ thống, mặt bằng/geometry của slot, hoặc xác nhận cổng vật lý đã mở. Không dựng nút điều khiển hay hiển thị sơ đồ thật từ dữ liệu suy đoán.
3. Desktop bridge hiện chỉ có login/logout và các GET cố định. Filter, phân trang động và các thao tác ghi cần thiết kế IPC allowlist, xác minh input/sender, CSRF và DTO thực trước khi bật; không gọi backend từ renderer bằng URL tùy ý.
4. OpenAPI còn thiếu route mô phỏng thanh toán của chủ đơn và enum FAILURE cho route admin dev. Chỉ dùng hai route đó trong dev/mock, không trong production.
