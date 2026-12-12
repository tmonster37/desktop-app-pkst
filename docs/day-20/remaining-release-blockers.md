# Điều kiện trước khi phân phối Windows

- npm audit toàn bộ báo 1 High và 11 Moderate. `tar@7.5.24` là phụ thuộc bắc cầu build qua `electron-builder → app-builder-lib → tar` và `app-builder-lib → @electron/rebuild → node-gyp → tar`. Hai dependency yêu cầu 7.x. Phạm vi hợp nhất của npm audit là `<=8.0.1`, nên các bản patch/minor 7.x vẫn thuộc phạm vi. Đường nâng cấp major cần kiểm tra tương thích của các consumer trước khi phê duyệt. Giữ audit gate. [GitHub advisory](https://github.com/advisories/GHSA-343g-5v7x-x325)
- Moderate liên quan tới nhóm tooling glob, minimatch và các dependency kéo chúng vào. Tránh thay Builder major vì gợi ý audit tự động.
- Bản Windows chưa ký số, chưa xác nhận quyền phân phối, chưa thử cài mới/nâng cấp/gỡ trên Windows sạch.
- Kiểm thử Desktop/Backend hiện dùng loopback. HTTPS/WSS giữa hai máy còn chờ kiểm thử.
