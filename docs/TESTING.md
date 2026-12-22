# Kiểm thử

## Day 16 — Full System Integration Testing (08-12-2026, nhánh `feature/day-16-system-integration`)

Chi tiết đầy đủ tại [SYSTEM_INTEGRATION](SYSTEM_INTEGRATION.md), [SYSTEM_INTEGRATION_TEST_REPORT](SYSTEM_INTEGRATION_TEST_REPORT.md), [ACCEPTANCE_REPORT](ACCEPTANCE_REPORT.md) và [HARDWARE_TESTING](HARDWARE_TESTING.md):

- **Docker Compose 4 Container (`docker compose up -d`):** `main-parking-db-1` (`postgres:17.6-alpine` Healthy), `main-parking-backend-1`, `main-parking-frontend-1`, `main-parking-proxy-1` (`nginx:1.28.0` port `3000` & `127.0.0.1:8088` webhook-only → HTTP `404` cho `/api/v1/auth/csrf`). Lưu ý: `docker compose up --build -d` bị lỗi TLS Docker Hub (`x509: certificate signed by unknown authority`), chạy bằng cached local images.
- **Firmware Host C++ (`g++ 12.1.0`):** `firmware/test/access_controller_test.cpp` **SIMULATION PASS**; `firmware/test/protocol_test.cpp` **NOT TESTED** (thiếu `ArduinoJson.h` trên host).
- **Simulated ESP32 + Entry/Exit + Concurrency + Bidirectional Sync (`day16_integration.cjs` trên Docker stack):** **PASS / SIMULATION PASS** — Heartbeat (`35.35 ms`), Invalid key (`401`), Unknown/Unactivated/Blocked/AlreadyInside/FullLot/UnknownSensor (`DENY` chuẩn reason), Entry/Exit (`ALLOW/OPEN/3000ms`), Idempotent duplicate `eventId`, Sensor→Backend (`47.13 ms`), Backend→Web (`19.40 ms`), Backend→Desktop UI (`83.13 ms`), Concurrent scan+reads (`0` duplicate session), khóa thẻ Desktop → Web & ESP32 nhận ngay, sửa User Web → Desktop cập nhật ngay.
- **Failure Recovery (`docker compose stop/start backend` khi Desktop đang mở):** **PASS** — không crash, không tự logout, giữ `S1`, hiện & xóa cảnh báo lỗi kết nối (`0 pageErrors`).
- **PostgreSQL Integrity (`psql` trên `main-parking-db-1`):** **PASS** — `14` bảng, `dup_open_sessions=0`, `orphan_sessions=0`, `orphan_cards=0`, `3` slot `S1..S3`.
- **Full Regression trên Docker stack:** Website E2E **4/4 PASS (1.0m)**; Desktop Real Backend E2E **1/1 PASS (6.1s)**; Desktop Mock E2E **7/7 MOCK PASS (12.8s)**; Desktop `test:unit` **29/29 PASS** (gồm regression `normalizeRendererUrl`); `test:api` **10/10 MOCK PASS**; `typecheck` & `build` **PASS**.
- **Physical Tabletop Hardware (`ESP32-01`):** **NOT TESTED** trong phiên này.

## Day 15 — Kiểm thử toàn diện, Security Audit & Bug Fixes (08-12-2026, nhánh `feature/day-15-testing-and-bug-fixes`)

Tổng hợp đầy đủ ở [TEST_REPORT](TEST_REPORT.md), [BUG_REPORT](BUG_REPORT.md), [SECURITY_AUDIT](SECURITY_AUDIT.md) và [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md):

- **Backend Maven (`.\mvnw.cmd test` trong `backend/`, ngoài Sandbox do EmbeddedPostgres):** **PASS (31/31 ca trong 43.582s)** — `AuthLoggingTest` (2), `IntegrationTest` (27), `PaymentModeTest` (1), `PayosSignatureTest` (1).
- **Website (`frontend/` sau nâng cấp `next@16.5.1` sửa `BUG-15-01`):** `npm audit` **0 vulnerabilities**; `npm run typecheck` **PASS**; `npm run build` **PASS**; Playwright E2E `npm run test:e2e` **4/4 PASS (1.1m)** trên Chrome + stack local.
- **Desktop (`desktop/`):** `typecheck` **PASS**; `lint -- --quiet` **PASS (0 lỗi, 49 cảnh báo CRLF)**; `test:api` **MOCK PASS (10/10)**; `test:unit` **PASS (8/8 file, 28/28 ca — bổ sung `dashboardMetrics.test.ts` 4 ca & `uiComponents.test.tsx` 5 ca)**; `build` **PASS**; `test:e2e:mock` **MOCK PASS (7/7 trong 12.9s)**; `test:e2e:integration` **PASS (1/1 trong 6.3s)** trên Spring Boot + PostgreSQL local; `npm audit --omit=dev` **0 vulnerabilities** (`12` devDependencies ở `electron-builder`).
- **Hiệu năng & API Live:** 10x API p50 từ `6.22–11.61 ms` (max `13.67 ms`); Electron cold start `1,581 ms`, 14 lần chuyển màn hình giữ nguyên `usedJSHeapSize = 11.35 MB`; HTTP status thực tế `401`/`403`/`400`/`404` chuẩn xác.
- **Hardware ESP32/Wokwi & OS native UI click trực tiếp:** **NOT TESTED** trong phiên này.

