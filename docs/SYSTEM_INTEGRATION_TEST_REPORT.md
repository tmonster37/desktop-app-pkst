# Day 16 — System Integration Test Report & Matrix

Ngày 08-12-2026 · Môi trường: 4-container Docker Compose (`postgres:17.6-alpine`, `main-parking-backend`, `main-parking-frontend`, `nginx:1.28.0-alpine`), Electron `44.12.1`, MinGW `g++ 12.1.0`.

> Quy ước trạng thái: **PASS** = chạy thành công trên stack thật (`docker compose` / Postgres / Electron); **MOCK PASS** = fixture mock; **SIMULATION PASS** = mô phỏng host C++ / giả lập HTTP thiết bị; **HARDWARE PASS** = thiết bị vật lý thật; **NOT TESTED** = chưa thực hiện trong môi trường hiện tại.

## 1. System Integration Test Matrix (`SIT-01..24`)

| Test ID | Thành phần | Kịch bản kiểm thử | Điều kiện tiên quyết | Kết quả thực tế | Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SIT-01 | Docker Compose | Khởi động đủ 4 container (`db`, `backend`, `frontend`, `proxy`) | Images đã có cục bộ | `db` healthy, 3 service còn lại Up, `/api/v1/auth/csrf` HTTP 200 | `docker compose ps` | **PASS** |
| SIT-02 | Nginx Routing | Cổng `8088` chỉ cho payOS webhook; `/api/*` đi qua `:3000` | Proxy container Up | `http://127.0.0.1:8088/api/v1/auth/csrf` → HTTP `404` | Probe `:8088` | **PASS** |
| SIT-03 | Firmware C++ Policy | `access_controller_test.cpp` (deadline, retry, correlation, boot, wrap) | `g++ 12.1.0` | Compile 0 warning & passed tất cả assertions | `access_controller_test.exe` | **SIMULATION PASS** |
| SIT-04 | Firmware Protocol C++ | `protocol_test.cpp` (`ArduinoJson.h`) | Cài `ArduinoJson` trên host | Thiếu `ArduinoJson.h` trong môi trường host | Check `Documents\Arduino\libraries` | **NOT TESTED** |
| SIT-05 | Device Auth | Gửi heartbeat với `X-Device-Key` sai | Backend Up | Từ chối HTTP `401 DEVICE_UNAUTHORIZED` | Live Docker API test | **PASS** |
| SIT-06 | Heartbeat & Online | `ESP32-01` gửi `bootId`, `seq=1`, `S1..S3=FREE` | `DEVICE_KEY` hợp lệ | HTTP `200`, `accepted: true` (`35.35 ms`) | Live Docker API test | **SIMULATION PASS** |
| SIT-07 | RFID Unknown | Quét thẻ lạ `99AABBCC` tại cổng `IN` | Boot đã đăng ký | `decision: DENY`, `reason: UNKNOWN_CARD`, `command: NONE` | Live Docker API test | **SIMULATION PASS** |
| SIT-08 | RFID Unactivated | Thẻ vừa gán chưa gia hạn quét `IN` | Card `D6189345` chưa kích hoạt | `decision: DENY`, `reason: CARD_EXPIRED` | Live Docker API test | **SIMULATION PASS** |
| SIT-09 | Entry Workflow | Kích hoạt thẻ qua mock payment → quét `IN` | `S1..S3 FREE`, `D6189345 ACTIVE` | `ALLOW`, `ENTRY_ALLOWED`, `OPEN`, `3000ms`, tạo phiên `OPEN` | Live Docker API test | **SIMULATION PASS** |
| SIT-10 | Duplicate Scan | Gửi trùng `eventId` lần 2 cho `D6189345` | Đã có `AccessEvent` | Idempotent, trả lại đúng `sessionId` cũ, `0` phiên trùng | Live Docker API & DB SQL | **SIMULATION PASS** |
| SIT-11 | Already Inside | `D6189345` có phiên `OPEN` quét `IN` với `eventId` mới | Phiên `OPEN` tồn tại | `decision: DENY`, `reason: ALREADY_INSIDE` | Live Docker API test | **SIMULATION PASS** |
| SIT-12 | Sensor → UI Sync | Heartbeat `S1=OCCUPIED, S2..S3=FREE` cập nhật Web & Desktop | Electron đang mở `Bãi đỗ xe` | Sensor→Backend `47.13ms`, Backend→Web `19.4ms`, Desktop refresh `83.13ms` | `day16_integration.cjs` | **PASS** |
| SIT-13 | Concurrent Ops | Gửi song song 2 scan + 3 request đọc `/occupancy`, `/devices`, `/sessions` | Backend & DB Up | Trả cùng `sessionId` (`sameSessionReturned: true`), đọc đều HTTP `200` | `day16_integration.cjs` | **SIMULATION PASS** |
| SIT-14 | Full Lot Rejection | `S1..S3` đều `OCCUPIED`, thẻ hợp lệ `E68DE9FA` quét `IN` | Bãi đầy 3/3 | `decision: DENY`, `reason: PARKING_FULL`, `command: NONE` | Live Docker API test | **SIMULATION PASS** |
| SIT-15 | Sensor Fault `UNKNOWN` | Heartbeat `S1=UNKNOWN, S2..S3=FREE` | Backend Up | `unknownCount=1`, `freeCount=2`, `admissionAvailable=null`, scan → `OCCUPANCY_UNKNOWN` | Live Docker API test | **SIMULATION PASS** |
| SIT-16 | Exit Workflow | Khôi phục `FREE`, quét `OUT` thẻ `D6189345` | Có phiên `OPEN` | `ALLOW`, `EXIT_ALLOWED`, `OPEN`, đóng phiên `CLOSED` với `exitAt` | Live Docker API test | **SIMULATION PASS** |
| SIT-17 | Exit No Session | Quét `OUT` lần 2 khi không còn phiên `OPEN` | Đã `CLOSED` | `decision: DENY`, `reason: NO_ACTIVE_SESSION` | Live Docker API test | **SIMULATION PASS** |
| SIT-18 | Bidirectional Sync | Desktop khóa thẻ → kiểm Web/ESP32; Web sửa user → kiểm Desktop | Electron + Stack Docker | Web thấy `BLOCKED`, ESP32 trả `CARD_BLOCKED`; Desktop thấy `Day16 WebEdited A` | `day16_integration.cjs` | **PASS** |
| SIT-19 | IPC Drive-Letter Fix | Chạy Electron với path `d:\...` lowercase trên Windows | Bản build mới `49.11 kB` | Chuẩn hóa `file:///d:/` ↔ `file:///D:/` trong `assertTrustedSender`, `0` lỗi IPC | `day16_integration.cjs` & Unit test | **PASS** |
| SIT-20 | Failure Recovery | `docker compose stop backend` khi Desktop mở → `start backend` | Đang xem `Bãi đỗ xe` | Không crash/logout, giữ `S1`, hiện cảnh báo rồi tự xóa khi Backend lên lại (`0 pageErrors`) | `day16_failure_recovery.cjs` | **PASS** |
| SIT-21 | PostgreSQL Integrity | Kiểm tra 14 bảng, duplicate `OPEN` session, orphan FK | DB `main-parking-db-1` | `dup_open_sessions=0`, `orphan_sessions=0`, `orphan_cards=0`, 3 slot `S1..S3` | `psql` query audit | **PASS** |
| SIT-22 | Website E2E Regression | Chạy `frontend/tests/parking.spec.ts` trên Docker stack | Stack 4 container Up | **4/4 PASS (1.0m)** | Playwright Web report | **PASS** |
| SIT-23 | Desktop E2E Regression | `test:e2e:integration` (Docker) & `test:e2e:mock` | Stack Up + Mock server | Integration **1/1 PASS (6.1s)**; Mock **7/7 MOCK PASS (12.8s)** | Playwright Electron | **PASS / MOCK PASS** |
| SIT-24 | Physical Hardware Rig | Nạp & thử mạch ESP32-WROOM, RC522, HC-SR04, SG90, LCD thực tế | Phần cứng thật & Wi-Fi LAN | Chưa gắn thiết bị vật lý trong phiên chạy tự động này | Xem [HARDWARE_TESTING](HARDWARE_TESTING.md) | **NOT TESTED** |

## 2. Tổng kết số liệu Day 16

- **PASS (trên stack Docker / DB / Electron / Web thật):** `11` kịch bản (`SIT-01, 02, 05, 12, 18, 19, 20, 21, 22, 23 integration`).
- **SIMULATION PASS (C++ host test & HTTP Device Simulator):** `11` kịch bản (`SIT-03, 06, 07, 08, 09, 10, 11, 13, 14, 15, 16, 17` — tổng 12 dòng nếu tách từng case).
- **MOCK PASS:** `1` bộ (`SIT-23 mock` — 7 specs).
- **HARDWARE PASS:** `0` (chưa thực hiện trên mạch vật lý).
- **FAIL / BLOCKED:** `0` lỗi fail chưa sửa sau fix `BUG-16-01`.
- **NOT TESTED:** `2` hạng mục (`SIT-04 protocol_test.cpp` thiếu `ArduinoJson.h` trên host; `SIT-24` thiết bị phần cứng thật).
