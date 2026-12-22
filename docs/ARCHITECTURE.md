# Kiến trúc MAIN Smart Parking System

## 1. Mục tiêu và phạm vi

MAIN Smart Parking quản lý mô hình bãi xe ba vị trí với hai cổng IN/OUT. Web phục vụ USER và ADMIN. ESP32 đọc RFID, đo trạng thái chỗ đỗ và vận hành cổng trên mô hình. Desktop Windows đã có login, Dashboard và Parking Monitor dùng cùng backend. Tài liệu phản ánh checkout `8f1e4fb` ngày 05-12-2026. Xem [tiến độ](PROJECT_STATUS.md) để phân biệt kết quả chạy thử và phần còn mở.

## 2. Kiến trúc tổng thể

```mermaid
flowchart LR
  W["Trình duyệt"] --> N["Nginx :3000"]
  N -->|Giao diện| F["Next.js"]
  N -->|REST /api/v1| B["Spring Boot :8080"]
  E["ESP32"] -->|HTTP JSON qua LAN| N
  D["Electron · UI riêng, Main API client"] -->|Session.fetch qua REST /api/v1| N
  B -->|JPA và Flyway| DBASE[("PostgreSQL")]
  B -->|API khi bật payOS| P["payOS"]
  P -->|Webhook qua điểm nhận đã cấu hình| B
```

Desktop và Web là hai client của cùng backend và PostgreSQL; chỉ backend truy cập database. Renderer Desktop gọi bridge có allowlist qua preload/Main, không gọi DB hay ESP32. ESP32 thực thi lệnh cổng sau khi kiểm tra phản hồi từ backend. Nguồn cấu hình [Compose](../compose.yaml), [Nginx](../infra/nginx.conf) và [Desktop API](../desktop/src/main/api/client.ts).

## 3. Module và công nghệ đã xác minh

