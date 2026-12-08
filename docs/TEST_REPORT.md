# Day 15 — Test Report & Coverage Matrix

Ngày 08-12-2026 · Nhánh: `feature/day-15-testing-and-bug-fixes`

## 1. Test Infrastructure & Frameworks

| Lớp kiểm thử | Công cụ / Framework | Lệnh thực thi | Yêu cầu môi trường |
| --- | --- | --- | --- |
| Spring Boot Backend | JUnit 5 + Spring Boot Test + EmbeddedPostgres | `.\mvnw.cmd test` (trong `backend/`) | Java 21, chạy ngoài Windows Sandbox |
| Desktop API Contract | Node Test Runner (`node:test`) + HTTP Fixture | `npm run test:api` (trong `desktop/`) | Node.js 24, không cần Backend |
| Desktop Unit & Component | Vitest 5.1 + React Testing Library + jsdom | `npm run test:unit` (trong `desktop/`) | Node.js 24 |
| Desktop Mock E2E | Playwright (`_electron`) + Mock HTTP Server | `npm run test:e2e:mock` (trong `desktop/`) | Windows Desktop (`BypassSandbox`), gỡ `ELECTRON_RUN_AS_NODE` |
| Desktop Real Backend E2E | Playwright (`_electron`) | `npm run test:e2e:integration` (trong `desktop/`) | Stack local `http://localhost:3000` + tài khoản env |
| Website E2E | Playwright (`chromium` / Chrome channel) | `npm run test:e2e` (trong `frontend/`) | Stack local `http://127.0.0.1:3000` |
| API & Latency Live Check | Node `fetch` đối chiếu trực tiếp `/api/v1/*` | Script đối chiếu trên stack `http://localhost:3000` | Stack local chạy cổng `3000` |

## 2. Kết quả tổng hợp theo Suite

| Suite | Tổng ca | PASS | MOCK PASS | FAIL | BLOCKED | NOT TESTED | Thời gian / Ghi chú |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Backend Maven (`.\mvnw.cmd test`) | 31 | 31 | 0 | 0 | 0 | 0 | 43.582s (`AuthLoggingTest` 2, `IntegrationTest` 27, `PaymentModeTest` 1, `PayosSignatureTest` 1) |
| Desktop Typecheck & Lint (`--quiet`) | 2 | 2 | 0 | 0 | 0 | 0 | `typecheck` Node+Web PASS; `lint --quiet` 0 errors |
| Desktop Build (`electron-vite build`) | 1 | 1 | 0 | 0 | 0 | 0 | `main` 48.80 kB, `preload` 2.03 kB, `renderer` 2,176.09 kB |
| Desktop API Contract (`test:api`) | 10 | 0 | 10 | 0 | 0 | 0 | HTTP fixture loopback (`1.24s`) |
| Desktop Unit & Component (`test:unit`) | 28 | 28 | 0 | 0 | 0 | 0 | 8 files (`8.59s`) gồm metrics, pollingPolicy, nativeServices, uiComponents |
| Desktop E2E Mock (`test:e2e:mock`) | 7 | 0 | 7 | 0 | 0 | 0 | 7 specs / 12.9s trên Electron thật + mock server |
| Desktop E2E Real Backend (`integration`) | 1 | 1 | 0 | 0 | 0 | 0 | 6.3s trên Spring Boot + PostgreSQL local (11 màn + CRUD + RBAC) |
| Frontend Typecheck & Next Build | 2 | 2 | 0 | 0 | 0 | 0 | Sau nâng cấp `next@16.5.1` (`typecheck` + `next build` PASS) |
| Frontend Playwright E2E (`test:e2e`) | 4 | 4 | 0 | 0 | 0 | 0 | 1.1m trên Chrome + `next@16.5.1` + Spring Boot + PostgreSQL |
| Live API HTTP Status & Security Check | 6 | 6 | 0 | 0 | 0 | 0 | `401` unauth, `401` bad creds, `403` no CSRF, `400` bad DTO, `404` missing card, `200` SSR/API |
| **Tổng cộng thực thi trong Day 15** | **92** | **75** | **17** | **0** | **0** | — | — |

## 3. Hạng mục NOT TESTED / Ngoài phạm vi tự động hóa

- **Hardware ESP32 / Wokwi thực tế:** **NOT TESTED** trong phiên này (chưa kết nối mạch vật lý qua USB/LAN).
- **OS Save Dialog native UI & Click popup Windows Notification / Tray thực địa:** **NOT TESTED** tự động (chỉ kiểm tra qua unit/IPC `NativePreferencesService`, `exportService`, `hasSingleInstanceLock`, `Notification.isSupported`, ghi `<userData>/logs/app.log`).
- **Tương tác Dừng/Khởi động lại Spring Boot container thật giữa phiên Desktop:** Cơ chế phục hồi đã **MOCK PASS** trong `test:e2e:mock`; chưa kill java process giữa phiên chạy thật ở Day 15.
- **Excel XLSX Export & Bộ cài Windows `.exe` có ký số:** Thuộc tùy chọn tương lai / Day 17 (**NOT STARTED** / **NOT TESTED**).
