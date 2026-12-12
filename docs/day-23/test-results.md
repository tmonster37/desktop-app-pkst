# Kết quả Day 23

| Lệnh | Exit | Kết quả |
|---|---:|---|
| backend · mvnw.cmd -o test trước thay đổi | 0 | 33/33 |
| backend · mvnw.cmd -o verify sau Booking | 0 | 35/35 |
| backend · mvnw.cmd -o verify sau hồi quy checkout và nâng cấp V1–V3 | 0 | 36/36. Nâng cấp giữ phiên legacy và 3 slot |
| frontend · npm ci --offline --no-audit --no-fund | 0 | Cài theo lockfile hiện có |
| frontend · npm run build | 0 | Next production build và TypeScript |
| frontend · npm run test:e2e -- --output test-results/day23-booking --reporter list | 1 | 4 ca hồi quy PASS. Booking fail ở selector tên tường minh của vị trí, trong khi API availability trả 200 |
| frontend · npm run test:e2e -- --grep 'customer checks availability' --output test-results/day23-booking-final --reporter list | 0 | Sau sửa nhãn combobox, 1/1 PASS, từ chọn khoảng và vị trí đến hủy cùng kiểm tra ADMIN |
| frontend · npm run test:e2e -- --output test-results/day23-booking-final --reporter list | 0 | Toàn bộ 5/5 sau sửa nhãn, trong cùng lần chạy |
| desktop · npm run build | 0 | Typecheck và production bundle Desktop |
| desktop · npm run test:e2e:integration -- --output test-results/day23-real --reporter list | 0 | EXE 1.0.0 với Backend V3 đạt 3/3: cấu hình, CRUD, RBAC, phiên và WebSocket |
| root · git diff --check | 0 | Kiểm tra whitespace và V1/V2 giữ nguyên |

Web E2E dùng Spring Boot và PostgreSQL 16 Docker cô lập. Unit/integration backend dùng PostgreSQL embedded. Booking-to-entry, realtime booking, MQTT, firmware, tải và staging: NOT TESTED.
