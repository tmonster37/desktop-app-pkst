# Electron Builder Windows

Windows x64 dùng Electron Builder 26.x, output `desktop/release`, target NSIS và Portable. Giữ appId/version/productName và `build/icon.ico` hiện có. NSIS assisted installer theo người dùng, hỗ trợ đổi đường cài, shortcut Desktop/Start Menu và giữ appData khi uninstall. Portable vẫn có Electron userData, không giả định ghi dữ liệu cạnh EXE.

ASAR chỉ cho phép output Main/preload/renderer, package metadata và runtime dependencies do Builder thu thập. Exclude source maps trong out. Kiểm chính xác nội dung bằng [script xác minh](../../desktop/scripts/verify-windows-release.ps1).
