# Tương thích API v1

| Client | Giao diện giữ nguyên | Xác minh |
|---|---|---|
| Web và Desktop | `GET /api/v1/auth/csrf`, `POST /api/v1/auth/login`, `GET /api/v1/me` | MockMvc qua CSRF, phiên, invalidation khi user bị vô hiệu |
| Web và Desktop | `GET /api/v1/cards/{id}` | Service sở hữu truy vấn và kiểm quyền. Giữ DTO, 404 khi khác owner và 403 cho route admin |
| Web và Desktop | `GET /api/v1/parking/occupancy`, `GET /api/v1/parking/sessions` | Giữ enum FREE/OCCUPIED/UNKNOWN và OPEN/CLOSED/VOIDED |
| ESP32 | `POST /api/v1/device/heartbeats` và `/access-events` | Suite firmware HTTP kiểm tra map quyết định, replay và dữ liệu lưu |
| Desktop | `/api/v1/realtime/parking` | Giữ session auth, event version 1 và REST fallback |

Các thay đổi Day 21/22 giữ nguyên đường dẫn, method, DTO, tên field, status code, enum và pagination. Xem [bằng chứng các lượt chạy](test-results.md).