## Day 14 — Native Windows Features & Data Export (08-12-2026, nhánh `feature/desktop-day-14-native-features`)

- **Typecheck (`npm run typecheck`):** **PASS** (`tsconfig.node.json` + `tsconfig.web.json`).
- **Lint (`npm run lint -- --quiet`):** **PASS** (`0 lỗi`; `npm run lint` còn `49` cảnh báo CRLF `prettier/prettier`).
- **API Contract Tests (`npm run test:api`):** **PASS (10/10)**.
- **Unit & Component Tests (`npm run test:unit`):** **PASS (6/6 file, 19/19 ca)** — bổ sung `nativeServices.test.ts` (`5` ca: logger redaction + rotation `1 MB`, `validateWindowBounds` & multi-monitor recovery, `buildCsvContent` / `sanitizeCsvFilename` tiếng Việt + formula injection, background monitoring `>= 15s` / `401` halt, notification deduplication & cooldown).
- **Build (`npm run build`):** **PASS** (`out/main/index.js` 48.80 kB, `out/preload/index.js` 2.03 kB, `out/renderer/assets/index-DP4ZbMLd.js` 2,175.00 kB).
- **Playwright Electron E2E Mock (`npm run test:e2e:mock`):** **MOCK PASS (7/7 ca trong 12.3s)** — bao gồm tab `Thông báo` / `Desktop` / `Giới thiệu`, bật/tắt `Giám sát nền khi ẩn cửa sổ`, phím tắt `Ctrl+2` / `Ctrl+,`, nút `Xuất CSV` trên `Thẻ RFID`, `Người dùng`, `Thiết bị IoT` và regression 6 viewport Light/Dark.
- **Playwright Electron E2E Real Backend (`npm run test:e2e:integration`):** **PASS (1/1 ca trong 6.4s)** trên Spring Boot + PostgreSQL local (`http://localhost:3000`).
- **Kiểm thử Native Windows trực tiếp (Electron `44.12.1` trên Windows 11):** **PASS** cho `hasSingleInstanceLock: true`, khởi chạy instance thứ 2 thoát với mã `0` và kích hoạt log `Second instance attempted` ở instance chính, `Notification.isSupported(): true`, ghi thật `<userData>/logs/app.log` và `<userData>/native-preferences.json`.
- **Chưa kiểm thử tự động / Giới hạn:** Tương tác click trực tiếp lên Windows Save Dialog OS (`dialog.showSaveDialog` native modal bị OS quản lý) và hành vi OS Tray click thực địa (**NOT TESTED tự động**, mới kiểm tra unit/IPC và khởi tạo Tray); Excel XLSX (**NOT STARTED**); màn hình phụ vật lý ngắt kết nối kiểm qua unit test `validateWindowBounds` (**MOCK/UNIT PASS**).

## Day 13 — Live Monitoring, Adaptive Polling & Connection Recovery (08-12-2026, nhánh `feature/desktop-day-13-live-monitoring`)

- **Typecheck (`npm run typecheck`):** **PASS** (`tsconfig.node.json` + `tsconfig.web.json`).
- **Lint (`npm run lint -- --quiet`):** **PASS** (`0 lỗi`; `npm run lint` còn 49 cảnh báo CRLF `prettier/prettier`).
- **API Contract Tests (`npm run test:api`):** **PASS (10/10)** — bao gồm kiểm thử header `Retry-After: 7` cho HTTP `429` (`retryAfterMs: 7000`) và bỏ qua header không hợp lệ.
- **Unit & Component Tests (`npm run test:unit`):** **PASS (5/5 file, 14/14 ca)** — bổ sung `pollingPolicy.test.ts` (4 ca: dừng trên 401/403/paused, adaptive backoff trần `30.000 ms`, `Retry-After` trần `120.000 ms`, 8 trạng thái UI) và mở rộng `monitoringStore.test.ts` (3 ca: chu kỳ `2s–60s`, monotonic `lastUpdatedAt` + `resetSessionState`, validate `parseMonitoringPreferences`).
- **Build (`npm run build`):** **PASS** (`out/main/index.js` 26.05 kB, `out/preload/index.js` 0.98 kB, `out/renderer/assets/index-D3BGous-.js` 2,150.13 kB).
- **Playwright Electron E2E Mock (`npm run test:e2e:mock`):** **MOCK PASS (7/7 ca trong 11.6s)** — bao phủ `Live · 60s` / `Live · 2s` / `Khôi phục mặc định`, bật/tắt `AutoRefresh`, giữ snapshot cuối khi mất kết nối → hiện `Đã khôi phục kết nối` khi server online lại, shared occupancy cache (`≤ 1` GET), và 6 viewport Light/Dark theme.
- **Playwright Electron E2E Real Backend (`npm run test:e2e:integration`):** **PASS (1/1 ca trong 7.2s)** — chạy trên Spring Boot + PostgreSQL local (`http://localhost:3000`).
- **Đối chiếu đồng bộ Website–Desktop (cùng DB):** `GET /api/v1/parking/occupancy`, `/api/v1/admin/devices`, `/api/v1/parking/sessions`, `/api/v1/admin/access-events` và route Website `/parking`, `/admin/devices` (`HTTP 200`) xác nhận dữ liệu nhất quán (`ESP32-01 OFFLINE`, `stale: true`, `capacity: 3`).
- **Hardware ESP32 / Wokwi:** **NOT TESTED** trực tiếp trong phiên này.

