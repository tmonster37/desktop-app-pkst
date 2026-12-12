# Kết quả Day 18 mở rộng

| Lệnh | Kết quả |
| --- | --- |
| Backend `mvnw.cmd -B verify` | PASS, exit 0, 31/31 gồm PostgreSQL nhúng, jar build |
| Desktop `npm.cmd run build`, `lint -- --quiet`, `test:unit`, `test:api` | PASS, 32 unit và 11 API |
| Desktop `test:e2e:mock -- --output test-results/day18-polling --reporter list` | PASS, 9/9, fixture REST fallback, stale, recovery, theme |
| Desktop `test:e2e:integration -- --output test-results/day18-realtime --reporter list` | PASS, 2/2. Health 200 UP, PostgreSQL loopback riêng. Tín hiệu từ heartbeat chấp nhận, S1 FREE→OCCUPIED trong UI trước lần polling dự phòng. Chặn anonymous/foreign Origin và đóng 1008 sau logout |
| Socket reconnect sau restart, production WSS, Web realtime, multi-site, bench | NOT TESTED hoặc chưa có contract |

Lượt đầu lỗi assertion `Response.ok()` trong test và lượt sau ca expiry phụ thuộc vào nhịp poll cũ. Đổi thành thuộc tính `Response.ok` và yêu cầu một lần đọc mới để kiểm 401. Lượt cuối hai ca qua. Không dùng tiền thật hoặc DB người dùng.
