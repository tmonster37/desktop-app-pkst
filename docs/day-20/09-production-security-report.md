# Bảo mật ứng viên Windows

Ứng dụng giữ sandbox, context isolation, nodeIntegration=false, navigation/popup policy, CSP và DevTools tắt khi packaged. IPC cấu hình giới hạn vị trí gọi và không nhận password. URL từ xa yêu cầu HTTPS, socket dùng WSS suy theo origin. Các cờ runtime ngắt TLS không được dùng.

Advisory `tar` từ tooling đóng gói được theo dõi như release blocker nếu còn High. Audit production npm không thay thế audit runtime Electron và build tools. Kiểm nội dung ASAR, checksum, log local và git diff trước khi quyết định release.
