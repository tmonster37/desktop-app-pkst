# Day 17 — Kiểm tra trước triển khai

Checkout riêng `feature/day-17-desktop-api-integration` tại `81d63a6`. Checkout chính `feature/parking-slot-suggestions` có 23 thay đổi và migration V2 chưa commit. Baseline Day 17 chỉ lấy lịch sử đã commit. Hồ sơ Day 16 được đọc từ worktree riêng ở `867b30a`; không coi báo cáo này là bằng chứng cho source mới hơn.

Từ Day 16 đến baseline có parity Desktop cho register, profile, đổi mật khẩu, gia hạn, mock simulation, reconcile, correction và cải tiến refresh RFID. Backend auth vẫn Spring Security cookie/CSRF. Vehicle, role động, multi-site CRUD, booking, doanh thu tổng hợp và WebSocket còn thiếu. Các blocker trực tiếp đã tái hiện gồm OpenAPI thiếu route owner simulation, Web hydration test dùng cổng cố định, và gateway 502 đi vào nhóm lỗi server. Thay đổi Day 17 dùng cùng Electron, TanStack Query, Spring Boot, DTO và endpoints hiện có.

Môi trường Windows có JDK 25 với Maven compile release 21, Node 24, npm 11, Docker Compose v5.6.1. Backend và PostgreSQL xác minh trên cổng loopback riêng. Trạng thái daemon Compose và các lệnh xem [kết quả](09-test-results.md).
