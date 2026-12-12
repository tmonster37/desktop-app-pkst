# Kiểm thử cài đặt Windows

| Ca | Kỳ vọng |
| --- | --- |
| Cài mới Windows x64 sạch | Chạy NSIS theo user, đích trong profile, icon đúng, shortcut Desktop/Start Menu |
| Tái cài/nâng cấp | Cùng appId giữ cấu hình server/native preferences, phiên login xác minh lại |
| Uninstall | Loại shortcut và binary theo user; giữ appData theo chính sách; DB Backend độc lập |
| Portable | Khởi chạy trực tiếp, lưu userData phù hợp, kết nối origin đã cấp |
| Packaged integration | Mở EXE từ release/win-unpacked, cấu hình server, login, REST, WebSocket, logout |

Ưu tiên máy ảo Windows sạch. Nếu máy host có bản người dùng hiện tại, giữ nguyên registry và thư mục cài thực tế. Kiểm riêng EXE unpacked trên profile Playwright tạm. [Kết quả thực tế](14-test-results.md).
