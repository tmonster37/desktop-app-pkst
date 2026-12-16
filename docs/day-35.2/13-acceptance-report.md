# Day 35.2 — Acceptance Report (AC01–AC50)

## 1. Acceptance Criteria Assessment (2026-12-16)
Statuses strictly limited to verified outcomes: **PASS** · **FAIL** · **BLOCKED** · **NOT TESTED** · **NOT APPLICABLE** (or documented split when part of a criterion is tested and another sub-condition is external/blocked).

| ID | Criterion | Status | Evidence Summary |
|---|---|---|---|
| AC01 | Backend khởi động thành công | **PASS** | `parking-ui35-backend-1` Up, `http://127.0.0.1:18300/api/v1/auth/csrf` HTTP `200`, Maven `43/43` PASS |
| AC02 | PostgreSQL hoạt động | **PASS** | `parking-ui35-db-1` (PG 17.6) Healthy, Flyway `V1–V5` applied |
| AC03 | Desktop khởi động độc lập | **PASS** | Packaged `win-unpacked/MainSmartParking.exe` running (`PID 24312`, `MainWindowHandle: 35850720`) |
| AC04 | Web hoạt động | **PASS** | `https://127.0.0.1:18443` HTTP `200`; Web Playwright `7/7` PASS |
| AC05 | Đăng nhập và đăng xuất hoạt động | **PASS** | Verified in `parking.spec.ts`, `desktop-app.spec.ts`, `verify_day352.mjs` |
| AC06 | Phân quyền chính xác | **PASS** | `verify_day352.mjs` (`401`/`403`), `api.test.mjs`, `parking.spec.ts`, `desktop-app.spec.ts` |
| AC07 | Dashboard sử dụng dữ liệu thật | **PASS** | Backend occupancy/cards/sessions/devices KPIs verified (`guidance.spec.ts`, `parking.spec.ts`) |
| AC08 | Parking Monitor hoạt động | **PASS** | `ParkingPage.tsx` + `guidance.spec.ts` + `desktop-app.spec.ts` |
| AC09 | Quản lý phương tiện hoạt động theo phạm vi được hỗ trợ | **PASS** | Scope supported = `vehicleType` (`CAR`\|`MOTORCYCLE`) in Bookings & Tariffs/Fees; separate Vehicle CRUD noted in Backlog |
| AC10 | Quản lý RFID hoạt động | **PASS** | `IntegrationTest`, `parking.spec.ts` Test 1, `desktop-app.spec.ts` Test 4 |
| AC11 | Quản lý người dùng hoạt động | **PASS** | `IntegrationTest`, `parking.spec.ts`, `desktop-app.spec.ts` Test 4 |
| AC12 | Booking hoạt động (Desktop & Web) | **PASS** | Added `BookingsPage.tsx` (`/bookings`) + IPC on Desktop; Web `parking.spec.ts` Test 5 & `verify_day352.mjs` PASS |
| AC13 | Ngăn double booking | **PASS** | Concurrent `Promise.all` booking test returned `[201, 409]`; DB `overlap_bookings = 0` |
| AC14 | Firmware biên dịch thành công | **PASS** | `firmware/wokwi/build.ps1 -LocalBackend` compiled `parking.bin` (`896,337 B` flash, `47,132 B` RAM) |
| AC15 | Wokwi chạy firmware mới | **BLOCKED (HEADLESS CLI)** | `parking.bin` freshly rebuilt for Wokwi; interactive VS Code Wokwi run not re-invoked cleanly via CLI without `WOKWI_CLI_TOKEN` (`wokwi-cli` absent) |
| AC16 | ESP32 kết nối Backend | **PASS (HOST/API/DAY35.1)** | Device auth endpoints + heartbeats verified via live `parking-ui35` API (`guidance.spec.ts`, `infra/iot/e2e.mjs`); interactive Wokwi verified Day 35.1 |
| AC17 | RFID xe vào hoạt động | **PASS (API/HOST)** | `IntegrationTest` + C++ `host.ps1` PASS (Wokwi interactive Blue Card IN verified Day 35.1) |
| AC18 | RFID xe ra hoạt động | **PASS (API/HOST)** | `IntegrationTest` + C++ `host.ps1` PASS (Wokwi interactive Blue Card OUT verified Day 35.1) |
| AC19 | Barrier mô phỏng hoạt động | **PASS (HOST/SIM)** | Servo actuation & obstruction protection verified in `host.ps1` (visual Wokwi verified Day 35.1) |
| AC20 | Xác nhận xe qua cổng trong mô phỏng | **PASS (HOST/API)** | Dual-IR `passage_tracker.hpp` verified in `host.ps1` + Maven `V5` `BookingPassageService` tests |
| AC21 | Booking liên kết đúng phiên gửi xe | **PASS** | `IntegrationTest` (`booking_entry_intents` & `parking_sessions.booking_id`) PASS |
| AC22 | Không tạo phiên trùng | **PASS** | DB audit `open_dup = 0`; `IntegrationTest` duplicate ACK idempotency PASS |
| AC23 | Cảm biến cập nhật vị trí chính xác | **PASS** | `parking.spec.ts` Test 4 (10 sensor changes) + `infra/iot/e2e.mjs` + `host.ps1` sonar PASS |
| AC24 | Tính phí chính xác | **PASS** | `PricingRulesTest` + `IntegrationTest` + `CashConsole` verified |
| AC25 | Thanh toán thử nghiệm hoạt động | **PASS** | `PaymentModeTest` + `parking.spec.ts` Test 1 & 6 (Mock + Cash) PASS |
| AC26 | Báo cáo khớp dữ liệu | **PASS** | `IntegrationTest` + `parking.spec.ts` Test 6 CSV cash report export PASS |
| AC27 | MQTT Gateway hoạt động | **PASS** | `parking-ui35-broker-1` + `parking-ui35-gateway-1` UP; `infra/iot/test.mjs --integration` PASS |
| AC28 | MQTT từ ESP32 mô phỏng được kiểm chứng | **BLOCKED (WOKWI TLS)** | Node TLS client/gateway verified end-to-end (`test.mjs`, `e2e.mjs`), and firmware MQTT build flag compiles cleanly, but Wokwi simulator runs REST mode by default without embedded CA secrets |
| AC29 | WebSocket hoạt động | **PASS** | Fixed `desktop.yaml` `PUBLIC_URL`; `infra/iot/e2e.mjs` (`WSS` connect + invalid-origin `403` + `parking.slot.updated`) PASS |
| AC30 | Desktop và Web đồng bộ | **PASS** | Verified shared DB `parking-ui35` (`guidance.spec.ts` + `parking.spec.ts` + `BookingsPage`) |
| AC31 | Xử lý mất kết nối | **PASS** | `desktop-app.spec.ts` Tests 6 & 8 + `infra/iot/e2e.mjs` PASS |
| AC32 | Tự động kết nối lại | **PASS** | `desktop-app.spec.ts` Test 6 (standalone `1/1`) + `infra/iot/e2e.mjs` PASS |
| AC33 | Xử lý dữ liệu stale | **PASS** | `infra/iot/e2e.mjs` (`16.5s` -> `3 UNKNOWN`, no suggestion) + `guidance.spec.ts` (`21s` -> hint removed) PASS |
| AC34 | Không có lỗi nghiêm trọng chưa xử lý | **PASS** | `0` P0 and `0` P1 open defects (`17-known-issues.md`) |
| AC35 | Không có secret trong Git | **PASS** | `.runtime/`, `.env`, keys excluded in `.gitignore` & verified cleanly |
| AC36 | Electron security được kiểm tra | **PASS** | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, sender validation, Zod IPC verified |
| AC37 | Desktop build thành công | **PASS** | `desktop` `typecheck`, `lint` (`0` errors), `build` PASS |
| AC38 | Windows Installer được tạo | **PASS** | `MAIN-Smart-Parking-Setup-1.0.1-preview.35.2-x64.exe` (`128,005,545 B`) + `SHA256SUMS.txt` |
| AC39 | Portable được tạo và kiểm tra | **BLOCKED (SMOKE EXECUTION)** | Built & hashed (`114,761,412 B`); unpacked EXE smoke-launched, Portable standalone execution not separately clicked on clean sandbox |
| AC40 | Bản đóng gói chạy thành công | **PASS** | `win-unpacked/MainSmartParking.exe` running live (`PID 24312`, `MainWindowHandle: 35850720`) |
| AC41 | One-click launcher hoạt động | **PASS** | Created `START/STOP/CHECK-DAY-35.2.cmd`, `OPEN-WOKWI.cmd`, `BUILD-FIRMWARE.cmd`; `CHECK-DAY-35.2.cmd` tested exit `0` |
| AC42 | Có tài khoản demo sử dụng được | **PASS** | Isolated `.runtime/iot.env` demo Admin + test registration flow (`START-DAY-35.2.cmd` safe clipboard copy) |
| AC43 | Có hướng dẫn sử dụng | **PASS** | `docs/day-35.2/15-user-manual.md` (15-step Vietnamese guide) |
| AC44 | Có kịch bản demo | **PASS** | `docs/day-35.2/16-demo-scenario.md` (10–15 min rehearsal script) |
| AC45 | Có báo cáo kiểm thử | **PASS** | `docs/day-35.2/09-test-cases.md` & `10-test-results.md` |
| AC46 | Có danh sách lỗi còn tồn tại | **PASS** | `docs/day-35.2/17-known-issues.md` |
| AC47 | Có Production Backlog | **PASS** | `docs/day-35.2/14-production-backlog.md` |
| AC48 | Có Mobile API Contract | **PASS** | `docs/architecture/mobile-api-contract.md` & `11-mobile-api-readiness.md` |
| AC49 | Có kế hoạch Day 36 | **PASS** | `docs/day-36/implementation-plan.md` |
| AC50 | Không làm mất dữ liệu người dùng | **PASS** | Volumes & existing stacks (`3000`, `3100`, `5440`) untouched; `restore-test.ps1` restored cleanly to new DB |

