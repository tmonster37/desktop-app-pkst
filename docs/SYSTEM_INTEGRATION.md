# Day 16 — Full System Integration Architecture

Ngày 08-12-2026 · Nhánh: `feature/day-16-system-integration`

## 1. Sơ đồ tích hợp hệ thống & Topology mạng

```mermaid
flowchart LR
  ESP32["ESP32-01 Firmware\n(2x RC522, 3x HC-SR04,\n2x SG90, 2x IR, LCD)"] -->|"HTTP REST + X-Device-Id / X-Device-Key\nLAN / Host :3000"| PROXY
  WEB["Next.js 16 Website\n(Browser Client)"] -->|"HTTP + Session Cookie + CSRF\nHost :3000"| PROXY
  DESK["Electron 44 Desktop App\n(Main + Preload + React)"] -->|"HTTP + Session Cookie + CSRF\nHost :3000 (parking-api partition)"| PROXY
  PROXY["Nginx Reverse Proxy\n(proxy:80 -> Host :3000\nwebhook :8088 -> 127.0.0.1:8088)"] -->|"/api/*"| BACKEND["Spring Boot 3.5.16 API\n(backend:8080 internal)"]
  PROXY -->|"/*"| FRONTEND["Next.js Standalone\n(frontend:3000 internal)"]
  BACKEND -->|"JDBC Pool\ndb:5432"| DB["PostgreSQL 17.6 Alpine\n(14 Flyway tables\nHost 127.0.0.1:5440)"]
```

## 2. Cấu hình cổng thực tế ([compose.yaml](../compose.yaml), [nginx.conf](../infra/nginx.conf))

- **Host `0.0.0.0:3000` (`proxy`):** Điểm truy cập duy nhất cho Next.js UI (`/`), Desktop/Web REST API (`/api/*`) và thiết bị ESP32 LAN (`/api/v1/device/*`).
- **Host `127.0.0.1:8088` (`proxy`):** Chỉ mở `/api/v1/payments/webhooks/payos`; các route `/api/*` khác trả `404`.
- **`backend:8080` & `frontend:3000`:** Chỉ chạy nội bộ mạng Docker (`compose.yaml` không publish `8080` ra host).
- **Host `127.0.0.1:5440` (`db`):** Bind loopback PostgreSQL phục vụ debug/backup nội bộ, không mở ra Internet.

## 3. Bảng ánh xạ tích hợp các thành phần

| Thành phần | Giao thức | Endpoint / Kênh chính | Request DTO | Response DTO | Xác thực | Nguồn dữ liệu | Trạng thái Day 16 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ESP32 Heartbeat | HTTP POST JSON | `/api/v1/device/heartbeats` | `Heartbeat` (`bootId, seq, uptimeMs, firmwareVersion, slots[S1..S3]`) | `{ accepted, serverTime }` | `X-Device-Id`, `X-Device-Key` (SHA match) | PostgreSQL `devices`, `device_boots`, `parking_slots` | **PASS** (Simulated Device API) |
| ESP32 RFID Scan | HTTP POST JSON | `/api/v1/device/access-events` | `Scan` (`eventId UUIDv4, bootId, gate IN\|OUT, cardUid`) | `decision ALLOW\|DENY`, `reason`, `command OPEN\|NONE`, `openDurationMs`, `sessionId`, `serverTime`, `validUntil` | `X-Device-Id`, `X-Device-Key` + `bootId` match | PostgreSQL `cards`, `users`, `parking_sessions`, `access_events` | **PASS** (Simulated Device API) |
| Desktop Renderer ↔ Main | Typed Electron IPC | `backend:*`, `native:*` | Allowlist operation/resource + Zod strict schemas | Filtered DTO / `ApiResult<T>` / `CsvExportResult` | `assertTrustedSender` (`normalizeRendererUrl` + `mainFrame`) | Chromium `parking-api` cookie partition | **PASS** |
| Website & Desktop ↔ Backend | HTTP REST JSON | `/api/v1/auth/*`, `/parking/occupancy`, `/cards`, `/admin/*` | Spring Controller DTOs + `X-CSRF-TOKEN` | Paginated `items` / occupancy snapshot | `JSESSIONID` HttpOnly + RBAC (`ADMIN`/`USER`) | PostgreSQL 17.6 (`parking` DB) | **PASS** |
| Firmware Hardware Access Controller | Host C++17 | `AccessController` + `Presentations` | Hardware ticks, UID, Gate `IN`/`OUT` | Gate open duration, retry policy | Registered `bootId` flag | In-memory tabletop state | **SIMULATION PASS** (`g++` C++ host test) |
| Physical Tabletop Rig (`ESP32-01`) | GPIO / SPI / I2C / PWM | RC522, HC-SR04, SG90, IR, LCD `0x27` | Analog/pulse distances (`2–15 cm` OCCUPIED) | Servo `0°↔90°`, LCD/Buzzer | Wi-Fi + LAN `:3000` | Physical hardware | **NOT TESTED** |
