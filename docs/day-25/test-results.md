# Kết quả Day 25–26

| Lệnh | Exit | Kết quả |
|---|---:|---|
| baseline backend · mvnw.cmd -o test | 0 | 36/36 trước thay đổi |
| backend · mvnw.cmd -o -Dtest=PricingRulesTest test | 1 → 0 | Red khi chưa có engine; 2/2 sau triển khai |
| backend · mvnw.cmd -o verify | 0 | 39/39 với V4, PostgreSQL thật, nâng cấp giữ lịch sử, cash đồng thời và báo cáo qua mốc ngày |
| backend · mvnw.cmd -o test | 0 | 40/40 sau thêm rollback/commit listener |
| frontend · npm run build | 0 | Next production và TypeScript |
| frontend · npm run test:e2e -- --output test-results/day25-26-web --reporter list | 1 | Lượt đầu 5/6, locator Báo cáo trùng giữa sidebar và Dashboard |
| frontend · npm run test:e2e -- --output test-results/day25-26-web-final --reporter list | 0 | 6/6, gồm báo cáo theo ngày và tải CSV tiền mặt |
| desktop · npm run lint -- --quiet | 1 → 0 | Bổ sung kiểu trả về cho test mới |
| desktop · npm run build, test:api, test:unit | 0 | Typecheck/build, 12/12 API, 32/32 unit |
| desktop · npm run test:e2e:integration -- --output test-results/day25-26-real --reporter list | 0 | 4/4, gồm kênh operations và EXE 1.0.0 |
| desktop · npm run test:e2e:mock -- --output test-results/day26-fixtures --reporter list | 0 | 9/9 gồm stale, polling và reconnect |
| root · docker compose --env-file .env.example config --no-env-resolution --quiet | 0 | Compose hợp lệ ở phạm vi kiểm tra cấu trúc |
| Docker nginx:1.28.0-alpine · nginx -t | 0 | Cấu hình proxy v1/operations hợp lệ về cú pháp |

E2E dùng PostgreSQL 16, Spring Boot và client cục bộ, ngân hàng/provider thật không được gọi. Chưa thử sandbox phí theo phiên, thiết bị thật và TLS khác máy.
