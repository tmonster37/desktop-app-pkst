# Kết quả kiểm thử Day 19

| Thư mục · Lệnh | Kỳ vọng và kết quả | Exit |
| --- | --- | --- |
| Backend Day 18 · `mvnw.cmd -B verify` | PASS compile/Jar, 31/31 gồm PostgreSQL nhúng. Day 19 dùng backend cùng mã và khởi động DB mới riêng. | 0 |
| Web · `npm.cmd run build`, `npm.cmd run typecheck` | PASS Next 16.5.1. Manifest Web không có lint/unit script; Web E2E chưa chạy trong lượt Day 19. | 0 |
| Desktop · `npm.cmd run lint -- --quiet` | PASS | 0 |
| Desktop · `npm.cmd run test:unit`, `test:api` | PASS 32 unit + 11 API | 0 |
| Desktop · `npm.cmd run build` | PASS main/preload/renderer và hai typecheck | 0 |
| Desktop · `test:e2e:mock -- --output test-results/day19-final --reporter list` | PASS 9/9, permission geolocation denied, polling/reconnect fixture, light/dark, viewport | 0 |
| Desktop · `test:e2e:integration -- --output test-results/day19-real --reporter list` | PASS 2/2 với PostgreSQL thật cô lập, REST, WS và security handshake | 0 |
| Root · `docker compose config --quiet`, container local `nginx -t` | PASS config. Nginx chỉ kiểm cú pháp, chưa kiểm proxy WSS qua internet. | 0 |
| Loopback · `/actuator/health` và `py -3 scripts/benchmark-occupancy.py` | PASS 200 UP, 820/820 request đo thành công | 0 |
| Desktop · `npm audit` và `npm audit --omit=dev` | FAIL toàn graph gồm 1 High/11 Moderate; PASS production graph với 0 advisory | 1 / 0 |
| Frontend · `npm audit --json` | PASS 0 advisory | 0 |

Lượt mock đầu phát hiện locator Báo cáo khớp cả heading và nhãn loading dành cho screen reader. Selector được sửa sang heading theo vai trò. Các ca kế tiếp bị ảnh hưởng bởi fixture dùng chung khi worker restart. Lượt fixture cuối qua đủ 9 ca. Backend test stack được dừng và giữ lại dữ liệu cô lập. Chưa chạy soak, packaging Windows hoặc tải WSS nhiều peer.