## Nghiệm thu Day 12 — kết quả 08-12-2026 (nhánh `feature/desktop-day-12-acceptance`)

Chạy đầy đủ trên nền mã nguồn hợp nhất (Day 13 + Desktop UI/UX Redesign + Website UI/UX Redesign) kết nối Spring Boot + PostgreSQL local qua gateway `http://localhost:3000`:

- **Typecheck (`npm run typecheck`):** **PASS** (`tsconfig.node.json` + `tsconfig.web.json`).
- **Lint (`npm run lint -- --quiet`):** **PASS** (0 lỗi; `npm run lint` còn 49 cảnh báo CRLF `prettier/prettier`).
- **Build (`npm run build`):** **PASS** (`out/main/index.js` 25.26 kB, `out/preload/index.js` 0.98 kB, `out/renderer/assets/index-DMxIBpV3.js` 2,138.39 kB).
- **API Tests (`npm run test:api`):** **PASS (10/10)**.
- **Unit & Component Tests (`npm run test:unit`):** **PASS (4/4 file, 9/9 ca)**.
- **Playwright Electron E2E Mock (`npm run test:e2e:mock`):** **MOCK PASS (7/7 ca trong 11.6s)** — gồm kiểm tra mất kết nối & phục hồi snapshot, shared occupancy cache (`≤ 1` GET), và responsive 6 kích thước (`1920×1080` → `1024×700`) trên Light/Dark theme.
- **Playwright Electron E2E Real Backend (`npm run test:e2e:integration`):** **PASS (1/1 ca trong 6.6s)** — đăng nhập `ADMIN` thật, 11 màn hình, tạo/sửa user (`d12u_1796742262512` / `Day12 Edited 2512`), tạo/khóa/mở khóa thẻ RFID (`D12F2EF0`), kiểm tra audit log `CARD_STATUS_CHANGED`, đăng xuất, đăng nhập lại bằng `USER` mới để xác nhận RBAC & cache isolation, `0 pageerror`.
- **Đối chiếu Web–Desktop (cùng PostgreSQL):** Xác minh `/api/v1/admin/users`, `/api/v1/cards`, `/api/v1/parking/occupancy` và route Website `/admin/users`, `/admin/cards` trả `HTTP 200` với đúng dữ liệu vừa tạo từ Desktop; request không cookie bị chặn `HTTP 401`.
- **Dependency Security Audit (`npm audit --omit=dev`):** **PASS (0 lỗ hổng runtime)**; `npm audit` đầy đủ có 12 cảnh báo `devDependencies` (11 moderate, 1 high `tar` qua `electron-builder`).
- **Chưa kiểm tra trực tiếp:** Ngắt/bật lại tiến trình Spring Boot thật giữa phiên Desktop (đã **MOCK PASS** bằng fixture), phần cứng ESP32 vật lý và bộ cài `.exe` đã ký (thuộc phạm vi phát hành).

## Website UI/UX Redesign — kết quả 08-12-2026 (nhánh `feature/web-ui-ux-redesign`)

- **Typecheck (`npm run typecheck` trong `frontend/`):** **PASS**.
- **Production Build (`npm run build` trong `frontend/`):** **PASS**.
- **Playwright E2E Regression (`npx playwright test` trên `frontend/tests/parking.spec.ts` với Chrome channel, chạy cùng Spring Boot + PostgreSQL thật):** **4/4 PASS (59.3s)** — bao phủ đăng ký, USER empty state, ADMIN guard, cấp thẻ RFID, tạo đơn gia hạn & thanh toán mock (`Callback lặp`), ESP32 heartbeat + access events IN/OUT, lịch sử gửi xe, nhật ký quét, audit log (`CARD_RENEWED`), từ chối thiếu CSRF (403), từ chối device API thiếu key (401), khóa form trước JS hydration, và 10 lần cập nhật cảm biến 3 giây + stale UNKNOWN.
- **Responsive, Dark Mode, Mobile Drawer & Accessibility Check (Chrome trên stack thật):** **PASS** — 0 lỗi tràn ngang ở cả 7 viewport (`1920×1080`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `320×568`), `data-theme="dark"` hoạt động, Mobile Drawer mở/đóng chuẩn, `0` nút/link rỗng accessible name, `0` console/page errors sau đăng nhập.
- **Ảnh chụp Before / After:** lưu tại `frontend/docs/screenshots/`.
- **Chưa kiểm tra:** Lighthouse/Core Web Vitals và trình đọc màn hình NVDA/VoiceOver chuyên sâu (**NOT TESTED**).

