# Nghiệm thu Day 17

**PARTIALLY COMPLETED.** Desktop vận hành bằng REST hiện có trên Backend/DB cô lập. 23/25 tiêu chí đạt trong phạm vi test đã ghi. AC07 và AC16 bị chặn bởi hợp đồng Backend. Giữ diff Day 17 để rà soát, không tạo commit mang hàm ý hoàn thành toàn bộ nghiệm thu.

| Tiêu chí | Trạng thái | Bằng chứng hoặc blocker |
| --- | --- | --- |
| AC01 | PASS | Electron thực sự đọc các API Spring Boot trên PostgreSQL cô lập |
| AC02 | PASS | Login/logout E2E |
| AC03 | PASS | Sai password, restore, USER 403 Backend và guard Electron |
| AC04 | PASS | API suite 11 ca, status/timeout/cancel/schema |
| AC05 | PASS | Dashboard E2E theo occupancy/devices/card thật |
| AC06 | PASS | Parking Monitor E2E và snapshot Web |
| AC07 | BLOCKED | Backend chưa có Vehicle entity/CRUD |
| AC08 | PASS | RFID assign, disable/enable qua Backend với cache refresh |
| AC09 | PASS | CRUD ADMIN và từ chối USER trực tiếp ở Backend |
| AC10 | PASS | Sessions list được điều hướng trong true Backend, filters và nghiệp vụ nâng cao còn trong backlog |
| AC11 | PASS | Reports ghi rõ thiếu doanh thu/exitAt, mock có mode |
| AC12 | PASS | Devices E2E đọc Backend, dữ liệu chưa xác định giữ trạng thái |
| AC13 | PASS | User và RFID mutation phản ánh trên list, management cache unit |
| AC14 | PASS | Occupancy dedup fixture, management dedup unit |
| AC15 | PASS | Electron fixture outage và recovery |
| AC16 | BLOCKED | JWT/refresh token chưa có. Cơ chế session 401 expiry được kiểm thử PASS |
| AC17 | PASS | Renderer không có require, raw IPC và cookie xác thực; sandbox/CSP giữ theo cấu hình |
| AC18 | PASS | Không thay migration/schema hoặc xóa DB người dùng; mutations chỉ ở DB test |
| AC19 | PASS | Đối chiếu các suite trong phạm vi thay đổi |
| AC20 | PASS | Maven, build, lint, unit, fixture và E2E được chạy |
| AC21 | PASS | Có hồ sơ lệnh, exit và kết quả |
| AC22 | PASS | Có backlog endpoint/feature thiếu |
| AC23 | PASS | Có Day 18 plan với Backend dependency |
| AC24 | PASS | Diff, tập tin sinh tự động, secret patterns được kiểm |
| AC25 | PASS | Mock chỉ trong fixture/test dev có nhãn paymentMode |

[Bằng chứng kiểm thử](09-test-results.md) · [API contract](02-api-contract-mapping.md) · [Backlog](backlog.md) · [Day 18](../day-18/implementation-plan.md)
