# Cấu hình production

Đặt URL ở màn đăng nhập hoặc qua biến môi trường Main `PARKING_API_BASE_URL` và `PARKING_API_TIMEOUT` tính bằng ms. Runtime override ưu tiên trước cấu hình lưu. Trong dev, Main có thể đọc `MAIN_VITE_API_BASE_URL` và timeout từ chế độ development. Các biến Vite này không được dùng làm giá trị mặc định trong build production. Origin phải là HTTPS khi truy cập máy từ xa hoặc HTTP loopback khi chạy local. URL có user info, path, query, fragment hoặc protocol khác bị từ chối. REST và WSS suy từ cùng origin, giữ TLS verification.

Ví dụ tệp `server-settings.json` dưới thư mục Electron userData.

```json
{
  "url": "https://parking.example",
  "timeoutMs": 10000
}
```

Địa chỉ trên là ví dụ. Chỉ điền origin thật được quản trị viên cấp. Backend có mẫu `.env.example` riêng. Gói Desktop không chứa file .env.
