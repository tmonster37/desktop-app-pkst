# Day 20 — Windows Release

1. Khóa baseline, xử lý audit build High, rà lại dependency Electron runtime và quyền phân phối mã/asset. Chuẩn bị chứng chỉ ký được ủy quyền.
2. Kiểm cấu hình appId, productName, phiên bản, icon và Windows target trong electron-builder.yml. Loại cấu hình update placeholder khỏi đường phát hành hoặc cấu hình feed đã được cấp quyền.
3. Khóa URL Backend HTTPS và WSS staging, bảo toàn session/cookie, CSP và DevTools off. Loại .env, test profile, source maps và report khỏi gói phát hành.
4. Build Windows installer NSIS và cân nhắc portable sau khi manifest được kiểm. Xác minh checksum, Authenticode thực và cài/mở/đăng nhập trên máy Windows sạch.
5. Kiểm upgrade giữ config, gỡ cài, tray/exit, backend unavailable, credential/cookie flow và rollback. Viết release notes, hướng dẫn cài/gỡ và manual vận hành. Chuẩn bị bản nháp GitHub Release khi có quyền công bố.