## Hệ thống kiểm thử tự động Desktop (07-12-2026)

### 1. Hướng dẫn chạy từng loại kiểm thử (trong `desktop/`)

| Loại kiểm thử | Công cụ | Lệnh chạy | Yêu cầu môi trường |
| --- | --- | --- | --- |
| Typecheck | TypeScript | `npm run typecheck` | Node.js 24 |
| Lint | ESLint + Prettier | `npm run lint -- --quiet` | Node.js 24 |
| API Contract & HTTP Fixture | Node Test Runner | `npm run test:api` | Không cần Backend thật |
| Unit & Component Tests | Vitest + React Testing Library + jsdom | `npm run test:unit` | Không cần Backend thật |
| Electron E2E (Mock) | Playwright (`_electron`) | `npm run build && npm run test:e2e:mock` | Windows Desktop (gỡ `ELECTRON_RUN_AS_NODE`), sinh HTML report tại `desktop/playwright-report/` |
| Electron E2E (Real Backend) | Playwright (`_electron`) | `npm run test:e2e:integration` | Cần `PARKING_TEST_BACKEND_URL`, `PARKING_TEST_ADMIN_USER`, `PARKING_TEST_ADMIN_PASS` trỏ tới Backend thử nghiệm cô lập |
| Backend API Collection | Postman | Import `desktop/tests/postman/MAIN-Smart-Parking-API.postman_collection.json` | Điền `baseUrl`, `username`, `password` trong Postman Environment |
| CI tự động | GitHub Actions | Tự động chạy khi push / PR (`.github/workflows/desktop-ci.yml`) | Ubuntu (`checks`) + Windows (`electron-e2e-windows`) |

### 2. Kết quả chạy kiểm thử thực tế (07-12-2026)

- **Typecheck (`npm run typecheck`):** **PASS** (Node + Web).
- **Lint (`npm run lint -- --quiet`):** **PASS** (0 lỗi; còn các cảnh báo CRLF Prettier có sẵn trên checkout Windows).
- **API Tests (`npm run test:api`):** **PASS** (10/10 ca).
- **Unit & Component Tests (`npm run test:unit`):** **PASS** (4/4 file, 9/9 ca: `monitoringStore`, `exportCsv`, `authAndPermissions`, `componentsAndPages`).
- **Build (`npm run build`):** **PASS** (`main`, `preload`, `renderer`).
- **Playwright Electron E2E Mock (`npm run test:e2e:mock`):** **MOCK PASS** (6/6 ca trong 5.3s, bao phủ 14 nhóm kịch bản: Auth/RBAC, Dashboard, Parking Monitor, Entry/Exit, RFID, Users, IoT Devices, Reports + shared occupancy cache, System Logs, Settings Tabs, Live Monitoring, Backend disconnection & recovery, Cache isolation, Dark Mode & Responsive 1024×700; xuất HTML report tại `desktop/playwright-report/index.html`).
- **Playwright Electron E2E Real Backend (`npm run test:e2e:integration`):** **NOT TESTED** (1 skipped — chưa bật biến môi trường trỏ tới Backend/PostgreSQL thử nghiệm cô lập).

## Day 12 — kết quả 05-12-2026

- `npm.cmd run test:api`: 10/10 PASS. `npm.cmd run build`: TypeScript Node/Renderer và Vite build PASS. `npm.cmd run lint`: exit 0, 0 lỗi, 358 cảnh báo Prettier/CRLF hiện có.
- `npm.cmd exec -- electron scripts/operations-smoke.mjs` (gỡ `ELECTRON_RUN_AS_NODE` trong tiến trình thử): MOCK PASS trên Windows, gồm các màn Day 10–11, IPC và layout. Ca mới đo occupancy: trước sửa Dashboard → Reports gửi 2 GET; sau dùng query chung còn 1 GET khi dữ liệu mới. Chạy Electron trong sandbox bị chặn khởi động; lệnh thành công khi chạy ngoài sandbox.
- Source review: [kiểm toán 11 màn](../desktop/docs/INTEGRATION_AUDIT.md). Không có Backend lắng nghe ở 3000/8080; không có Docker CLI/PostgreSQL CLI trong môi trường. TC12-01–12 với Backend/DB thật, mutation, đối chiếu Web–Desktop và bản đóng gói mới: **NOT TESTED/BLOCKED**.

| Ca nghiệm thu thật | Trạng thái phiên này |
| --- | --- |
| TC12-01–02 đăng nhập, Dashboard Web/Desktop | BLOCKED — chưa có Backend/DB thử nghiệm |
| TC12-03–05 tạo/sửa/khóa thẻ thử nghiệm | BLOCKED — không ghi trên dữ liệu production |
| TC12-06–07 lịch sử và quyền USER/ADMIN | BLOCKED — thiếu tài khoản/môi trường thử nghiệm |
| TC12-08–09 dừng/khởi động Backend | BLOCKED — chưa có dịch vụ để điều khiển |
| TC12-10–11 logout và đổi tài khoản | BLOCKED — cần kiểm Backend thật; fixture lịch sử đã có |
| TC12-12 theme hai chế độ | MOCK PASS — smoke Windows fixture ở 1440×900 và 1024×700 |

