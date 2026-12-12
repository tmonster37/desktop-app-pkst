# Electron Security Audit

Main có contextIsolation, sandbox, nodeIntegration=false, CSP local và chặn mở cửa sổ/điều hướng. IPC bắt buộc main frame và URL Renderer đã chuẩn hóa, preload chỉ có bridge cụ thể. REST từ Main dùng cancel, cookie partition riêng, không theo HTTP redirect. Realtime Main đưa tín hiệu ngắn qua preload.

Day 19 tắt DevTools cho bản đóng gói và áp dụng permission check lẫn request handler. Quyền duy nhất được phép là ghi clipboard đã sanitize từ main frame local được tin cậy. Clipboard read, camera, microphone và geolocation bị chặn. E2E kiểm tra geolocation denied. Bản đã đóng gói và thao tác clipboard phụ thuộc smoke Day 20. CSP vẫn cần inline style của UI hiện hành.