| Module | Công nghệ và trách nhiệm | Nguồn |
| --- | --- | --- |
| Web | Next.js 16.3.8 App Router, React 19.3.0, TypeScript 5.9.3. React quản lý trạng thái màn hình. Catch-all dựng ParkingApp, useResource đọc và poll dữ liệu tuần tự. | [Manifest](../frontend/package.json), [route](../frontend/src/app/%5B%5B...slug%5D%5D/page.tsx), [ParkingApp](../frontend/src/components/ParkingApp.tsx), [useResource](../frontend/src/lib/useResource.ts) |
| Backend | Java 21, Spring Boot 3.5.16, Spring Security, JPA, Flyway. Sở hữu xác thực, phân quyền, quyết định vào/ra, phiên gửi xe và thanh toán. | [Maven](../backend/pom.xml), [application.yml](../backend/src/main/resources/application.yml) |
| Database | PostgreSQL 17.6 theo image Compose. Flyway quản lý migration và Hibernate dùng ddl-auto validate. | [Compose](../compose.yaml), [migration V1](../backend/src/main/resources/db/migration/V1__initial_schema.sql) |
| Firmware | ESP32-WROOM, Arduino/C++, RFID RC522, HC-SR04, IR, servo SG90 và HTTP/JSON qua Wi-Fi. | [Sketch](../firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino), [HTTP client](../firmware/SPS_24_Doi_Cong/include/backend_http.hpp), [hướng dẫn phần cứng](../README.md#phần-cứng) |
| Desktop | Electron, React, TypeScript, Electron Vite, Electron Builder. Main, preload, renderer chạy với màn hình khởi tạo. | [Manifest](../desktop/package.json), [Vite](../desktop/electron.vite.config.ts), [Builder](../desktop/electron-builder.yml) |

## 4. Bố cục repository

`frontend/src/app` chứa entry Web, `frontend/src/components` chứa UI và `frontend/src/lib` chứa truy cập API. Java nằm dưới `backend/src/main/java/vn/parking`, migration dưới `backend/src/main/resources/db/migration`. Firmware chứa sketch, header giao thức và host tests. Desktop có `src/main`, `src/preload` và `src/renderer`. `infra` và `scripts` phục vụ triển khai. `docs` giữ tài liệu và bàn giao.

## 5. Electron Desktop và ranh giới Day 02

- [Main](../desktop/src/main/index.ts) tạo cửa sổ 1440 × 900 với kích thước tối thiểu 1024 × 700. Dev chỉ nhận URL HTTP(S) loopback, bản build tải HTML local. Main chặn popup, điều hướng cấp trang và redirect do trang khởi tạo.
- [Preload](../desktop/src/preload/index.ts) dùng contextBridge để cung cấp `parkingDesktop.getAppVersion()`. Preload cũng expose các thao tác đọc cố định của [backend bridge](../desktop/docs/API_INTEGRATION.md). Main giới hạn IPC theo cửa sổ, frame chính và URL renderer, đồng thời bác đối số ngoài chữ ký. BrowserWindow bật sandbox và context isolation, tắt Node integration.
- [Renderer](../desktop/src/renderer/src/App.tsx) mở layout Desktop và các màn hình nền qua HashRouter. Route nội bộ nằm sau dấu # để cùng tải một HTML local. [CSP](../desktop/src/renderer/index.html) giới hạn nguồn và cấm frame/object. Xem [layout](../desktop/docs/APP_LAYOUT.md), [routing](../desktop/docs/ROUTING.md) và [smoke bảo mật](../desktop/scripts/smoke.mjs).

Client Day 05–06 dùng Chromium session trong Main để probe, gọi API đọc và chạy luồng đăng nhập có CSRF. Renderer giữ CSP và tải file local. IPC xác minh frame rồi chọn endpoint từ danh sách cố định. TanStack Query chia sẻ trạng thái kết nối trong Renderer. Xem [ADR 006](DECISIONS.md) và [cấu hình Desktop](../desktop/docs/API_INTEGRATION.md).

## 6. Các lớp Spring Boot

Controller dùng record làm DTO cho request và chuyển nghiệp vụ xuống service. `Store` thao tác JPA EntityManager và dùng khóa ở các luồng cần đồng bộ. `QueryService` lọc, phân trang và áp quyền theo tài nguyên. Các lớp trong `model` ánh xạ dữ liệu. `Problem` và `Errors` cung cấp lỗi ứng dụng dạng JSON. Nguồn [WebController](../backend/src/main/java/vn/parking/common/WebController.java), [Store](../backend/src/main/java/vn/parking/common/Store.java), [QueryService](../backend/src/main/java/vn/parking/common/QueryService.java), [model](../backend/src/main/java/vn/parking/model), [Errors](../backend/src/main/java/vn/parking/common/Errors.java).

## 7. Luồng đăng nhập, vai trò và phân quyền

Web gọi tương đối `/api/v1` và gửi cookie phiên. Trước request ghi, Web lấy token và tên header từ `GET /api/v1/auth/csrf`. Quy tắc CSRF áp dụng cả đăng ký, đăng nhập và đăng xuất. Đăng nhập kiểm tra BCrypt và trạng thái ACTIVE, đổi session ID rồi lưu SecurityContext trong HTTP session. Web lấy danh tính qua `GET /api/v1/me`. Đăng xuất và đổi mật khẩu hủy session hiện tại.

Spring Security yêu cầu ADMIN với `/api/v1/admin/**`. USER dùng các API đã đăng nhập theo quyền tài nguyên. Các service kiểm tra chủ sở hữu hoặc ADMIN. RequestGuard kiểm tra lại tài khoản và dấu vân tay mật khẩu theo phiên. Device và webhook payOS miễn CSRF của trình duyệt và được xác thực theo giao thức riêng. Nguồn [API client Web](../frontend/src/lib/api.ts), [AuthController](../backend/src/main/java/vn/parking/auth/AuthController.java), [SecurityConfig](../backend/src/main/java/vn/parking/auth/SecurityConfig.java), [Actor](../backend/src/main/java/vn/parking/auth/Actor.java), [RequestGuard](../backend/src/main/java/vn/parking/auth/RequestGuard.java).

## 8. Luồng RFID, cảm biến và cổng

```mermaid
sequenceDiagram
  participant E as ESP32
  participant B as Backend
  participant P as PostgreSQL
  participant W as Web
  E->>B: POST device/heartbeats · bootId, seq, S1–S3
  B->>P: Ghi boot và trạng thái nếu heartbeat được chấp nhận
  E->>B: POST device/access-events · eventId, bootId, UID, IN/OUT
  B->>P: Xác minh thẻ và phiên, lưu quyết định
  B-->>E: HTTP 200 · ALLOW/OPEN hoặc DENY/NONE
  Note over E: Kiểm tra phản hồi khớp lượt quét và hạn lệnh trước khi điều khiển cổng
  W->>B: GET parking/occupancy và devices/summary
  B-->>W: Trạng thái hiệu lực và thời điểm báo cáo
```

- Device API dùng `X-Device-Id` và `X-Device-Key`. Backend xác minh thiết bị được bật và khóa khớp hash đã lưu. Heartbeat kiểm tra boot hiện tại và thứ tự seq. Lượt quét lặp cùng event ID và payload nhận lại quyết định đã ghi.
- IN kiểm tra thẻ, người sở hữu, hạn dùng, phiên đang mở và sức chứa. OUT cần thẻ đã biết với phiên OPEN. Nhánh OUT đóng phiên kể cả khi thẻ hết hạn hoặc bị khóa sau lúc vào. ADMIN có thể hiệu chỉnh phiên và lưu audit. Nếu một slot chưa báo hoặc báo quá 15 giây, trạng thái hiệu lực của các slot là UNKNOWN.
- Firmware tách tác vụ phần cứng và mạng qua queue, thử kết nối lại Wi-Fi và giữ xử lý IR/servo tại chỗ. `ALLOW` thể hiện quyết định nghiệp vụ. Servo SG90 không có phản hồi vị trí trong mô hình.

Nguồn [DeviceController](../backend/src/main/java/vn/parking/devices/DeviceController.java), [DeviceService](../backend/src/main/java/vn/parking/devices/DeviceService.java), [ParkingService](../backend/src/main/java/vn/parking/parking/ParkingService.java), [giao thức firmware](../firmware/SPS_24_Doi_Cong/include/device_protocol.hpp), [điều phối lượt quét](../firmware/SPS_24_Doi_Cong/include/access_controller.hpp).

| Thiết bị | GPIO theo sketch và README |
| --- | --- |
| Hai RC522 | IN SS5/RST16, OUT SS17/RST33, SPI chung SCK18/MISO19/MOSI23 |
| Servo SG90 | IN 4, OUT 32 |
| IR | IN 34, OUT 35 |
| HC-SR04 | S1 TRIG27/ECHO36, S2 26/39, S3 25/13 |
| LCD I²C | SDA21/SCL22, 0x27 |
| Còi | IN 15, OUT 14 |

## 9. Domain model, API và thanh toán

Migration V1 định nghĩa 13 bảng cho tài khoản/thẻ, bãi và slot, phiên/lượt quét, thiết bị/boot, gia hạn/thanh toán và audit. Ràng buộc PostgreSQL bảo vệ UID duy nhất, một thẻ ENABLED mỗi chủ, một phiên OPEN cho mỗi thẻ và chủ, cùng một lần gia hạn mỗi đơn. Xem [schema và ERD](DATABASE_SCHEMA.md), [migration V1](../backend/src/main/resources/db/migration/V1__initial_schema.sql) và [quy tắc nghiệp vụ](BUSINESS_RULES.md).

[Tham chiếu API](API_REFERENCE.md) kê 32 thao tác controller dưới `/api/v1`, gồm auth/hồ sơ, quản trị, thẻ, phiên/lượt quét, thiết bị và thanh toán. Health Actuator ở cổng quản trị riêng. OpenAPI hiện thiếu route mock dành cho chủ đơn `POST /renewal-orders/{id}/simulate-payment`. Cả hai route mock chỉ được đăng ký khi profile dev và payment mode mock. Nguồn [OpenAPI](openapi.yaml), [MockPaymentController](../backend/src/main/java/vn/parking/payments/MockPaymentController.java).

Tạo đơn gia hạn dùng Idempotency-Key. Backend xử lý biên nhận, một lần áp dụng gia hạn và đối soát khoản ngoại lệ. Chế độ mock phục vụ demo. payOS có xác minh chữ ký HMAC và xử lý webhook trong mã nguồn. Việc hoạt động với tài khoản thật cần bằng chứng kiểm thử riêng. Nguồn [PaymentController](../backend/src/main/java/vn/parking/payments/PaymentController.java), [PaymentService](../backend/src/main/java/vn/parking/payments/PaymentService.java), [PayosGateway](../backend/src/main/java/vn/parking/payments/PayosGateway.java).

## 10. Chức năng Desktop hiện có và dự kiến

| Đã có trong checkout | Theo roadmap |
| --- | --- |
| Cửa sổ và renderer local, IPC có allowlist, design system, layout/routing, theme/sidebar, API đọc, login/restore/logout và phân quyền, Dashboard, Parking Monitor; UI Day 10–11 cho Xe vào/ra, RFID, người dùng, thiết bị, giao dịch, báo cáo, nhật ký và Settings. | Nghiệm thu Backend thật cho Day 10–11, gia hạn/correction, live monitoring và bộ cài còn mở. |

Có thể tái sử dụng quy tắc định dạng, nhãn trạng thái, loading/error và contract xác thực từ Web. Desktop xác minh cookie đăng nhập qua `GET /api/v1/me` trước khi mở workspace. Cơ chế rewrite, Server Components và Server Actions của Next không chuyển vào Electron. Xem [feature mapping](FEATURE_MAPPING.md).

## 11. Bảo mật và độ tin cậy

Backend là nơi thực thi quyền truy cập và quyết định nghiệp vụ. UNKNOWN phải được giữ riêng với FREE. Phiên OPEN, slot vật lý và quyết định quét là các tín hiệu khác nhau. Cấu hình riêng của firmware và backend chỉ giữ ở local. Các route thiết bị truyền HTTP trong cấu hình LAN hiện tại. Xem [chỉ dẫn Desktop](../desktop/AGENTS.md) và [chỉ dẫn firmware](../firmware/AGENTS.md).

## 12. Triển khai

Mobile PWA được phục vụ từ cùng origin Next.js với Web. Service worker phục vụ trang báo mất kết nối khi điều hướng thất bại và để các yêu cầu `/api/` đi qua luồng mạng hiện tại. [Cách cài PWA](MOBILE_PWA.md).

Chế độ Render của sketch ESP32 dùng HTTPS tới origin Web Next.js, nơi chuyển tiếp `/api/v1/device/*` tới Spring Boot. ESP32 xác thực chứng chỉ theo hostname qua ESP-TLS, đồng bộ giờ qua NTP và dùng cùng giao thức thiết bị với bản LAN. [Cấu hình ESP32 trên Render](RENDER_DEPLOY.md#kết-nối-esp32-qua-https).

Compose khởi động db, backend, frontend và proxy. Host port 3000 chuyển vào Nginx, nhận kết nối ngoài loopback theo cấu hình hiện tại. Nginx chuyển `/api/` tới backend và các đường dẫn còn lại tới Next. Khi truy cập trực tiếp Web, Next có rewrite `/api/*` theo `API_INTERNAL_URL`. Host port PostgreSQL 5440 bind loopback. Nginx listener 8088 bind loopback trên host và chỉ chuyển POST webhook payOS. Actuator 8081 bind loopback trong backend, Compose không publish cổng này. Nguồn [Compose](../compose.yaml), [Nginx](../infra/nginx.conf), [Next rewrite](../frontend/next.config.ts) và [Spring config](../backend/src/main/resources/application.yml).

## 13. Kiểm thử

Xem [TESTING](TESTING.md) cho Maven, Playwright, contract check, smoke Electron và kiểm thử firmware. Chỉ kiểm tra mã hoặc mô phỏng chưa đủ để xác nhận dây GPIO, Wi-Fi, RFID và servo trên mô hình thật.

## 14. Roadmap và ADR

[Roadmap UI first Day 09–17](DEVELOPMENT_PLAN.md) giữ thứ tự phụ thuộc. [ADR](DECISIONS.md) ghi quyết định dùng Electron và backend dùng chung. [PROJECT_STATUS](PROJECT_STATUS.md) là nơi ghi kết quả thực tế và mốc tiếp theo.

## 15. Quy trình AI agent

Đọc [AGENTS gốc](../AGENTS.md), hướng dẫn module, tài liệu này và PROJECT_STATUS. Đối chiếu nguồn tại các liên kết trước khi thay đổi API, nghiệp vụ hoặc giao tiếp giữa module. Ghi lại bằng chứng và các giới hạn kiểm thử sau mỗi nhiệm vụ.

## 16. Các điểm cần xác minh tiếp

- So khớp contract OpenAPI với controller trước khi sinh client Desktop.
- Nghiệm thu luồng đăng nhập Desktop khi client API có sẵn và nghiệm thu installer ở Day 20.
- Xác minh việc đổi Wi-Fi, nạp firmware và phản hồi trên mô hình thật. Kiểm thử payOS thật cần môi trường được cấu hình.

## Day 27–35

Môi trường local tùy chọn có ESP32 hoặc simulator → Mosquitto TLS → gateway Node → Spring Boot → PostgreSQL. ACK đi ngược lại sau phản hồi API. Web và Electron nhận sự kiện WSS rồi tải lại occupancy. [Cấu hình](day-35/operations.md).