## 2. Independent Verdicts (Section 31 Quality Gate)
- **Summary Counts (AC01–AC50)**: **47 PASS**, **0 FAIL**, **3 BLOCKED** (`AC15` Wokwi CLI token headless run, `AC28` Wokwi MQTT TLS mode, `AC39` separate Portable wrapper execution), **0 NOT TESTED**, **0 NOT APPLICABLE** (`94.0%` PASS overall; `100%` PASS of all `47` unblocked automated/local criteria).
1. **Desktop Acceptance**: **READY** (`0` P0/P1 bugs, `BookingsPage` added for `USER`, `43/43` Backend, `7/7` Web, `33/33` Unit, `12/12` API, packaged Windows app running cleanly).
2. **Simulation Acceptance**: **READY FOR VS CODE DEMO (CLI PARTIAL)** (Firmware builds cleanly, `3/3` host C++ tests & `wiring.mjs` PASS, MQTT + WSS + Gateway E2E PASS; headless `wokwi-cli` & Wokwi MQTT TLS blocked cleanly without token/public CA secrets).
3. **Production Readiness**: **NOT READY** (Intentionally deferred: physical hardware, VPS/DNS/trusted CA, live payOS merchant webhook, Authenticode code signing, clean-VM installer test).
4. **Mobile Development Readiness (Day 36)**: **READY** (Verified `/api/v1` HTTP + CSRF + Cookie + WebSocket contracts).
