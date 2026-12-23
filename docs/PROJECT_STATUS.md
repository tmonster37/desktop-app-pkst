# Tiến độ và bàn giao

## Cập nhật đăng ký SĐT bắt buộc, đa biển số xe & luồng Yêu cầu cấp thẻ RFID (23-12-2026)

- **Backend & Schema ([V6__user_license_plates_and_card_requests.sql](../backend/src/main/resources/db/migration/V6__user_license_plates_and_card_requests.sql)):**
  - Bắt buộc nhập số điện thoại hợp lệ khi tự đăng ký tài khoản (`POST /api/v1/auth/register`).
  - Thêm entity [UserLicensePlate](../backend/src/main/java/vn/parking/model/UserLicensePlate.java) liên kết 1–nhiều với [User](../backend/src/main/java/vn/parking/model/User.java) (`licensePlates`).
  - Hỗ trợ Admin tìm kiếm người dùng theo biển số xe (`GET /api/v1/admin/users?licensePlate=...` và trong `search`), đồng thời cho phép User tìm kiếm và quản lý biển số xe của chính mình (`GET/POST /api/v1/me/license-plates`, `DELETE /api/v1/me/license-plates/{id}`).
  - Thêm [CardRequest](../backend/src/main/java/vn/parking/model/CardRequest.java), [CardRequestService](../backend/src/main/java/vn/parking/cards/CardRequestService.java) và [CardRequestController](../backend/src/main/java/vn/parking/cards/CardRequestController.java) (`GET/POST /api/v1/card-requests`, `POST /api/v1/card-requests/{id}/pay`) yêu cầu tối thiểu 1 biển số xe, tạo đơn `PENDING` (chưa coi là đã thanh toán), chỉ lưu biển số và trả lời nhắn `"Yêu cầu cấp thẻ thành công. Cảm ơn quý khách!"` sau khi thanh toán thành công (`PAID`).
- **Web (`frontend/`) & Desktop (`desktop/`):**
  - Cập nhật form đăng ký yêu cầu bắt buộc số điện thoại.
  - Màn hình Người dùng của Admin thêm ô **Tìm theo biển số xe**, cột **Biển số xe** và chỉnh sửa nhiều biển số xe.
  - Màn hình Thẻ RFID (và Hồ sơ/Tài khoản) của User bổ sung mục **Tìm kiếm biển số xe** và luồng 3 bước **Yêu cầu cấp thẻ** → popup nhập tối thiểu 1 biển số xe + thanh toán → thông báo **Yêu cầu cấp thẻ thành công!** kèm **Cảm ơn quý khách!**.
- **Kiểm chứng:** Backend Maven **45/45 PASS** trên Embedded PostgreSQL; Web `typecheck` + `next build` **PASS**; Desktop `typecheck` + `lint -- --quiet` (`0` lỗi) + `test:unit` **45/45 PASS (11 file)** + `test:api` **12/12 PASS** + `electron-vite build` **PASS**. Chưa chạy Playwright E2E toàn hệ thống trên server local đang mở (cần khởi động lại backend/web để áp dụng Flyway `V6` và code mới).

## Demo trên Render và Neon

