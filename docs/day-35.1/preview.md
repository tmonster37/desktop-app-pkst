# Day 35.1 · Bản trải nghiệm Windows x64

Tại thư mục gốc, mở START-DAY-35.1.cmd bằng File Explorer. Cần Docker Desktop, PowerShell 7 và các tệp cục bộ của bản thử Day 35. Script bật parking-ui35 (PostgreSQL và Spring), chờ API trên http://127.0.0.1:18300 rồi mở win-unpacked/MainSmartParking.exe với hồ sơ riêng. Tài khoản admin thuộc DB này. Chọn Y nếu muốn sao chép mật khẩu thử, dán vào Desktop, quay lại cửa sổ lệnh và nhấn Enter để xóa mục hiện tại nếu vẫn là mật khẩu. Lịch sử clipboard Windows có thể giữ bản sao. Không sử dụng thông tin này cho production.

Các bản Portable và Setup trong desktop/release/day35.1 chỉ chứa Desktop. Khi tự mở, chọn Cấu hình máy chủ và lưu URL trên, sau đó khởi động lại. Nếu đã có backend tương thích khác, dữ liệu và tài khoản phải thuộc đúng server đó. Chưa ký số. Không cài đè bản ổn định. Thử cài/gỡ trên Windows sạch trước khi phân phối.

## Tái tạo

Từ gốc repo, chuẩn bị JAR backend và môi trường iot.env theo [hướng dẫn Day 35](../day-35/operations.md). Chạy lệnh sau trên máy phát triển có các thư viện đã cài.

```powershell
Set-Location desktop
npm.cmd run build
./node_modules/.bin/electron-builder.cmd --win --x64 --publish never --config electron-builder.preview.yml
Set-Location ..
pwsh -File scripts/preview351.ps1 -CheckOnly
pwsh -File firmware/wokwi/build.ps1 -LocalBackend
node firmware/test/wiring.mjs
wokwi-cli lint firmware/wokwi
```

Mở riêng thư mục firmware/wokwi bằng VS Code, chọn Wokwi: Start Simulator. Bản dựng mặc định dùng khóa ngẫu nhiên nên chỉ thử phần cứng độc lập. Tham số -LocalBackend dùng khóa thử riêng của ESP32-01 và host.wokwi.internal:18300. Không chia sẻ thư mục build, .runtime hoặc tệp firmware đã nhúng khóa. Không nạp bản này lên board. Wokwi đang thử giao thức REST. MQTT TLS đã có bộ kiểm thử riêng của Day 35.

Xem **Bãi đỗ xe** và **Thiết bị IoT**. Đổi khoảng cách slot1 từ 100 cm xuống 10 cm rồi đưa về 100 cm. Theo dõi trạng thái qua Serial Monitor và Backend. Khi dừng mô phỏng, sau 15 giây không có heartbeat, Backend coi thiết bị đã mất kết nối. Trang chẩn đoán mô phỏng dùng http://127.0.0.1:18351/occupancy khi Wokwi đang chạy. Không chạy song song hai mô phỏng trên cùng tài khoản thiết bị.

Dừng môi trường thử sau khi đóng app và simulator bằng lệnh dưới đây. Dữ liệu được giữ trong volume.

```powershell
docker compose -p parking-ui35 --project-directory . --env-file .runtime/iot.env -f infra/iot/staging.yaml -f infra/iot/desktop.yaml -f infra/iot/broker.yaml stop
```

## Kết quả kiểm thử Day 35.1

- Wokwi CLI lint ban đầu lỗi tên chân VCC ở hai đầu RFID. Sửa thành 3.3V, lint và đối chiếu GPIO đạt. CLI mô phỏng và slots.yaml bị chặn do thiếu WOKWI_CLI_TOKEN. Chạy thành công qua VS Code Wokwi Simulator. Cổng chẩn đoán đổi từ 8180 sang 18351 do trùng cổng.
- Biên dịch và ghép firmware từ sketch hiện tại thành công. Bản REST nối parking-ui35 chiếm 889657 byte flash và 46860 byte RAM tĩnh. Còn cảnh báo thư viện LCD cho AVR.
- Wokwi hai đầu đọc RC522 v2.0. S2 từ 100 xuống 10 cm rồi về 100 cm. PostgreSQL ghi FREE → OCCUPIED → FREE. Khởi động lại tạo bootId mới, backend nhận heartbeat HTTP 200. Trang chẩn đoán báo ONLINE.
- Blue Card 01020304 bị từ chối UNKNOWN_CARD trước khi đăng ký. Đã tạo người dùng thử wokwi351, cấp thẻ và gia hạn qua mock. Không thu tiền thật. TAP bên trái trả ENTRY_ALLOWED, bên phải EXIT_ALLOWED. Hai bản ghi khớp cùng session_id, một phiên CLOSED, exit_at sau entry_at. Hai cổng báo CLOSED sau lượt ra. Chưa có bằng chứng lần quét lặp tới server từ Wokwi. Đây là lượt RFID thông thường, chưa xác nhận booking bằng cảm biến hướng.
- Desktop 1.0.1-preview.35.1 đóng gói x64 bằng electron-builder.preview.yml. Build với tham số cấu hình trực tiếp ban đầu thất bại, chuyển sang tệp cấu hình riêng. Đã chạy win-unpacked/MainSmartParking.exe qua Playwright. Hai ca cấu hình máy chủ và guidance đạt. Hai ca riêng của wokwi-live.spec.ts đạt với S2 có xe và Blue Card đã đóng. Ảnh monitor.png, rfid.png cùng SHA256SUMS.txt nằm trong desktop/release/day35.1. Chưa thử cài/gỡ NSIS hay khởi chạy wrapper Portable trên Windows sạch.
- Cần VPS, DNS, TLS và quyền triển khai để thử từ xa. Cần bo thật, nguồn servo và cảm biến hướng để nghiệm thu cơ điện. Chưa kiểm thử luồng MQTT từ Wokwi, chưa ký số và chưa triển khai production.
