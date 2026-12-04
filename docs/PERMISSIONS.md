# Phân quyền Desktop Day 07

Backend xác nhận vai trò `USER` và `ADMIN` trong `UserService` và `SecurityConfig`. Authentication dùng HTTP session và authority `ROLE_` cộng tên vai trò. `/api/v1/admin/**` yêu cầu `ADMIN`; các endpoint còn lại yêu cầu đăng nhập và có kiểm tra quyền sở hữu ở service.

| Route Desktop | USER | ADMIN | API liên quan hiện có |
| --- | --- | --- | --- |
| `/dashboard`, `/parking`, `/parking-sessions`, `/cards`, `/transactions`, `/reports`, `/settings` | Có | Có | Chưa có dữ liệu nghiệp vụ trên các placeholder; API tương ứng tiếp tục kiểm tra server. |
| `/users` | Không | Có | `/api/v1/admin/users` |
| `/devices` | Không | Có | `/api/v1/admin/devices` |
| `/logs` | Không | Có | `/api/v1/admin/access-events`, `/api/v1/admin/audit-logs` |

`/403` hiển thị khi vào route quản trị bằng `USER`. Sidebar và phím tắt Tổng quan dùng cùng quy tắc để chọn các route người dùng được phép mở. Guard phía client phục vụ điều hướng. Spring Security và service kiểm tra quyền truy cập dữ liệu. Nguồn: `backend/src/main/java/vn/parking/auth/SecurityConfig.java`, `backend/src/main/java/vn/parking/auth/AuthController.java`, `desktop/src/main/api/backend.ts`.