- Ngày 22-12-2026, fast-forward nhánh `deploy/render-neon` từ `83745d7` lên `6d7bf90` đã có trên `main`. Render báo triển khai thành công cho [Web](https://dashboard.render.com/web/srv-dcjva8mq1p3s738gub7g/deploys/dep-dcla2kjbc2fs73b44kdg) và [API](https://dashboard.render.com/web/srv-dcjva8mq1p3s738gub80/deploys/dep-dcla2ojncjis73fbpms0) ở đúng commit. Kiểm tra HTTPS sau khi hai dịch vụ lên live trả HTTP 200 cho trang chủ, CSRF qua Web và CSRF trực tiếp trên API. Khoảng thay đổi chỉ gồm Desktop và tài liệu. Đợt deploy này chưa chạy lại giao dịch thanh toán hoặc kiểm tra trên ESP32. Bước xác minh tiếp theo cho demo là thử luồng gia hạn mô phỏng trên Render với thẻ thử nghiệm.
- Đã triển khai commit `d17cdc7` từ nhánh `deploy/render-neon` qua [Blueprint main-smart-parking](https://dashboard.render.com/blueprint/exs-dcjv89ks728c739ncdm0). Cả hai dịch vụ Docker Free phản hồi HTTPS. [Web](https://main-parking-web.onrender.com) trả trang chủ HTTP 200, chuyển tiếp CSRF đến [API](https://main-parking-api.onrender.com), đăng nhập quản trị thành công và trả `ADMIN` từ `/api/v1/me`. WebSocket `/api/v1/realtime/operations` nhận heartbeat qua phiên đăng nhập, sau đó phiên kiểm tra đăng xuất với HTTP 204. Mật khẩu quản trị demo nằm trong `.runtime/render-admin.env`, được Git bỏ qua.
- Dùng cấu hình cục bộ `.runtime/neon-render.env` để kết nối trực tiếp tới database `neondb` trên nhánh mặc định `production` của dự án Neon demo. `psql` xác nhận TLS 1.3. Sau khi 43 kiểm thử Maven đạt trên PostgreSQL cục bộ, Spring Boot áp dụng [Flyway V1–V5](../backend/src/main/resources/db/migration) lên schema `public` trống trên Neon. Lịch sử Flyway có đủ 5 phiên bản thành công và `public` có 18 bảng ứng dụng cùng bảng lịch sử Flyway. Backend chạy kiểm tra cục bộ với Neon trả `/actuator/health` với trạng thái `UP` và `/api/v1/auth/csrf` với HTTP 200.
- Thiết lập Neon cho Codex cấp người dùng theo [hướng dẫn Neon](https://neon.com/prompts/agent-setup.md). Đã xác minh phiên đăng nhập bằng Neon CLI 9.22.2, plugin 3.1.5 được bật trong hồ sơ Codex đang dùng, có đủ 7 skill và trỏ tới MCP chính thức. Tiếp theo, mở phiên Codex mới để nạp plugin và xác thực MCP qua OAuth nếu được yêu cầu.
- Đã liên kết Neon CLI với project `raspy-pine-74742409` và nhánh Neon mặc định. CLI lưu biến kết nối trong `.env`, cài skill `neon-postgres` và cấu hình MCP OAuth giới hạn theo project cho Codex. Kiểm tra JDBC kết nối trực tiếp qua TLS với `SELECT 1` đạt. Các biến JDBC dùng cho Render nằm trong `.runtime/neon-render.env`, được Git bỏ qua.
- Chuẩn bị [Render Blueprint](../render.yaml), [tham số build frontend](../frontend/Dockerfile) và [hướng dẫn triển khai](RENDER_DEPLOY.md) trên nhánh `deploy/render-neon`.
- `npm run build` đạt trên Windows với URL API giả lập. Đã kiểm tra manifest rewrite, YAML Blueprint và `docker compose config --quiet`. Next.js standalone chuyển tiếp thành công REST, cookie phiên và WebSocket đến API giả lập.
- Bản triển khai hiện dùng mock payment theo Blueprint. Kiểm thử payOS thật hoặc thiết bị trên môi trường Render là bước riêng theo [hướng dẫn triển khai](RENDER_DEPLOY.md).
- Đã thêm [chế độ ESP32 qua HTTPS](RENDER_DEPLOY.md#kết-nối-esp32-qua-https) cho URL Web Render và cấu hình `DEVICE_KEY` trên dịch vụ API. Giá trị khóa trong cấu hình local khớp cấu hình đã khởi tạo trên Neon. Kiểm tra HTTPS qua Web dùng đúng CA của firmware xác nhận yêu cầu thiếu khóa trả HTTP 401 và yêu cầu có khóa đi qua bước xác thực, sau đó trả HTTP 400 do payload kiểm tra rỗng. Ba bộ test firmware chạy trên máy và phép đối chiếu GPIO đều đạt. Build đối chiếu với core 3.3.12 và ESP32Servo 3.0.9 đạt. Đã dừng kiểm tra core 2.0.17 theo yêu cầu. Còn điền Wi-Fi, nạp board và xác minh heartbeat, RFID và cảm biến trên mô hình.

## Day 36 — Chuẩn bị APK Bubblewrap (16-12-2026)

- Thêm [script build APK](../scripts/build-android.ps1) và [quy trình Android TWA](ANDROID_TWA.md). Script kiểm tra manifest trên HTTPS, ghim Bubblewrap `1.28.1` và lưu dự án cùng APK trong `.runtime/android-twa/`.
- Đã kiểm tra từ chối URL sai và chạy fixture PowerShell cho khởi tạo, build, tái sử dụng project và từ chối đổi tên miền. CLI Bubblewrap đã tải và khởi động tới bước yêu cầu cài JDK. Fixture dùng thay thế cho HTTP và Bubblewrap, chưa tạo APK Android thực.
- Chưa có origin HTTPS triển khai MAIN Parking. Cần địa chỉ này và môi trường JDK 17/Android SDK của Bubblewrap để ký APK, phục vụ `assetlinks.json` và kiểm thử trên Android.

## Day 36 — Mobile PWA (16-12-2026)

- Nhánh `feature/day-36-mobile-pwa` bổ sung [manifest](../frontend/src/app/manifest.ts), biểu tượng cài đặt, [service worker](../frontend/public/sw.js) và [trang mất kết nối](../frontend/public/offline.html) cho Web Next.js. Dockerfile và `prepare-standalone.mjs` sao chép `public/` vào bản chạy standalone.
- `npm run build` và `npm run typecheck` đạt. Playwright Chromium trên bản standalone đạt 3/3 lượt cho [ca PWA](../frontend/tests/pwa.spec.ts), gồm manifest, kích thước biểu tượng, Cache Storage, chuyển trang lúc mất mạng, yêu cầu API và nút thử lại. Chrome trên hồ sơ trình duyệt thường trả về danh sách lỗi cài đặt rỗng.
- Bản Web Docker trên Render đã sẵn sàng để cài PWA qua [URL HTTPS](https://main-parking-web.onrender.com). Playwright Chromium mô phỏng điện thoại chạy đạt ca PWA, gồm manifest ở chế độ `standalone`, biểu tượng 192/512 px, service worker và phục hồi sau khi có mạng lại. Chrome với hồ sơ thường báo 0 lỗi cài đặt và URL trả đúng Apple touch icon 180 px. Còn nghiệm thu thao tác cài, đăng nhập và đặt chỗ trên Android và iPhone thật. Xem [hướng dẫn cài và kiểm thử](MOBILE_PWA.md).

## Day 35.2 — Final Desktop, Backend, Web & Wokwi Acceptance + Mobile Readiness (16-12-2026)

Nhánh `feature/day-35-2-final-desktop-acceptance` (từ `feature/day-27-35-iot` `38cf4a5`) hoàn tất kiểm định tổng thể Desktop, Web, Backend, PostgreSQL, MQTT và chuẩn bị sẵn sàng Day 36 Mobile:
- **Hoàn thiện tính năng & Sửa lỗi tích hợp:**
  - Bổ sung trang **Đặt chỗ đỗ xe** (`/bookings`, [BookingsPage.tsx](../desktop/src/renderer/src/pages/BookingsPage.tsx)) và IPC (`myBookings`, `bookingAvailability`, `createBooking`, `confirmBooking`, `cancelBooking`) cho cả `USER` và `ADMIN` trên Desktop App.
  - Chuẩn hóa cụm dịch vụ thống nhất `parking-ui35` (`db`, `backend:18300`, `frontend`, `proxy:18443`, `broker:18883`, `gateway`), sửa xung đột `PUBLIC_URL` trong [desktop.yaml](../infra/iot/desktop.yaml) giúp WebSocket HTTPS (`wss://localhost:18443`) và Desktop HTTP (`18300`) chạy đồng thời không bị lỗi `403`, và tham số hóa `-Project` cho [restore-test.ps1](../infra/iot/restore-test.ps1).
- **Kiểm chứng:** Backend Maven **43/43 PASS**; Firmware `wiring.mjs` + `host.ps1` **3/3 PASS** + build `parking.bin` (`896.337 B` flash, `47.132 B` RAM); IoT MQTT (`test.mjs --integration` & `e2e.mjs` WSS + `S1`) **PASS**; DB restore (`restore-test.ps1`) **PASS**; Frontend E2E (`parking.spec.ts`) **7/7 PASS**; Desktop `typecheck` + `lint -- --quiet` (`0` lỗi) + `test:api` **12/12 PASS** + `test:unit` **33/33 PASS** + `guidance.spec.ts` **PASS**; `verify_day352.mjs` (`401`/`403` RBAC, `[201, 409]` chống double booking, độ trễ API `7–126.8 ms`) **PASS**. `mock-e2e` đạt 8/9 trong lượt gộp (Test 6 đạt 1/1 ở lượt chạy riêng `15.3s`). `closeout-operator.spec.ts` thất bại do DB thử nghiệm đã có dữ liệu booking sẵn. `0` lỗi P0/P1 còn tồn tại.
- **Đóng gói & One-Click (`1.0.1-preview.35.2`):** Đóng gói đủ NSIS Installer (`128,005,545 B`), Portable (`114,761,412 B`), `win-unpacked/MainSmartParking.exe` (`247,796,224 B`) + `SHA256SUMS.txt` tại `desktop/release/day35.2/`; chạy sống bản unpacked (`PID 24312`). Bổ sung `START-DAY-35.2.cmd`, `STOP-DAY-35.2.cmd`, `CHECK-DAY-35.2.cmd`, `OPEN-WOKWI.cmd`, `BUILD-FIRMWARE.cmd`.
- **Kết luận & Bước tiếp:** **47/50 PASS** (`3` mục `BLOCKED`: Wokwi CLI headless thiếu `WOKWI_CLI_TOKEN`, Wokwi MQTT TLS mode và chạy riêng wrapper Portable/clean-VM). Desktop & Mô phỏng **READY** cho demo và **Day 36 Mobile App READY**. Xem [Acceptance Report](day-35.2/13-acceptance-report.md) và [Mobile API Contract](architecture/mobile-api-contract.md).

## Bản mô phỏng Wokwi for VS Code (11-12-2026)

- Thêm [bản mô phỏng Wokwi](../firmware/wokwi/README.md), sơ đồ, cấu hình, mã ESP32 và linh kiện IR để chạy với backend local.
- Giữ cấu hình có khóa thiết bị, thông tin OTA và firmware đã build ngoài Git. Phần mô phỏng nằm trên nhánh riêng dựa vào GitHub main.
- Build thử từ cấu hình mẫu đã tạo ELF và ảnh ESP32 hợp nhất. Sơ đồ và cấu hình khớp bản mô phỏng local. Chưa thực hiện lại lượt quét RFID từ checkout này.

## Tự làm mới phiên RFID (10-12-2026)

- Web cập nhật **Lịch sử đỗ xe** và **Nhật ký quét** mỗi 3 giây khi tab hiển thị. Desktop dùng chu kỳ hoạt động trong Cài đặt cho **Phiên gửi xe** và **Lượt quét RFID**, mặc định 10 giây.
- Đã thử trọn vòng IN → OUT bằng Blue Card trong Wokwi for VS Code và backend local. Hai barrier mở theo đúng lượt rồi tự đóng. Cùng phiên chuyển OPEN → CLOSED trên cả hai giao diện mà không tải lại.
- Kiểm thử đã qua gồm build Web và Desktop, Playwright Web cho ca đăng ký đến quét RFID, Desktop mock 7/7, unit 29/29 và API 10/10. Bản sửa từ `fix/rfid-live-refresh` đã tích hợp vào `main` local tại `3e3cc4e`. Đã quét lại IN và OUT với Web chính cổng 3000 và bản Desktop build từ `main`. Cả hai tự cập nhật cùng phiên. Desktop unit 33/33 và API 10/10 trên bản tích hợp.

## Day 16 — Full System Integration Testing (08-12-2026)

Nhánh `feature/day-16-system-integration` (tạo từ `main` `e310c7b`) hoàn tất kiểm thử tích hợp toàn hệ thống trên **Docker Compose 4 container** (`db`, `backend`, `frontend`, `proxy`):
- **Sửa lỗi tích hợp (`BUG-16-01`, P1):** Phát hiện & sửa lỗi chữ hoa/thường ổ đĩa Windows (`file:///d:/` vs `file:///D:/`) trong `assertTrustedSender` ([native/ipc.ts](../desktop/src/main/native/ipc.ts), [index.ts](../desktop/src/main/index.ts)), bổ sung unit test `normalizeRendererUrl`.
- **Kết quả tích hợp:** Host C++ `access_controller_test.cpp` **SIMULATION PASS**; Simulated ESP32 RFID (Valid/Unknown/Expired/Blocked/Full/AlreadyInside/Idempotency/Sensor `UNKNOWN`) & Concurrent ops **SIMULATION PASS**; đồng bộ 2 chiều Web↔Desktop↔DB **PASS** (`Sensor→Backend 47.13ms`, `Backend→Web 19.40ms`, `Backend→Desktop 83.13ms`); `docker compose stop/start backend` Recovery **PASS**; PostgreSQL audit `0` duplicate `OPEN` session / `0` orphan FK **PASS**; Website E2E **4/4 PASS**, Desktop Integration **1/1 PASS**, Desktop Mock **7/7 MOCK PASS**, Desktop Unit **29/29 PASS**.
- **Giới hạn & Chuyển tiếp:** Thiết bị **ESP32-01 vật lý** (`NOT TESTED`) cần chủ dự án thử trực tiếp theo [HARDWARE_TESTING](HARDWARE_TESTING.md); `docker compose up --build -d` gặp lỗi chứng chỉ TLS `auth.docker.io` trên host nên Docker chạy từ image build sẵn cục bộ. Xem [SYSTEM_INTEGRATION](SYSTEM_INTEGRATION.md), [SYSTEM_INTEGRATION_TEST_REPORT](SYSTEM_INTEGRATION_TEST_REPORT.md) và [ACCEPTANCE_REPORT](ACCEPTANCE_REPORT.md).

## Day 15 — Kiểm thử toàn diện, Security Audit & Bug Fixes (08-12-2026)

Nhánh `feature/day-15-testing-and-bug-fixes` (tạo từ `feature/desktop-day-14-native-features` `6754bb2`) hoàn tất kiểm thử liên tầng, rà soát bảo mật/hiệu năng và sửa lỗi trước khi bước sang Day 16 System Integration:
- **Sửa lỗi đã xác minh (`BUG_REPORT`):**
  - `BUG-15-01` (**P0 Security**): Nâng cấp `frontend` từ `next@16.3.8` → `next@16.5.1` (`npm audit` giảm về **0 vulnerabilities** cả prod và dev), `typecheck`, `next build` và Web E2E **4/4 PASS**.
  - `BUG-15-02` (**P2 UX/Export**): Đồng bộ `<Toast>` phản hồi kết quả `exportRowsToCsv` cho `ReportsPage`, `TransactionsPage`, `LogsPage`.
  - `BUG-15-03` (**P2 Test Hygiene**): Chuẩn hóa chữ ký mock `AuthStore`/`LayoutContext` trong `componentsAndPages.test.tsx`.
- **Mở rộng Test & CI:** Bổ sung `dashboardMetrics.test.ts` (`4` ca) và `uiComponents.test.tsx` (`5` ca), đưa Vitest lên **28/28 PASS (8 file)**; làm cứng [desktop-ci.yml](../.github/workflows/desktop-ci.yml) để xóa `ELECTRON_RUN_AS_NODE` trên Windows runner.
- **Tổng kết kiểm thử:** Backend Maven **31/31 PASS**; Frontend Web E2E **4/4 PASS**; Desktop `test:unit` **28/28 PASS**, `test:api` **10/10 MOCK PASS**, `test:e2e:mock` **7/7 MOCK PASS**, `test:e2e:integration` **1/1 PASS**; **0 lỗi P0/P1** còn tồn tại. Hardware ESP32 vật lý: **NOT TESTED** (chuyển tiếp sang Day 16). Xem [TEST_REPORT](TEST_REPORT.md), [SECURITY_AUDIT](SECURITY_AUDIT.md), [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md).

## Day 14 — Native Windows Features & Data Export (08-12-2026)

Nhánh `feature/desktop-day-14-native-features` (tạo từ `feature/desktop-day-13-live-monitoring` `54ac3f3`) bổ sung đầy đủ tính năng native Windows mà không thêm runtime dependency và vẫn giữ nguyên cấu hình bảo mật Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`):
- **Main Native Services:** `ApplicationLogger` (xoay vòng `1 MB`, redaction), `NativePreferencesService`, `validateWindowBounds` (đa màn hình + kích thước tối thiểu `1024×700`), `exportCsvWithDialog` (`dialog.showSaveDialog`, UTF-8 BOM, chống formula injection), `NotificationService` (từng nhóm + dedupe/cooldown + click mở route), `TrayService` (icon, double-click, menu theo quyền), `app.requestSingleInstanceLock()`.
- **Renderer Integration & UI:** Thêm `useNativeStore`, `useNativeFeatures` (phím tắt `Ctrl+1..5/R/F/E/,`, thông báo chuyển trạng thái Backend/ESP32/Capacity/RFID), background monitoring chậm tần suất (`>= 15s`, mặc định tắt), nút `Xuất CSV` qua Save Dialog cho 7 màn hình (`Xe vào/ra`, `Thẻ RFID`, `Người dùng`, `Thiết bị IoT`, `Báo cáo`, `Giao dịch`, `Nhật ký hệ thống`) và mở rộng Settings với tab **Thông báo**, **Desktop** và **Giới thiệu** (thông tin OS/Electron thật).
- **Excel XLSX:** **NOT STARTED** (tùy chọn bổ sung sau nếu cần; ưu tiên hoàn thành CSV với Save Dialog).
- **Kiểm chứng:** `typecheck` **PASS**, `lint -- --quiet` **PASS (0 lỗi)**, `test:api` **10/10 PASS**, `test:unit` **19/19 PASS (6 file)**, `build` **PASS**, `test:e2e:mock` **7/7 MOCK PASS (12.3s)**, `test:e2e:integration` **1/1 PASS (6.4s)** và kiểm thử native Windows (`hasSingleInstanceLock`, second-instance exit `0`, `Notification.isSupported`, `logs/app.log`, `native-preferences.json`) **PASS**. Chi tiết xem [NATIVE_FEATURES](../desktop/docs/NATIVE_FEATURES.md) và [TESTING](TESTING.md).

## Day 13 — Hoàn thiện Live Monitoring, Adaptive Polling & Connection Recovery (08-12-2026)

Nhánh `feature/desktop-day-13-live-monitoring` kế thừa đầy đủ nền mã nguồn đã nghiệm thu Day 12 (`f3006d8`, bao gồm UI/UX Redesign Web & Desktop):
- **Adaptive Polling & `Retry-After`:** Main HTTP client parse header `Retry-After` (`1.000–120.000 ms`); tầng Renderer bổ sung [pollingPolicy.ts](../desktop/src/renderer/src/api/pollingPolicy.ts) áp dụng backoff lũy thừa có trần (`30.000 ms`), dừng ngay trên `401/403`/đăng xuất/ẩn cửa sổ (`refetchIntervalInBackground: false`) và tự khôi phục chu kỳ khi Backend online trở lại.
- **Query Lifecycle & Shared Cache:** Bảo toàn shared occupancy cache (`['api', origin, 'occupancy', account]`) trên Dashboard/Parking Monitor/Reports; cô lập key thiết bị theo `user?.id` (`['api', origin, 'devices', user?.id]`); `DashboardPage` và `ParkingPage` giữ snapshot cuối đánh dấu stale khi lỗi tạm thời; `AuthProvider` gọi `resetSessionState()` khi đăng xuất/hết phiên.
- **Monitoring UI & Settings:** Thêm [MonitoringStatus.tsx](../desktop/src/renderer/src/components/MonitoringStatus.tsx) với 8 trạng thái (`live`, `refreshing`, `waiting`, `paused`, `stale`, `failed`, `denied`, `restored`) và phân biệt thời điểm lấy API Desktop với `updatedAt` cảm biến; mở rộng Settings (`2s/3s/5s/10s/30s/60s` cho bãi đỗ, `10s/15s/30s/60s` cho thiết bị/hoạt động) cùng `parseMonitoringPreferences` validate dữ liệu lưu.
- **Kiểm chứng:** `typecheck` **PASS**, `lint -- --quiet` **PASS (0 lỗi)**, `test:api` **10/10 PASS**, `test:unit` **14/14 PASS (5 file)**, `build` **PASS**, `test:e2e:mock` **7/7 PASS (11.6s)**, `test:e2e:integration` (Spring Boot + PostgreSQL thật `http://localhost:3000`) **1/1 PASS (7.2s)**, đối chiếu Web–Desktop cùng DB **PASS**. Hardware ESP32 vật lý: **NOT TESTED**. Chi tiết xem [LIVE_MONITORING](../desktop/docs/LIVE_MONITORING.md) và [TESTING](TESTING.md).

## Day 12 — Hoàn tất nghiệm thu tích hợp Backend & CRUD (08-12-2026)

Nhánh `feature/desktop-day-12-acceptance` (khởi tạo từ `feature/desktop-ui-ux-redesign-v2`, đã bao gồm cả Desktop UI/UX Redesign và Website UI/UX Redesign) đã hoàn thành kiểm thử nghiệm thu Backend thật và kiểm định toàn hệ thống:
- **Môi trường & Cấu hình Gateway:** Xác minh `compose.yaml` + `infra/nginx.conf` chỉ expose `/api/` và `/` qua cổng `3000` (`http://localhost:3000` / `http://127.0.0.1:3000`); Backend `8080` chỉ chạy nội bộ mạng dịch vụ và `8088` chỉ phục vụ payOS webhook.
- **Kiểm thử tĩnh, Unit & API:** `npm run typecheck` **PASS**, `npm run lint -- --quiet` **PASS (0 lỗi)** (`npm run lint` còn 49 cảnh báo `prettier/prettier` CRLF), `npm run build` **PASS**, `npm run test:api` **10/10 PASS**, `npm run test:unit` **9/9 PASS (4 file)**.
- **Electron E2E Mock & UI Regression:** `npm run test:e2e:mock` **7/7 PASS (11.6s)** — bao phủ Auth/RBAC, shared occupancy cache (`≤ 1` GET giữa Dashboard/Parking/Reports), Live Monitoring 3s, mất kết nối & phục hồi snapshot, và responsive 6 kích thước (`1920×1080` → `1024×700`) ở cả Light/Dark theme.
- **Electron E2E Nghiệm thu Backend thật (`npm run test:e2e:integration`):** **1/1 PASS (6.6s)** trên Spring Boot + PostgreSQL cô lập (`http://localhost:3000`) — xác minh `ADMIN` login, Dashboard, Parking Monitor, Reports, Users CRUD (`d12u_1796742262512` → `Day12 Edited 2512`), RFID CRUD (`D12F2EF0` khóa `BLOCKED` → mở khóa `NOT_ACTIVATED`), Entry/Exit, IoT Devices (Grid/Table), Transactions, System Logs (`CARD_STATUS_CHANGED`), Settings (`Đã kết nối`), đăng xuất → đăng nhập `USER` → kiểm tra RBAC/cache isolation.
- **Đồng bộ Web–Desktop & Bảo mật:** Xác minh API + Website (`/admin/users`, `/admin/cards`, `HTTP 200`) thấy ngay user/thẻ vừa tạo từ Desktop; truy cập chưa xác thực bị chặn `401`. Electron Main giữ nguyên `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. `npm audit --omit=dev` báo **0 lỗ hổng runtime** (12 cảnh báo dev dependency thuộc `electron-builder`).
- **Tài liệu cập nhật:** [INTEGRATION_AUDIT](../desktop/docs/INTEGRATION_AUDIT.md), [API_INTEGRATION](../desktop/docs/API_INTEGRATION.md), [TESTING](TESTING.md).

## Desktop UI/UX redesign — 08-12-2026

Redesign renderer trên nhánh `feature/desktop-ui-ux-redesign`, dựa trên Day 13 ở máy. Đã cập nhật theme, sidebar, header, Login, Dashboard, Parking Monitor, bảng và toolbar nghiệp vụ, cùng keyboard navigation trong Settings. Desktop tiếp tục dùng contract, auth, bộ nhớ đệm occupancy và polling Day 13.

Bản build, lint, unit/API và Playwright fixture đã chạy. [Kiểm toán](../desktop/docs/UI_UX_AUDIT.md) · [Thiết kế](../desktop/docs/UI_REDESIGN.md) · [Kết quả kiểm thử](TESTING.md).

## Website UI/UX Redesign (08-12-2026)

Nhánh `feature/web-ui-ux-redesign` nâng cấp toàn diện giao diện Website trong `frontend/` mà không thay đổi API, DTO, bảo mật Backend hoặc Firmware:
- **Design System & Theme:** chuẩn hóa token Light/Dark/System trong [globals.css](../frontend/src/app/globals.css), chống FOUC trong [layout.tsx](../frontend/src/app/layout.tsx) và [theme.ts](../frontend/src/lib/theme.ts).
- **Shared UI & Visualization:** tạo [Primitives.tsx](../frontend/src/components/ui/Primitives.tsx) với `lucide-react`, biểu đồ `recharts` (`OccupancyDonut`, `ActivityBarChart`), `SkeletonRows`, `Field` có ẩn/hiện mật khẩu, `DataTable` có xuất CSV ([exportCsv.ts](../frontend/src/lib/exportCsv.ts)).
- **Layout & Screens:** tái thiết kế [ParkingApp.tsx](../frontend/src/components/ParkingApp.tsx), [OperationsScreens.tsx](../frontend/src/components/screens/OperationsScreens.tsx) và [ManagementScreens.tsx](../frontend/src/components/screens/ManagementScreens.tsx) — bổ sung Mobile Drawer, Desktop Sidebar collapse, `/parking` Parking Monitor, `/reports` Reports & Analytics, sửa lỗi crash `JSON.parse(null)` trên Audit log và sửa hardcode `/ 3` trên Dashboard.
- **Kiểm chứng:** `typecheck` **PASS**, `next build` **PASS**, bộ Playwright E2E chính thức `frontend/tests/parking.spec.ts` **4/4 PASS** trên Spring Boot + PostgreSQL thật, kiểm tra Responsive 7 viewport (`1920×1080` → `320×568`) + Dark Mode + Drawer + Accessibility **PASS**. Xem [UI_UX_AUDIT](../frontend/docs/UI_UX_AUDIT.md), [DESIGN_SYSTEM](../frontend/docs/DESIGN_SYSTEM.md) và [UI_REDESIGN](../frontend/docs/UI_REDESIGN.md).

## Day 13 — Live Monitoring, nâng cấp Layout/Settings, Recharts & CSV Export

Nhánh `feature/desktop-day-13-live-monitoring` tiếp tục từ Day 12 (`24b71c7`). Đã triển khai:
- **Live Monitoring (Day 13):** thêm `zustand` store ([monitoringStore.ts](../desktop/src/renderer/src/stores/monitoringStore.ts)) lưu tùy chọn `autoRefresh` và chu kỳ polling (`3s` occupancy, `10s` thiết bị và hoạt động gần đây), tích hợp vào `useParkingOccupancy`, `DashboardPage` và `DevicesPage` với `refetchIntervalInBackground: false`, tự dừng khi đăng xuất/hết phiên và hiển thị trạng thái trên `Header` (`Live · 3s` / `Tạm dừng`), `StatusBar` và `ParkingPage`. Xem [LIVE_MONITORING](../desktop/docs/LIVE_MONITORING.md).
- **Design System, Layout & Business Screens:** nâng cấp `SettingsPage` sang bố cục tab (`Giao diện`, `Giám sát trực tiếp`, `Kết nối backend`, `Tài khoản & Phiên`, `Giới thiệu`); tích hợp `recharts` cho biểu đồ Donut occupancy (`OccupancyChart`) và biểu đồ cột hoạt động theo kỳ (`ReportsPage`); bổ sung **Thao tác nhanh** trên `DashboardPage` và **Xuất CSV** (UTF-8 BOM, chống formula injection) trên `Entry/Exit`, `Reports`, `Transactions` và `System Logs`.

**Bằng chứng kiểm thử (06-12-2026):**
- `npm run build` (`typecheck:node` + `typecheck:web` + `electron-vite build`): **PASS**.
- `npm run test:api`: **10/10 PASS**.
- `npm run lint -- --quiet`: **0 lỗi** (còn 358 cảnh báo CRLF `prettier/prettier` từ cấu hình xuống dòng Windows).
- Electron Windows Smoke (fixture): `login-smoke.mjs` **PASS**, `management-smoke.mjs` **PASS**, `operations-smoke.mjs` **PASS** (bao gồm `1440×900`, `1024×700`, cache occupancy dùng chung và IPC redaction).
- Kiểm thử tích hợp với Spring Boot + PostgreSQL thật cho Day 10–13: **NOT TESTED** trong phiên này (chưa có dịch vụ Backend chạy trên cổng 3000/8080).

## Day 12 — kiểm toán và sửa cache occupancy, chưa nghiệm thu tích hợp thật

Nhánh `feature/desktop-day-12-api-integration` tiếp tục từ Day 11. Đã rà 11 màn hình, controller/DTO/query Backend và Web client; xem [kiểm toán tích hợp](../desktop/docs/INTEGRATION_AUDIT.md). Sửa Reports dùng chung query occupancy với Dashboard/Parking Monitor: smoke Electron tái hiện 2 request trước sửa và 1 request sau sửa khi dữ liệu còn mới. Không có endpoint/DTO mới, không sửa Web/Backend/Firmware.

Trạng thái **Partially Completed**. Tại phiên này không có Backend chạy ở 3000/8080, Docker CLI hoặc PostgreSQL CLI; mutation Day 10, tài khoản USER/ADMIN, đối chiếu cùng DB giữa Web–Desktop và bản đóng gói mới chưa được nghiệm thu. Không tính smoke fixture là kiểm thử Backend thật. Bằng chứng lệnh mới xem [TESTING](TESTING.md). Bước tiếp: chạy môi trường thử nghiệm và TC12-01–12, sửa sai khác thực tế trước Day 13.

## Day 11 — triển khai giao diện, chưa nghiệm thu Backend thật

Nhánh `feature/desktop-day-11-management-modules` tiếp tục từ worktree Day 10 chưa commit, không ghi đè các thay đổi đó. Đã thay placeholder của IoT Devices, Reports, Transactions và System Logs bằng màn React riêng; Settings bổ sung trạng thái tính năng chưa bật và thông tin app. Bridge đọc thêm orders, receipts, audit với allowlist filter/paging; audit JSON trước/sau được xóa ở schema trước khi đến Renderer. Reports dùng `totalElements` theo kỳ và snapshot occupancy hiện tại, không bịa doanh thu hoặc xe ra vật lý. Không thêm dependency, không sửa Web/Backend/Firmware.

**Bằng chứng:** build/typecheck qua, API test 10/10, lint 0 lỗi (358 cảnh báo định dạng), smoke Electron Windows với fixture qua cho route Day 11, hai kích thước cửa sổ, nguồn báo cáo, giao dịch, logs và redaction. Day 10 chỉ có fixture, mutation Backend thật vẫn chưa kiểm. Day 11 cũng chưa chạy Spring Boot/PostgreSQL thử nghiệm, nên trạng thái **Partially Completed**. Commit `08eb1c0` gom mã và tài liệu Day 10–11 chưa nghiệm thu; PR chưa tạo. Bước Day 12: kiểm tất cả nút/API trên Backend thử nghiệm, đặc biệt mutation Day 10, owner/ADMIN, trạng thái đơn/biên nhận và báo cáo theo kỳ; sửa lỗi tìm được trước khi chốt.

## Cập nhật chiến lược 05-12-2026

## Day 10 — đang triển khai

Nhánh `feature/desktop-day-10-management-ui` kế thừa Day 09 và giữ các thay đổi tài liệu chưa commit của phiên chiến lược. Đã tạo ba màn Xe vào/ra, RFID, Người dùng, nối query động qua Main IPC allowlist và nối create/status card, create/update USER bằng session/CSRF. Có form, bảng, lọc, phân trang, modal, lỗi và làm mới. Đã sửa xóa cache quản lý khi hết phiên/đăng xuất. Tại mốc Day 10, build/typecheck, lint và 9/9 test API đã qua; smoke Windows ba màn với fixture đã qua, gồm IPC ghi và CSRF (xem TESTING). Chưa kiểm mutation với Backend thử nghiệm, nên **Day 10 chưa nghiệm thu**. Card renewal, correction phiên và role management không thuộc phần đã nối; xem tài liệu ba màn. Mã Day 10 được đưa vào commit chung Day 10–11 ở đầu trang.

Checkout `8f1e4fb`, nhánh `feature/desktop-day-09-parking-visualization`, worktree sạch trước phiên tài liệu. Đã rà AGENTS, kiến trúc, status, roadmap, Web components/API/query, Desktop routes/bridge và Backend controllers. Không sửa Web, backend, firmware hoặc mã Desktop trong phiên này. [Roadmap UI first](DEVELOPMENT_PLAN.md), [feature mapping](FEATURE_MAPPING.md), API reference, kiến trúc, ADR và testing đã được cập nhật.

**Thực tế tại cuối Day 09:** Parking Monitor đã có sơ đồ/danh sách, tìm/lọc, chọn slot và chi tiết, dùng occupancy API chung với Dashboard. Khi đó Entry/Exit, RFID, Users, IoT, Transactions, Reports và Logs vẫn là placeholder; Day 10 đã thay ba màn đầu như mục trên. Settings chỉ có theme/sidebar, thông tin phiên bản và kiểm tra kết nối. Báo cáo tổng hợp toàn dữ liệu cần API mới hoặc giới hạn phạm vi rõ; chưa có đề xuất backend nào được thực hiện.

**Bước kế tiếp:** Kiểm các mutation Day 10 trên Spring Boot/PostgreSQL cô lập và sửa lỗi tìm được; sau nghiệm thu mới chuyển Day 11. Không dùng dữ liệu giả trong bản production.

## Current Phase / Current Task

**Day 11 — Management Modules.** Day 09 đã có Parking Monitor; Day 10 và Day 11 có UI và smoke fixture nhưng còn cần nghiệm thu trên Backend thử nghiệm như ghi ở đầu trang.

## Completed Tasks / Verified Results

- Day 01: repo cá nhân có main/develop/feature/desktop, origin/upstream đã được thiết lập, tài liệu khảo sát và API smoke trước đó đã có. Compose chạy Web/DB/backend/proxy và 9/9 nhóm API admin smoke trả 200 trong phiên ngày 03-12-2026.
- Day 01 còn mở: đã xóa nhánh cũ khỏi repo cá nhân, đổi device key backend và mật khẩu OTA trong cấu hình local. Chưa có bằng chứng đổi Wi-Fi router, nạp lại ESP32 hoặc kiểm tra mọi màn hình Web. Chưa xác nhận quyền phân phối upstream.
- **Day 02.1 — AI Agent Context and Architecture Verification.** Đã đối chiếu sáu AGENTS và Project Knowledge Base với Web, Backend, PostgreSQL, Firmware và Desktop. Kiểm tra liên kết nguồn, 32 thao tác controller và 13 bảng migration.
- **Day 02.2 — Electron Application Initialization.** TypeScript và build main/preload/renderer thành công. Electron Windows với bundle local xác minh cửa sổ, kích thước tối thiểu 1024 × 700, sandbox, bridge phiên bản và chặn điều hướng/popup ngoài.
- **Day 02.3 — Testing and GitHub Integration.** Ngày 04-12-2026 chạy lại build và smoke Windows thành công. Lint thoát 0, vẫn có 60 cảnh báo CRLF. Tự review diff và ranh giới BrowserWindow/preload. Roadmap đã kiểm đủ 21 ngày, 23 phần và bảy trường mỗi phần. Đã đẩy commit triển khai `85bcd5e` và mở [PR #2](https://github.com/tmonster37/desktop-app-pkst/pull/2).
- **Day 03.** Đã xác minh lại smoke Day 02 trước khi làm. Hoàn thành semantic tokens, theme Sáng/Tối/Hệ thống với lưu cục bộ, 12 component P0, 8 component P1 và Showcase dev tách khỏi bản mặc định. Build, lint và smoke Windows có bằng chứng trong [TESTING](TESTING.md). Review độc lập xác nhận ranh giới Electron và nêu hai điểm đã sửa ở theme root và màu hover Danger.
- **Day 04.** HashRouter, MainLayout, AuthLayout, menu theo nhóm, các placeholder, Settings và trạng thái kết nối đã qua smoke test Windows. Review độc lập phát hiện và đã sửa đồng bộ active menu/breadcrumb với URL mã hóa. Đã xác minh lại smoke bảo mật Day 02, Showcase Day 03 và routing cơ bản từ bản Windows unpacked. Xem [TESTING](TESTING.md).

- **Day 05.** Đã đối chiếu route và DTO với Spring Boot, tích hợp host cấu hình trong Main, bridge đọc có giới hạn, TanStack Query, probe CSRF và nút kiểm tra trong Settings. Smoke Windows với fixture qua các trạng thái lỗi và phục hồi. Smoke thật và bản Windows unpacked xác minh probe 200 và `/me` trả 401 khi chưa đăng nhập. Xem [TESTING](TESTING.md).

- **Day 06.** Login qua session cookie và CSRF đã qua các ca fixture trên Windows và Spring Boot thật trong bản local và unpacked. App xác minh `/me` rồi mới mở Dashboard. Reload document quay về Login, thao tác đọc nghiệp vụ yêu cầu phiên xác minh. Review độc lập đã giúp sửa race khi đổi hash và reset chế độ hiện mật khẩu. Kiểm thử Spring DEBUG xác nhận DTO đăng nhập và CSRF đã che dữ liệu. Xem [TESTING](TESTING.md).

- **Day 07.** Đã kiểm tra khôi phục phiên qua `/me`, đăng xuất, quản lý cache và phân quyền theo `ADMIN`/`USER`. Fixture Windows bao phủ 401, 403, hết phiên và đăng xuất khi mất mạng. Smoke trên Spring Boot và kiểm tra bản Windows unpacked đã qua. Xem [AUTHENTICATION](../desktop/docs/AUTHENTICATION.md), [PERMISSIONS](PERMISSIONS.md) và [TESTING](TESTING.md).

- **Day 08.** Dashboard hiển thị chỗ đỗ, phiên đang mở, thẻ ACTIVE, trạng thái thiết bị và hoạt động gần đây theo vai trò. Nút làm mới gọi các query riêng để lỗi một nguồn không làm mất dữ liệu nguồn khác. Build, typecheck, lint và smoke Electron Windows với fixture USER và Spring Boot ADMIN đã chạy. Xem [TESTING](TESTING.md).
- Bổ sung donut với chú giải ba trạng thái và liên kết **Xem tất cả** tới Xe vào/ra trong [PR #9](https://github.com/tmonster37/desktop-app-pkst/pull/9). Fixture kiểm tra làm mới liên tiếp, lỗi kết nối và phục hồi dữ liệu.

## Modified Files

Cập nhật main, preload, renderer, metadata ứng dụng, cấu hình Electron Builder và smoke test trong `desktop/`. Cập nhật hướng dẫn chạy, kiến trúc và bằng chứng kiểm thử. Nhánh `feature/desktop-day-02` bắt đầu từ commit tài liệu `19047c5`.

Đợt rà soát kiến trúc cập nhật [ARCHITECTURE](ARCHITECTURE.md), chỉ dẫn AGENTS ở root và năm module, cùng trang tiến độ này. Git diff của phần mã đã có từ Day 02 khớp trước và sau khi rà soát. Roadmap v2 cập nhật [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md) và bảng bàn giao này.

Day 03 thay đổi renderer Desktop và thêm smoke script riêng. Cập nhật [Design System](../desktop/docs/DESIGN_SYSTEM.md), Desktop README/AGENTS, ADR và hướng dẫn kiểm thử. Commit triển khai `f8efef9` đã được đưa lên nhánh `feature/desktop-day-03-design-system` và mở [PR #3](https://github.com/tmonster37/desktop-app-pkst/pull/3) vào nhánh Day 02.

Day 04 dùng nhánh `feature/desktop-day-04-layout-routing` từ commit merge Day 03 `3950593`. Thay đổi tập trung vào `desktop/src/renderer`, manifest/lockfile Desktop, smoke scripts và tài liệu [layout](../desktop/docs/APP_LAYOUT.md), [routing](../desktop/docs/ROUTING.md).

Day 05 thêm `desktop/src/main/api`, `src/shared`, preload bridge, `src/renderer/src/api`, thẻ kết nối và smoke scripts. Đã cập nhật [hướng dẫn tích hợp](../desktop/docs/API_INTEGRATION.md), [API Reference](API_REFERENCE.md), kiến trúc và ADR 006.

Day 06 thêm LoginPage, LoginForm, PasswordInput và AuthProvider/Store. Cập nhật IPC/HTTP, guard điều hướng, API smoke, [hướng dẫn xác thực](../desktop/docs/AUTHENTICATION.md) và ADR 007. Backend chỉ chỉnh biểu diễn log của Login/CsrfView và thêm hồi quy hợp đồng JSON.

## Pending Tasks / Known Issues / Blockers

- Day 08 chưa có nguồn xác nhận lượt xe vật lý theo ngày. Biểu đồ 7 ngày hiển thị trạng thái chưa có dữ liệu. Xem [Dashboard](../desktop/docs/DASHBOARD.md).
- Các màn nghiệp vụ riêng vẫn theo roadmap. Kiểm tra ký mã, cài và gỡ bộ cài Windows thuộc Day 20.
- Contract check đang đỏ vì OpenAPI thiếu route mock chủ đơn. Đối chiếu [API_REFERENCE](API_REFERENCE.md) trước khi dùng generator cho Desktop.
- Thiếu bằng chứng Wi-Fi/flash phần cứng. Không dùng thông tin đã lộ; không đọc hoặc commit cấu hình riêng tư.
- Chưa kiểm thử trình đọc màn hình toàn diện. Showcase dùng dữ liệu minh họa và ký hiệu UI cục bộ, theo [Design System](../desktop/docs/DESIGN_SYSTEM.md).
- npm audit báo 7 mục trong cây dependency đóng gói Electron Builder hiện có. Cần rà soát riêng trước khi phát hành bộ cài.

## Next Task / Handoff Notes

PR #2 lấy `docs/agent-context` làm đích để review phần tăng thêm của Day 02 trong khi [PR #1](https://github.com/tmonster37/desktop-app-pkst/pull/1) còn mở. Sau khi PR #1 vào `feature/desktop`, kiểm tra hoặc chuyển đích PR #2 về `feature/desktop` trước khi tích hợp. Khi nhận phản hồi PR, xử lý trong phạm vi Day 02.

[PR #3](https://github.com/tmonster37/desktop-app-pkst/pull/3) đã merge vào `feature/desktop-day-02`. Nhánh này là nền Day 04.

[PR #4](https://github.com/tmonster37/desktop-app-pkst/pull/4) chứa commit triển khai Day 04 1bd2ee7 và đang mở để review vào feature/desktop-day-02.

Day 05 phát triển từ commit Day 04 `2d1c365`. Commit triển khai `95df3ff` có trong [PR #5](https://github.com/tmonster37/desktop-app-pkst/pull/5), đang mở vào `feature/desktop-day-04-layout-routing`.

Day 06 bắt đầu từ commit Day 05 `f36cd9f`. Commit triển khai `35c3cba` có trong [PR #6](https://github.com/tmonster37/desktop-app-pkst/pull/6), đang mở vào `feature/desktop-day-05-api-integration`.

Day 09 đã có màn Bãi đỗ xe với làm mới thủ công, chọn vị trí và chi tiết cảm biến. Sơ đồ dùng bố trí lưới minh họa theo mã vị trí vì backend chưa cung cấp mặt bằng. Day 10 có thể mở rộng query dùng chung để cập nhật định kỳ. Xem [Parking Monitor](../desktop/docs/PARKING_MONITOR.md).

## Day 17 — Desktop API Integration và Synchronization (11-12-2026)

Baseline 81d63a6. Chuẩn hóa lỗi gateway và phản hồi ghi chưa xác nhận, dùng chung query phân trang theo account, đồng bộ contract mock simulation và Web E2E baseURL. Kiểm thử Desktop thật cô lập gồm 11 màn, CRUD, RBAC, hết phiên và mở lại process. Vẫn cần Vehicle API và hợp đồng token để đạt AC07/AC16. Xem [chỉ mục](day-17/day-17-summary.md), [kết quả](day-17/09-test-results.md), [nghiệm thu](day-17/10-acceptance-report.md) và [Day 18](day-18/implementation-plan.md).

## Day 18 — Parking Monitor REST polling (11-12-2026)

Tách độ tươi snapshot khỏi staleTime cache, giữ UNKNOWN đúng khi hết hạn hoặc mất nguồn và phục hồi tự động bằng polling. Desktop lint/build, 32 unit, 11 API, 9 fixture E2E và 1 integration E2E qua. WebSocket đang chờ Backend. Xem [triển khai và bằng chứng Day 18](day-18/implementation-plan.md).

## Day 18 mở rộng và Day 19 — 11-12-2026

Day 18 raw WebSocket occupancy một bãi, 2/2 real E2E và 9/9 fixture. Day 19 chặn quyền renderer ngoài clipboard write, kiểm release DevTools config, lazy route và đo REST tải đọc. [Day 18](day-18/day-18-summary.md) và [Day 19](day-19/day-19-summary.md) đều PARTIALLY COMPLETED. Official Windows release chờ xử lý advisory High của packaging và kiểm cài đặt/ký số. [Day 20](day-20/implementation-plan.md).

## Day 20 — Windows release candidate

Bản Windows x64 1.0.0 được kiểm thử nội bộ. Xem kết quả đóng gói, kiểm thử và điều kiện phát hành trong [báo cáo Day 20](day-20/day-20-summary.md).

## Day 20.1–22

[Desktop stabilization](day-20/stabilization-report.md) · [Backend](day-21/day-21-summary.md) · [PostgreSQL](day-22/day-22-summary.md) · [Booking Day 23](day-23/implementation-plan.md).

## Day 23–24

[Booking](day-23/day-23-summary.md) · [Hồi quy phiên](day-24/day-24-summary.md).

## Day 25–26

[Phí gửi xe và báo cáo](day-25/day-25-summary.md) · [Realtime operations](day-26/day-26-summary.md).

## Đóng hạng mục trước Day 27

[Booking passage, Desktop và điều kiện còn mở](day-26/closeout-day-20-to-26.md).

## Day 27–35

Nhánh feature/day-27-35-iot từ 1446cec. Thay đổi infra/iot, firmware, backend devices/parking/realtime, Web và Desktop Parking Monitor cùng các test. [Kiểm thử, phần chưa đạt và bước tiếp](day-35/acceptance.md). Cần xác nhận cảm biến hướng, mạng và thiết bị thật trước khi vận hành.

## Day 35.1

[Trải nghiệm và kiểm thử](day-35.1/preview.md). Thêm firmware/wokwi, hỗ trợ DNS cho simulator, cấu hình đóng gói preview và launcher START-DAY-35.1.cmd. Đã xác nhận S2 và RFID vào/ra trong Desktop đóng gói với backend riêng. Còn kiểm thử Windows sạch, phần cứng và VPS.

## Desktop branding · 20/12/2026

Xem [báo cáo và danh sách tệp](../desktop/docs/BRANDING_INTEGRATION_REPORT.md). Desktop 1.0.0 có logo mới, splash theo phiên và bộ cài NSIS/Portable x64 cục bộ. TypeScript, ESLint (còn cảnh báo), 33 unit test, 12 test API, khởi chạy EXE và Portable đạt. Chưa ký mã. Cần xác minh taskbar, shortcut, scaling và trình gỡ trên máy thử.

## Desktop UI Redesign (Deep Teal & Graphite · Be Vietnam Pro) · 22/12/2026

Nhánh `feature/desktop-branding` (bảo toàn toàn bộ tệp branding chưa commit). Áp dụng hệ màu Deep Teal & Graphite (`#0F766E` / `#2DD4BF` / Graphite `#1E293B`), bundle offline 12 tệp WOFF2 `Be Vietnam Pro` + `OFL.txt` (`font-src 'self'`), thiết kế lại Landing + Login (`#/`, `54fr/46fr`, 1 `BrandLogo`, sơ đồ SVG thuần) và không gian sau đăng nhập (Dashboard 2/3 `ParkingMap` tương tác + 1/3 donut/chi tiết ô, bỏ lặp trạng thái/logo ở Header/PageHeader/StatusBar, tooltip sidebar hỗ trợ `:focus-visible`).

- **Kiểm chứng:** `typecheck` **PASS**, `lint -- --quiet` **0 lỗi** (`14,324` cảnh báo CRLF), `test:unit` **34/34 PASS**, `test:api` **12/12 PASS**, `build` **PASS**, `test:e2e:mock` **8/9** lượt gộp + Test 3 rerun **1/1 PASS** (`9/9` across runs, 7 viewport `2560×1440` → `1024×700` × Light/Dark).
- **Đóng gói `desktop/release/ui-redesign-01/` (chưa ký mã):** Setup EXE (`126,984,675 B`), Portable EXE (`113,940,593 B` — smoke test mở cửa sổ `pid=31108` **PASS**), `win-unpacked/MainSmartParking.exe` (`247,796,224 B` — kiểm chứng offline `blockedUrls: []`, 12/12 WOFF2, tương phản đạt AA/AAA) + `SHA256SUMS.txt`.
- **Còn mở:** Ký mã số, cài/gỡ NSIS Setup trên VM sạch và kiểm thử DPI Windows thực tế. Xem [DESKTOP_UI_REDESIGN_REPORT](../desktop/docs/DESKTOP_UI_REDESIGN_REPORT.md) và [DESIGN_SYSTEM](../desktop/docs/DESIGN_SYSTEM.md).

## Thử tích hợp VNPlateRec Full trên nhánh feature/vnplate-gates

Xem [cách chạy](../ai-service/README.md). V6, PlateReader, DeviceController, DeviceService, BookingPassageService, DTO và Xe vào / ra đã nối với camera dùng chung. Firmware Wokwi tăng ngân sách mỗi request lên tối đa 2400 ms trong tổng 3000 ms. Thử Blue Card với ảnh tĩnh cho một phiên CLOSED có biển 30F71578 cả hai lượt, có từ chối sai biển và không đọc được. Có khởi động lại simulator giữa các lần thử. Ảnh thứ hai từng bị đọc thừa số ở cấu hình đầu. Test riêng sau khi sửa đã kiểm tra đúng 30A92957. Chưa thử lại trọn chuỗi Wokwi trên cùng một cấu hình hoặc với camera thật. GlideX SharedCam không trả hình (MSMF -1072875772). Tiếp theo cần camera hoạt động, thử lại cả hai cổng và đo độ chính xác trên dữ liệu độc lập.
