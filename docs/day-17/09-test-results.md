# Kết quả kiểm thử Day 17

Môi trường: Windows, Node 24.15, npm 11, Java 25 với release 21, Electron 44.12, Spring Boot 3.5.16. Không dùng DB của checkout chính. Stack test dùng PostgreSQL nhúng trong `.runtime/final-postgres`, API 20816, Actuator 20817, Web 20316 và DB 20446. Dữ liệu test là tài khoản/thẻ sinh riêng và thanh toán mock của Backend. DB test được giữ lại, các tiến trình test riêng đã dừng.

| Lệnh | Kỳ vọng | Kết quả | Exit | Trạng thái |
| --- | --- | --- | --- | --- |
| `npm.cmd ci --offline --no-audit --no-fund` Desktop/Web | Khôi phục lockfile từ cache | Cài thành công, không đổi dependency | 0 | PASS |
| `backend/mvnw.cmd -B verify` từ backend | Compile, test, package | 31/31, gồm 27 integration trên PostgreSQL nhúng. Jar trong backend/target | 0 | PASS |
| `curl.exe -fsS http://127.0.0.1:20817/actuator/health` | HTTP 200 UP | UP; log smoke Backend | 0 | PASS |
| `docker compose config --quiet`; `docker compose ps --status running` | Compose parse và status đọc được | Config hợp lệ. Bốn container có sẵn đang chạy, DB báo healthy. Không dùng volume này để test mutation | 0 | PASS |
| `py -3 scripts/check_contract.py` | Toàn bộ controller khớp OpenAPI | 32 operation, 43 schema, 13 bảng. Baseline đỏ vì thiếu owner simulation | 0 | PASS |
| `npm.cmd run test:api` Desktop | HTTP, auth, lỗi và cache | 11/11, red→green cho gateway và outcome write | 0 | PASS |
| `npm.cmd run lint -- --quiet` Desktop | ESLint toàn project | Không lỗi. Exclude trace/report sinh bởi Playwright | 0 | PASS |
| `npm.cmd run test:unit` Desktop | Vitest | 32/32, 9 file, gồm management cache tách account | 0 | PASS |
| `npm.cmd run build` Desktop | Typecheck và Electron bundles | Main/preload/renderer build, output desktop/out | 0 | PASS |
| `npm.cmd run test:e2e:mock -- --output test-results/day17-isolated --reporter list` Desktop | Smoke fixture, dedup, outage, UI | 8/8, gồm một lần tải occupancy trong lượt chuyển màn, login khi Backend fixture trả 503, reconnect và 2 theme | 0 | PASS |
| `npm.cmd run test:e2e:integration` Desktop | Electron + Backend thật | 1/1. Tài khoản sai, restore khi reload, CRUD, USER 403 từ Backend/route, 401 hết phiên, logout, mở lại process yêu cầu login. Smoke Web trước đó và Desktop dùng Backend test cùng contract và dữ liệu riêng | 0 | PASS |
| `npm.cmd run build`; `npm.cmd run typecheck` Web | Build và kiểm kiểu | Next 16.5.1, cả hai thành công | 0 | PASS |
| `npm.cmd run test:e2e` Web | 4 ca Chrome trên cổng cô lập | 4/4. Pre-hydration dùng configured baseURL, các luồng mock, role và stale sensor đều qua | 0 | PASS |
| Windows installer, payOS live, ESP32/Wokwi, realtime v2 | Nghiệm thu ngoài phạm vi runtime test | Chưa chạy | — | NOT TESTED |

Lượt Electron chạy song song trước khi tách profile gặp ECONNRESET lúc khởi động. Các suite được cấp profile riêng; một lượt đồng thời còn tranh thư mục artifact. Kết quả cuối dùng lượt có thư mục fixture riêng và Backend riêng. Docker Compose không được khởi động lại. PostgreSQL test và backend test được xác minh bằng health và API/E2E.

Chạy bổ sung với PARKING_TEST_WEB_URL và npm.cmd run test:e2e:integration -- --output test-results/day17-cross-client. PASS 1/1, exit 0. Sau khi Desktop khóa thẻ RFID, phiên HTTP độc lập đăng nhập qua proxy Next.js và GET /api/v1/cards xác nhận cùng UID có status BLOCKED. Log ở .runtime/cross-backend.log và .runtime/cross-web.log.
