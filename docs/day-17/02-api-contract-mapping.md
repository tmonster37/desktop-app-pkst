# Desktop → Backend API contract

Mọi endpoint dưới prefix `/api/v1`. Phiên cookie áp dụng cho USER/ADMIN và owner. Mutation người dùng dùng CSRF được lấy trong Electron Main. ADMIN scope do backend kiểm tra. Paged DTO dùng page zero-based, size 1–100, totalElements/totalPages, filters allowlist. Lỗi JSON code/message/fieldErrors/traceId, Desktop chuẩn hóa status và code an toàn. Schema đầy đủ nằm tại [OpenAPI](../openapi.yaml).

| Màn | Client | HTTP endpoint | DTO | Quyền | Tích hợp / kiểm thử |
| --- | --- | --- | --- | --- | --- |
| Login/Reg | Auth bridge | GET /auth/csrf, POST /auth/login, /auth/register, /auth/logout; GET /me | CsrfView, UserView | Public + CSRF cho login/register, cookie cho logout/me | IMPLEMENTED; login/logout E2E |
| Settings | managementWrite | PATCH /me, PUT /me/password | UserView, 204 | Session + CSRF | IMPLEMENTED; API/unit, UI edit trên server chưa nghiệm thu |
| Dashboard | parking/card/device/log services | GET /parking/occupancy, /parking/sessions, /devices/summary, /cards, /admin/access-events | OccupancyView, SessionViewPage, DeviceSummary, CardViewPage, AccessEventViewPage | Session, access events ADMIN | IMPLEMENTED; dữ liệu Backend thật |
| Parking Monitor | occupancy query | GET /parking/occupancy | OccupancyView và slot snapshot | Session | IMPLEMENTED; same cache với Dashboard/Reports |
| Vehicles và role tùy biến | — | — | — | — | MISSING |
| RFID | management page/write | GET /cards, GET /cards/{id} trong Backend, POST /admin/cards, PATCH /admin/cards/{id}/status | CardViewPage/CardView | Owner/admin đọc, admin ghi | IMPLEMENTED cho list/assign/status, chi tiết từ row. E2E CRUD |
| Users | management page/write | GET/POST /admin/users, PATCH /admin/users/{id} | UserViewPage/UserView | ADMIN | IMPLEMENTED, E2E |
| Sessions | management page/write | GET /parking/sessions; POST /admin/parking/sessions/{id}/corrections | SessionViewPage/SessionView | Owner/admin đọc, admin correction | PARTIAL; danh sách E2E, correction có source |
| Check-in/out | Device REST | POST /device/access-events | ScanRequest/ScanResponse | Device credential | IMPLEMENTED cho ESP32; Desktop đọc kết quả |
| Payments | Orders, receipts, packages | GET /renewal-orders, /admin/payment-receipts, /renewal-packages; POST /cards/{id}/renewal-orders, /renewal-orders/{id}/reconcile | OrderViewPage, PaymentReceiptViewPage, PackageView, OrderView | Session và ownership; receipts và late approval ADMIN | PARTIAL; mock/đối soát trong scope hiện tại |
| Payment mock | managementWrite | POST /renewal-orders/{id}/simulate-payment và /admin/dev/renewal-orders/{id}/simulate-payment | OrderView | Owner/admin, dev + mock | IMPLEMENTED; contract check |
| Reports | management page + occupancy | GET /parking/sessions, /admin/access-events, /parking/occupancy | Paged DTO/snapshot | Session; admin scans | PARTIAL; chỉ số có nguồn, chưa có doanh thu/exitAt/history |
| Devices | device service | GET /devices/summary, /admin/devices | DeviceSummary, DeviceView[] | Session summary, ADMIN list | PARTIAL; E2E read, provisioning chưa có |
| Logs | management page | GET /admin/audit-logs, /admin/access-events | AuditViewPage, AccessEventViewPage | ADMIN | IMPLEMENTED; E2E RFID audit |
| Lot/Zone/Pricing | occupancy + packages | GET /parking/occupancy, /renewal-packages | OccupancyView, PackageView[] | Session | PARTIAL; fixed lot, chưa có zone hoặc pricing theo phiên |

Nguồn [IPC](../../desktop/src/main/api/ipc.ts), [read allowlist](../../desktop/src/main/api/backend.ts), [DTO](../../desktop/src/shared/apiContracts.ts), [controller](../../backend/src/main/java/vn/parking).