## Day 11 — kết quả 05-12-2026

- `npm.cmd run build`: typecheck Node/Renderer và bundle main/preload/renderer qua.
- `npm.cmd run test:api`: 10/10 qua, gồm ca audit schema xóa JSON trước/sau. `npm.cmd run lint`: 0 lỗi, 358 cảnh báo định dạng từ checkout Windows.
- `npm.cmd exec -- electron scripts/operations-smoke.mjs`: PASS trên Windows với HTTP fixture loopback, kiểm route Devices/Reports/Transactions/Logs/Settings, nội dung từ API fixture, kích thước 1440 × 900 và 1024 × 700, query orders và audit JSON redaction. Smoke có cả regression Day 10. Đã xem ảnh Reports 1440 × 900 sau khi dữ liệu tải và Devices 1024 × 700; bảng và biểu đồ không tràn ngang. Chạy ngoài sandbox công cụ do ACL AppContainer của thư mục Electron; không thay đổi ACL.
- Chưa chạy Spring Boot/PostgreSQL thật, thử hardware, thanh toán thật hoặc kiểm installer trong phiên Day 11. Kết quả fixture không chứng minh integration thật.

## Day 10 — kết quả hiện tại

`npm.cmd run build` đã qua sau cập nhật ba màn, validation, cache và filter (typecheck Node/Renderer và bundle). `npm.cmd run lint` thoát 0 với 0 lỗi, 531 cảnh báo CRLF/Prettier từ checkout Windows. `npm.cmd run test:api` đạt 9/9. Smoke `npm.cmd exec -- electron scripts/login-smoke.mjs` qua regression phiên/điều hướng. Smoke `npm.cmd exec -- electron scripts/management-smoke.mjs` qua trên Windows với HTTP fixture: ba route, bảng, hai kích thước 1440 × 900 và 1024 × 700, theme sáng/tối, query filter, bốn mutation IPC/CSRF, đầu vào sai và phản hồi 403. Electron phải chạy ngoài sandbox công cụ vì ACL AppContainer trên thư mục Electron; không thay đổi ACL. Chưa kiểm mutation với Spring Boot/PostgreSQL thử nghiệm hoặc phần cứng. Vì vậy chưa đánh dấu Day 10 hoàn tất.

## Rà soát tài liệu chiến lược 05-12-2026

Đã đối chiếu `git status --short --branch`, `git log -15 --oneline`, route Web/Desktop, danh sách controller, `apiContracts.ts`, `apiTypes.ts` và `services.ts`. Đây là kiểm tra tĩnh, không phải kết quả chạy chức năng mới. `python scripts/check_contract.py` vẫn exit 1 vì OpenAPI thiếu `POST /renewal-orders/{id}/simulate-payment`; route dev/mock có trong controller. Kết quả build/smoke Day 01–09 bên dưới là bằng chứng từ các phiên trước; chưa chạy lại Maven, Playwright, Electron UI, installer hoặc phần cứng trong phiên tài liệu này.

| Phạm vi | Lệnh hoặc quy trình | Ca chính |
| --- | --- | --- |
| API contract (offline, gốc repo) | `python scripts/check_contract.py` | Đối chiếu route controller, schema refs, migration |
| Backend (trong backend, Java 21) | `mvnw.cmd test` trên Windows hoặc `./mvnw test` trên hệ tương thích | IntegrationTest dùng PostgreSQL nhúng, auth, phân quyền, thiết bị, phiên, thanh toán. Có PaymentModeTest và PayosSignatureTest |
| Web (trong frontend) | `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run test:e2e` | Playwright cần stack local có cấu hình dev/mock và dữ liệu kiểm thử cô lập. Xem playwright.config.ts và parking.spec.ts |
| Desktop (trong desktop) | `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run dev` | TypeScript, build 3 process, quan sát cửa sổ Windows và kiểm thử IPC khi thay đổi. Dùng `npm.cmd run build:win` cho kiểm tra installer |
| ESP32 | Chạy host C++ cho hai file `firmware/test/*_test.cpp`; Verify/Upload bằng cấu hình Arduino trong README | Parse giao thức, trạng thái access controller, sau đó thử USB, Wi-Fi, RFID IN/OUT, cảm biến, mất mạng và servo trên mô hình |

## Bằng chứng

- **Day 09 (04-12-2026).** `npm.cmd run build` qua typecheck và bundle, `npm.cmd run test:api` đạt 9/9. Các ca dùng chung kiểm tra mã trùng, số đếm mâu thuẫn, enum ngoài hợp đồng, dữ liệu cảm biến thiếu và chuyển snapshot quá hạn sang UNKNOWN.
- Smoke Electron Windows với fixture kiểm tra chặn route trước khi đăng nhập, cache chung với Dashboard, chọn bằng bàn phím, chuyển sơ đồ/danh sách, lọc và tìm mã, số vị trí thay đổi, bãi rỗng, 403, payload lỗi, timeout và giữ báo cáo cuối khi mất kết nối. Kiểm tra giao diện ở 1440 × 900 và 1024 × 700. Lint có 0 lỗi và 688 cảnh báo định dạng CRLF có sẵn trên checkout Windows.
- Smoke Electron Windows với Spring Boot và PostgreSQL cô lập trả 200 cho occupancy và hiển thị vị trí trên sơ đồ trong phiên ADMIN. Chưa kiểm tra cảm biến ESP32 trên mô hình vật lý hoặc chạy luồng đăng nhập trên exe đóng gói Day 09.

