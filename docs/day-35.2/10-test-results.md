# Day 35.2 — End-to-End Execution Results (2026-12-16)

| ID | Status | Actual Result & Verified Evidence |
|---|---|---|
| E2E01 | **PASS** | `parking-ui35` 6 containers (`db`, `backend`, `frontend`, `proxy`, `broker`, `gateway`) UP; `18300=200`, `18443=200`, `18883` listening |
| E2E02 | **PASS** | Verified via Desktop `guidance.spec.ts` on `http://127.0.0.1:18300` + live `MainSmartParking.exe` |
| E2E03 | **PASS** | Verified via Web Playwright `parking.spec.ts` (7/7 PASS on `https://localhost:18443`) |
| E2E04 | **PASS** | `parking.spec.ts` Test 1 & Test 5 registered new `USER` accounts (`POST /api/v1/auth/register` -> `201`) + rate-limit `429` verified |
| E2E05 | **PARTIAL** | `vehicleType` (`CAR`\|`MOTORCYCLE`) verified end-to-end in Booking & Fee Assessment (`IntegrationTest` + `BookingsPage`); separate Vehicle/Plate CRUD not in Backend schema |
| E2E06 | **PASS** | `IntegrationTest` (43/43) & `parking.spec.ts` Test 1 created RFID cards (`POST /api/v1/admin/cards`) |
| E2E07 | **PASS** | `parking.spec.ts` & `IntegrationTest` & Desktop `desktop-app.spec.ts` verified `ENABLED`/`BLOCKED` transitions |
| E2E08 | **PASS** | `parking.spec.ts` Test 1 & `PaymentModeTest` verified renewal order creation, mock payment & expiry extension (`OrderPaymentPanel` in Desktop) |
| E2E09 | **PASS** | `parking.spec.ts` Test 5 + `verify_day352.mjs` verified availability, create, confirm (`CONFIRMED`), cancel (`CANCELLED`) + Desktop `BookingsPage` build verified |
| E2E10 | **PASS** | Live `verify_day352.mjs` concurrent `Promise.all` booking test returned `[201, 409]` on `http://127.0.0.1:18300` |
| E2E11 | **PASS** | Backend `IntegrationTest` + `hardware_test`/`protocol_test` C++ suites PASS (`Wokwi interactive Blue Card IN` verified on Day 35.1 baseline) |
| E2E12 | **PASS (HOST/SIM)** | Servo actuation & pulse logic verified in `host.ps1`; visual Wokwi servo verified in Day 35.1; `wokwi-cli` token absent for Day 35.2 headless CLI run |
| E2E13 | **PASS (HOST/UNIT)** | `passage_tracker.hpp` dual-IR directional verification (`GPIO 34` + `GPIO 2`) verified in `host.ps1` + Maven `IntegrationTest` (`V5`) |
| E2E14 | **PASS** | `IntegrationTest` + existing `parking_sessions` records (`0` duplicate OPEN sessions in DB) PASS |
| E2E15 | **PASS** | `parking.spec.ts` Test 4 (10 sensor changes) + `infra/iot/e2e.mjs` + `host.ps1` sonar test PASS |
| E2E16 | **PASS** | `guidance.spec.ts` (`S2` suggestion updates on heartbeat) + `desktop-app.spec.ts` Tests 2 & 6 PASS |
| E2E17 | **PASS** | `parking.spec.ts` Test 4 (`28.3s`) + `infra/iot/e2e.mjs` (`parking.slot.updated` WSS frame) PASS |
| E2E18 | **PASS** | Backend `IntegrationTest` + `host.ps1` PASS (Day 35.1 interactive Blue Card OUT PASS) |
| E2E19 | **PASS** | `IntegrationTest`, `PricingRulesTest`, and `parking.spec.ts` Test 6 verified tariff calculation |
| E2E20 | **PASS** | `PaymentModeTest` + `IntegrationTest` + `parking.spec.ts` Test 1 & 6 (mock payment + cash receipt) PASS |
| E2E21 | **PASS (HOST/UNIT)** | `host.ps1` (`obstruction reopen` test prevents premature gate closing while IR active) PASS |
| E2E22 | **PASS** | `IntegrationTest` + DB integrity query (`bad_dates = 0` for all `exit_at < entry_at`) PASS |
| E2E23 | **PASS** | `infra/iot/e2e.mjs` + `parking.spec.ts` Test 4 PASS |
| E2E24 | **PASS** | `parking.spec.ts` Test 6 (CSV cash-only report export) + Desktop `ReportsPage`/`CashConsole` verified |
| E2E25 | **PASS** | `IntegrationTest` + `host.ps1` (`cooldown` / `open-once` policy) PASS |
| E2E26 | **PASS** | `IntegrationTest` + Day 35.1 Wokwi `UNKNOWN_CARD` baseline PASS |
| E2E27 | **PASS** | `IntegrationTest` verifies blocked/expired card denial |
| E2E28 | **PASS** | `IntegrationTest` verifies capacity denial on full lot |
| E2E29 | **PASS** | `infra/iot/e2e.mjs` (`16.5s` -> `OFFLINE` / `3 UNKNOWN` / no suggestion) & `guidance.spec.ts` (`21s` -> hint removed) PASS |
| E2E30 | **PASS** | `infra/iot/e2e.mjs` (`seq: 2` recovery -> `ONLINE` + `S1`) PASS |
| E2E31 | **PASS** | `infra/iot/test.mjs --integration` (`Day 33/35 heartbeat, duplicate, recovery, reboot and obsolete boot passed`) PASS |
| E2E32 | **PASS** | `desktop-app.spec.ts` Tests 6 & 8 verify backend disconnection warning + automatic recovery without crash |
| E2E33 | **PASS** | `infra/iot/e2e.mjs` + `realtime.ts` backoff/watchdog unit logic PASS |
| E2E34 | **PASS** | `desktop-app.spec.ts` Test 7 (`ADMIN` -> logout -> `USER` cache isolation & RBAC) PASS |
| E2E35 | **PASS** | `nativeServices.test.ts` + `MainSmartParking.exe` single-instance & bounds persistence verified |
| E2E36 | **PASS** | Unpacked `release/day35.2/win-unpacked/MainSmartParking.exe` launched & verified (`MainWindowHandle != 0`) |
| E2E37 | **PARTIAL / BLOCKED (CLEAN VM)** | Installer `.exe` built & hashed (`SHA256SUMS.txt`); clean VM install execution `BLOCKED` (no isolated Windows Sandbox/VM available here) |
| E2E38 | **BLOCKED (CLEAN VM)** | Cannot safely run uninstaller on developer host without clean Sandbox/VM |
| E2E39 | **PASS** | `./infra/iot/restore-test.ps1` dumped & restored `5` Flyway migrations into `restore_2d4989950b174f6694124cc401e1a53f` PASS |
| E2E40 | **NOT TESTED** | 30-minute unattended soak run deferred to manual pre-demo rehearsal (`docs/day-35.2/08-performance-report.md`) |
