# MAIN Smart Parking Desktop 1.0.1

## Thay đổi

- Desktop tự kết nối `https://main-parking-api.onrender.com` khi mở bình thường.
- Màn hình đăng nhập bỏ ô nhập URL. Ứng dụng bỏ qua cấu hình máy chủ do phiên bản cũ lưu.
- Các lệnh phát triển và kiểm thử vẫn có thể truyền địa chỉ backend riêng khi khởi chạy.

## Tệp Windows x64

- **Setup** dành cho cài đặt hoặc cập nhật ứng dụng.
- **Portable** chạy trực tiếp.
- **SHA256SUMS.txt** chứa checksum của hai tệp EXE. **BUILD-INFO.json** ghi phiên bản, commit và kết quả kiểm tra chữ ký của artifact.

Đây là pre-release. Hai tệp EXE chưa ký chữ ký Authenticode. `npm audit` toàn bộ vẫn báo cảnh báo mức cao trong các phụ thuộc của công cụ đóng gói. Chưa kiểm thử cài mới, nâng cấp và gỡ cài đặt trên máy Windows sạch.

[Cấu hình API và cách kiểm tra kết nối](docs/API_INTEGRATION.md)