- **Day 08 (04-12-2026).** `npm.cmd run build` qua typecheck và bundle. `npm.cmd run lint` có 0 lỗi và 49 cảnh báo CRLF có sẵn. `npm.cmd run test:api` đạt 9/9, gồm UNKNOWN, stale, tổng 0 và số đếm sai. Smoke Electron Windows với fixture USER kiểm tra thẻ ACTIVE bằng 0, trạng thái phiên trống, làm mới, lỗi thiết bị riêng, logout và bố cục sáng/tối ở 1440 × 900 và 1024 × 700.
- Smoke Windows với Spring Boot và PostgreSQL thử nghiệm cô lập đã qua với ADMIN. Backend trả 200 cho occupancy, thẻ ACTIVE, trạng thái thiết bị và nhật ký quét, rồi trả 204 khi logout. Chưa xác minh heartbeat từ ESP32 vật lý.
- Electron Builder tạo `desktop/dist/day08-verified/win-unpacked/MainSmartParking.exe` với `app.asar` khoảng 44 MB sau khi loại `dist/` khỏi gói. Mở exe với `ELECTRON_RUN_AS_NODE` đã bỏ trong phiên terminal. Windows xác nhận cửa sổ `MAIN Smart Parking` thuộc đúng tiến trình từ thư mục đóng gói. Smoke Dashboard ở trên chạy từ bundle nguồn, chưa chạy luồng đăng nhập trên exe đóng gói.
- Kiểm tra lại theo checklist Day 08. Smoke fixture Windows qua đăng nhập, làm mới liên tiếp chỉ tạo một request occupancy, chú giải donut với slot UNKNOWN, lỗi riêng của thiết bị, mất kết nối và phục hồi các API Dashboard, route Xe vào/ra, quyền USER, logout và hai kích thước cửa sổ. Bộ test API xác nhận 1/3 vị trí đã đỗ cho 33,3%. TC08-02 chưa so sánh hai giao diện Web và Desktop cùng thời điểm. TC08-07/08 mô phỏng mất kết nối bằng fixture, chưa dừng rồi khởi động lại Spring Boot thật.
- Bản có donut đóng gói thành công vào `desktop/dist/day08-checklist/win-unpacked`. Lần chạy exe thoát mã 1 trước khi hiện cửa sổ, kể cả khi dùng profile thử nghiệm riêng. Stderr không có thông tin chẩn đoán. Kết quả mở cửa sổ ở trên áp dụng cho bản Day 08 trước phần bổ sung donut.

- **Day 07 (04-12-2026)** `npm.cmd run build` qua typecheck Node/Renderer và bundle; `npm.cmd run lint` 0 lỗi, 49 cảnh báo CRLF ở file có sẵn. Sau khi bổ sung ca 401/403, `npm.cmd run test:api` đạt 8/8. `electron scripts/login-smoke.mjs` chạy trên Windows với HTTP fixture khi bỏ `ELECTRON_RUN_AS_NODE` và dùng môi trường ngoài hạn chế ACL của sandbox. Qua đăng nhập, `/me`, reload khôi phục phiên, USER bị chuyển khỏi `/users`, Sidebar ẩn mục quản trị, 403 giữ phiên, 401 khóa phiên và báo hết hạn, đăng nhập lại, logout gửi CSRF và logout cục bộ khi request server mất mạng.
- Day 07 chạy tiếp với Spring Boot và PostgreSQL thử nghiệm. Kiểm tra đăng nhập, reload khôi phục phiên và logout thành công. Bản Windows unpacked mở dashboard với ADMIN và chuyển về Login sau khi logout.

- **Day 06 (04-12-2026)** `npm.cmd run build` qua typecheck Node/Renderer và build. `npm.cmd run lint` có 0 lỗi và 49 cảnh báo CRLF hiện có. `npm.cmd run test:api` qua 6/6. Backend `mvnw.cmd -q -Dtest=AuthLoggingTest test` kiểm che dữ liệu và giữ JSON CSRF.
- Windows chạy [login-smoke](../desktop/scripts/login-smoke.mjs) với fixture HTTP. Qua form rỗng, focus lỗi, hiện/ẩn mật khẩu, Enter, submit trùng, đổi hash khi đang gửi, sai thông tin, tài khoản bị vô hiệu hóa, 401/403/429/500, mất mạng, timeout, JSON sai và phản hồi 200 thiếu phiên hợp lệ. Đã xem giao diện Sáng tại 1440 × 900 và Tối tại 1024 × 700. Smoke bảo mật, layout, API và Showcase dev cũng qua khi dùng guard Day 06.
- Spring Boot thật chạy trên PostgreSQL 18 tạm. Đăng nhập bằng tài khoản kiểm thử, xác minh `/me` và đọc occupancy, sau đó reload để kiểm guard. Lặp lại trên `MainSmartParking.exe` và renderer `app.asar`. Build unpacked dùng `npm.cmd exec -- electron-builder --win --dir --publish never '-c.win.signExecutable=false'`.
- Lần thử đầu phát hiện Spring DEBUG ghi DTO chứa password và token thử. Sau khi redaction và chạy lại với DEBUG bật, log có các DTO đã che dữ liệu và không chứa mật khẩu thử, cookie header hoặc token CSRF thô. Dịch vụ kiểm thử đã dừng. Không thử tài khoản sản xuất, restore/logout hay bộ cài Windows.

