# Kế hoạch triển khai Desktop

Theo kế hoạch 21 ngày do người dùng cung cấp; tài liệu này ghi tiến độ thực tế, không tự động đánh dấu ngày hoàn thành.

## Ngày 1: Chuẩn bị

| Nhiệm vụ | Trạng thái ngày 2026-12-03 |
| --- | --- |
| 1. Môi trường | Node 24, npm 11, Git, VS Code, Java 25 có sẵn. Docker Desktop engine 29.9.2 hoạt động; Dockerfile backend dùng JDK 21. CLI chưa ở PATH nên đã gọi bằng đường dẫn cài đặt. Postman chưa xác minh. |
| 2. Repository | Toàn bộ mã đã ở `tmonster37/desktop-app-pkst` trên `main`; local checkout tại `D:\desktop app\Parking-web-system-with-firmware`. |
| 3. Nhánh Desktop | `origin` trỏ repo cá nhân, `upstream` trỏ repo gốc. `develop` và `feature/desktop` được tạo từ bản `main` đã loại cấu hình riêng tư. |
| 4. Khảo sát source | Đã ghi trong `architecture.md` và `api-inventory.md`. |
| 5. Chạy Web | Compose build và chạy `db` (healthy), `backend`, `frontend`, `proxy`; Web `/` trả HTTP 200. Chưa kiểm tra mọi màn hình bằng trình duyệt. |
| 6. Kiểm thử API | Đã đăng nhập admin qua session/CSRF và nhận HTTP 200 từ 9/9 nhóm API; xem `api-inventory.md`. Chưa kiểm tra nội dung response sâu. |
| 7. Tài liệu Desktop | Đã tạo README và ba tài liệu trong `docs/`. |
| 8. Commit/push | Mã dự án đã push lên `main` repo cá nhân; `develop` và `feature/desktop` đã push. Nhánh cũ `feature/electron-desktop` đã xóa khỏi repo cá nhân. |

## Các ngày tiếp theo

Ngày 2: hoàn thiện cấu trúc Electron, xác nhận cửa sổ chạy trên Windows. Bộ khung đã tồn tại và build được, nhưng chưa thay giao diện mẫu.

Ngày 3–7: giao diện chung, điều hướng, API client phù hợp session/CSRF, đăng nhập và phân quyền.

Ngày 8–14: dashboard, bãi đỗ, cập nhật trạng thái, lịch sử, thẻ RFID, người dùng, thiết bị IoT.

Ngày 15–21: thanh toán/báo cáo, thông báo/tray, cấu hình, kiểm thử, tích hợp ESP32, đóng gói EXE và tài liệu/release.

## Điều kiện để kết thúc ngày 1

Kiểm tra các màn hình Web chính trong trình duyệt và xác minh công cụ còn thiếu nếu cần. Khóa thiết bị trong `.env` và `firmware/SPS_24_Doi_Cong/parking_config.h` đã được thay bằng khóa mới đồng bộ; mật khẩu OTA local đã được thay. Backend Docker đã khởi động lại và API trả HTTP 200. Người dùng chưa thể đổi mật khẩu Wi-Fi trên router hoặc nạp ESP32; file cấu hình firmware local đang để `SET_NEW_WIFI_PASSWORD_HERE`, nên thiết bị chưa thể kết nối sau khi nạp. Cần hoàn tất hai bước vật lý đó, rồi xác nhận quyền phân phối mã gốc vì không tìm thấy giấy phép. Không đưa `.env` hay mật khẩu vào Git. Việc xóa nhánh GitHub không bảo đảm xóa mọi bản sao hoặc cache của khóa đã lộ; phải coi khóa cũ là không an toàn.
