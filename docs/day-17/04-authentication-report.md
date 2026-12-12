# Xác thực, phân quyền và Electron

Desktop login/register qua Main, dùng session cookie `JSESSIONID` trong partition in-memory và CSRF Main. Restore gọi GET /me trong lúc cùng process còn cookie. Khi khởi động process mới, user phải xác thực lại. 401 làm hết phiên, bỏ backend queries và native authenticated state. 403 giữ phiên và từ chối thao tác. Logout clear cookie và hủy requests theo generation. Backend giữ quyền ADMIN/USER, ownership và status account. Access token / refresh token không có trong API hiện hành.

BrowserWindow sandbox, contextIsolation và nodeIntegration=false. CSP và sender validation giữ theo baseline. Preload typed bridge giới hạn phép gọi. Quyền giữ session ở Main, password chỉ qua luồng login/đăng ký, không lưu làm thông tin vận hành. Kiểm thử Session restore trong renderer, backend RBAC và logout xem [kết quả](09-test-results.md).