- **Day 05 (04-12-2026)** dùng `npm.cmd run test:api` với HTTP fixture trên loopback, typecheck qua `npm.cmd run build` và `npm.cmd run lint`. Unit/integration fixture kiểm URL, 204, 400, 401, 403, 404, 409, 429, 500, 503, JSON không hợp lệ, redirect, timeout, hủy và cache/retry. Review độc lập phát hiện và sửa một trạng thái UI khi Renderer offline và nullability của biên nhận.
- `electron scripts/api-smoke.mjs` kiểm Settings, Header/StatusBar, cookie, phục hồi từ lỗi và allowlist qua IPC với fixture Windows. Đặt `PARKING_REAL_API_URL` trỏ tới Spring Boot để kiểm đường thật, sau đó chạy lại lệnh. Đã chạy với JAR từ `backend/mvnw.cmd -q -DskipTests package` và PostgreSQL 18 tạm, xác nhận Actuator HTTP 200, CSRF probe HTTP 200 và `/me` HTTP 401. Kiểm thử thật tập trung vào kết nối và phiên chưa xác thực. Typecheck/build qua, lint 0 lỗi với 49 cảnh báo CRLF hiện có và bộ test API qua 5/5.
- Đóng gói Windows bằng `npm.cmd exec -- electron-builder --win --dir --publish never '-c.win.signExecutable=false'`. Chạy `MainSmartParking.exe` với profile tạm, xác minh renderer `app.asar`, Settings, probe 200 và `/me` 401 từ Spring Boot thật. Cờ `signExecutable=false` giữ bước chỉnh sửa executable. Lần thử `signAndEditExecutable=false` thoát khi khởi động.
- Chạy lại Day 02 `scripts/smoke.mjs`, Day 03 `npm.cmd run dev -- --rendererOnly --entry scripts/showcase-smoke.mjs` và Day 04 `scripts/layout-smoke.mjs` trên Windows. `python scripts/check_contract.py` vẫn báo thiếu route mock chủ đơn trong OpenAPI. Tài liệu Day 05 đối chiếu controller và schema thực tế.

- **Day 04 (04-12-2026)** chạy `npm.cmd run build` gồm TypeScript, và lint với 0 lỗi, 49 cảnh báo CRLF hiện có. Smoke `electron scripts/layout-smoke.mjs` qua trên bản `file:` và `npm.cmd run dev -- --rendererOnly --entry scripts/layout-smoke.mjs` qua trên dev server. Đã kiểm redirect, toàn bộ menu, route trực tiếp có mã hóa, active state, breadcrumb, back/forward, reload, theme và sidebar lưu cục bộ, 403/404, AuthLayout và Showcase dev. Đã xem ảnh Windows tại 1440 × 900 và 1024 × 700.
- Chạy lại `electron scripts/smoke.mjs` cho ranh giới Day 02 và `npm.cmd run dev -- --rendererOnly --entry scripts/showcase-smoke.mjs` cho Day 03. Cả hai qua. Bundle mặc định loại chunk Showcase.
- Tạo bản Windows unpacked với `npm.cmd exec -- electron-builder --win --dir --publish never '-c.win.signAndEditExecutable=false'`. Kiểm qua DevTools trên loopback của tiến trình thử tại `file:/.../app.asar/out/renderer/index.html`: phiên bản IPC 1.0.0, redirect, chuyển trang, reload và loại route dev. Chưa tạo bộ cài hoặc kiểm ký mã. npm audit báo 6 mục moderate và 1 high thuộc cây dependency đóng gói Electron Builder.

- Day 03 (04-12-2026) chạy `npm.cmd run lint` với 0 lỗi và 49 cảnh báo CRLF từ các file sẵn có. `npm.cmd run build` qua TypeScript và bundle ở cấu hình mặc định và cấu hình thử Showcase.
- [Smoke Showcase](../desktop/scripts/showcase-smoke.mjs) đạt trên Electron Windows với bản thử local và qua `npm.cmd run dev -- --rendererOnly --entry scripts/showcase-smoke.mjs`. Đã kiểm tra theme Sáng/Tối/Hệ thống, khôi phục lựa chọn sau reload, lỗi trường nhập, nút disabled/loading, Escape và trả focus, trạng thái bảng và retry, tìm kiếm/phân trang, toast và tooltip.
- Đã xem ảnh chụp Windows ở kích thước cửa sổ 1440 × 900 và 1024 × 700, kiểm tra cuộn ngang khi zoom 125% tại cửa sổ nhỏ, và kiểm tỷ lệ chữ/nền tối thiểu 4.5:1 cho nhóm nút chính, nút nguy hiểm và badge trong mẫu. Bản build mặc định không có bundle Showcase và vượt smoke bảo mật Day 02. Chưa kiểm thử trình đọc màn hình toàn diện.

