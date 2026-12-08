# Day 11 — Nhật ký hệ thống

Màn `/logs` dành ADMIN. Tab Audit đọc `GET /admin/audit-logs` với `entityType`, ngày và phân trang; tab Lượt quét đọc `GET /admin/access-events` với `decision`, ngày và phân trang. Backend chưa có API đọc tệp log server, severity INFO/WARNING/ERROR hay lịch sử đăng nhập riêng. Không tạo các loại log đó.

Main/preload giới hạn IPC theo resource/query. Schema `systemLogs` xóa `beforeJson` và `afterJson` trước khi trả sang Renderer; UI chỉ hiển thị hành động, đối tượng, actor, lý do và thời gian. Không có IPC filesystem tùy ý. Dữ liệu audit có thể chứa văn bản tự do ở `reason`, nên không dùng cho log kỹ thuật nhạy cảm.
