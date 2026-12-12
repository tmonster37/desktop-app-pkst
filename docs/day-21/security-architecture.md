# Bảo mật Backend

Cookie HttpOnly, SameSite Lax và cờ Secure cấu hình khi dùng HTTPS. Auth hiện tại là session Spring Security, ADMIN/USER và owner theo Actor. Route admin bị khóa theo role. Vô hiệu hoặc đổi password thu hồi phiên qua RequestGuard. Device REST xác thực riêng với header; PayOS dùng chữ ký webhook. Không thêm role hoặc JWT. Site operator, customer scope theo site và danh tính IoT per-device là thiết kế tiếp theo.

```mermaid
sequenceDiagram
  participant C as Web hoặc Desktop
  participant S as Spring Security
  participant P as Identity và PostgreSQL
  C->>S: GET CSRF
  C->>S: POST login kèm CSRF
  S->>P: So khớp password hash
  S-->>C: Session cookie
  C->>S: GET me
  S-->>C: Identity và role
```