- Day 02 (04-12-2026) chạy `npm.cmd run build` thành công. `npm.cmd run lint` thoát 0, có cảnh báo định dạng CRLF trong các file sẵn có.
- Smoke test Electron Windows với bundle local qua `electron scripts/smoke.mjs` thành công. Đã xác minh cửa sổ hiển thị và tải HTML local, tên ứng dụng, kích thước tối thiểu, các thiết lập bảo mật, IPC trả phiên bản, chặn popup và điều hướng ngoài.

- Phiên tài liệu: Desktop build exit 0. Typecheck node/web và build main/preload/renderer hoàn tất. npm cảnh báo cấu hình mirror cũ.
- Phiên tài liệu: check_contract exit 1 vì thiếu POST /renewal-orders/{id}/simulate-payment trong OpenAPI. Tài liệu API đã kê route từ controller. Generator và OpenAPI hiện là việc theo dõi riêng.
- Day 01 (03-12-2026): Docker Compose khởi động bốn service, DB healthy, Web 200, đăng nhập admin và 9 nhóm API smoke trả 200. Kiểm tra HTTP thành công chỉ xác nhận các request đã chạy.
- Sau khi đổi khóa local, backend được tạo lại và CSRF endpoint trả 200. Kết quả này chưa xác minh ESP32.

## Chưa kiểm thử trong phiên tài liệu

Chưa chạy Maven suite, Playwright, installer Windows, payOS live, host C++ hoặc build/upload ESP32. Chưa kiểm tra trực quan đầy đủ Web, xác nhận Wi-Fi mới hoặc nạp OTA mới trên mô hình. Thông tin linh kiện và GPIO lấy từ sketch/README. Không ghi kết quả mô phỏng thành kết quả phần cứng.

## Desktop UI/UX redesign — 08-12-2026 (cập nhật bổ sung trên `feature/desktop-ui-ux-redesign-v2`)

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run build`, gồm typecheck node/web và Electron Vite | PASS |
| `npm run lint -- --quiet` | PASS, không có lỗi lint |
| `npm run test:api` | PASS, 10/10 |
| `npm run test:unit` | PASS, 4/4 file, 9/9 ca |
| `npm run test:e2e:mock` | MOCK PASS, 7/7 trong Electron (16.5s) |
| `login-smoke.mjs`, `management-smoke.mjs`, `operations-smoke.mjs` | MOCK PASS từ mốc kiểm thử Day 10–13 trước đó (không chạy lại ở lượt polish v2) |
| `npm run test:e2e:integration` | NOT TESTED ở lượt này (tự skip khi chưa đặt URL và tài khoản test backend cô lập; đã từng PASS 1/1 ở lượt test tích hợp trước) |
| Installer Windows và ESP32 thật | NOT TESTED |

Ma trận Playwright kiểm 1920 × 1080, 1600 × 900, 1440 × 900, 1366 × 768, 1280 × 800 và 1024 × 700 với Dashboard/Parking Monitor ở cả hai theme. Các phép kiểm bao gồm tràn ngang của document, header, vùng nội dung, thao tác tab Settings bằng phím và lỗi renderer chưa xử lý. Legacy smoke dùng kích thước cửa sổ Electron 1440 × 900 và 1024 × 700. Ma trận chưa bao phủ mọi trạng thái của mọi màn hình.

## Day 27–35

[Thử MQTT, WSS, khôi phục PostgreSQL, host firmware và giao diện](day-35/operations.md).

## Plate preview
Backend Maven package chạy 43 ca đạt, bỏ qua fullPlateFlow theo điều kiện môi trường. Chạy riêng IntegrationTest#fullPlateFlow với PARKING_PLATE_ENABLED=true, PARKING_PLATE_TOKEN trùng PLATE_TOKEN của ai-service/test_images.py, cùng PLATE_TEST_CONTROL đường dẫn tuyệt đối tệp điều khiển tạm. Test này dùng PostgreSQL nhúng, đi qua nhận diện ảnh, từ chối, replay, booking và xác nhận passage. Không chạy đồng thời với demo. Desktop build, 43 unit, 12 API và Playwright plate-gates.spec.ts đạt trên dữ liệu quét Wokwi. Playwright cần PLATE_E2E=1 và PARKING_TEST_ADMIN_USER, PARKING_TEST_ADMIN_PASS của preview. Tắt trace khi chạy với tài khoản cục bộ. Ba chương trình host firmware và build ESP32 đạt. Wokwi lint có ba thông báo informational.
