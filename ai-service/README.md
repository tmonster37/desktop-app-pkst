# Thử đối chiếu biển số bằng một camera

Bản cục bộ sử dụng Docker Desktop, Java 21, PowerShell 7 và môi trường có sẵn tại D:\desktop app\plate-lab (đổi bằng PLATE_LAB). Cần thư mục vn chứa model Full và function của cnmeow/VNPlateRec 60d01ec, v5 là YOLOv5 v6.2, .venv có PyTorch CPU và OpenCV. Không đóng gói model hay cấp quyền phân phối. Chỉ chạy mã và model từ nguồn đã kiểm tra.

## Thao tác trên máy đã cài đặt

1. Mở Docker Desktop. Dừng bản xem thử cũ chiếm cổng 18300. Mở START-PLATE-IMAGES.cmd để dùng ảnh hoặc START-PLATE-AI.cmd để dùng webcam. Chỉ chạy một bản. Chế độ webcam dùng PLATE_CAMERA mặc định 0, đọc khung mới sau yêu cầu. Camera hoạt động trong suốt phiên, ảnh ở RAM và không ghi ra đĩa. Chỉ quét một xe mỗi lần.
2. Nhấn Y rồi Enter để sao chép mật khẩu thử nghiệm. Mở Đăng nhập, nhập tên quản trị hiện trên cửa sổ lệnh, dán mật khẩu. Chọn Xe vào / ra. Tên tài khoản và mật khẩu lấy từ .runtime/iot.env. Hãy xóa lịch sử clipboard sau khi thử nếu đã bật đồng bộ clipboard.
3. Mở thư mục firmware/wokwi bằng VS Code. Chạy Wokwi: Start Simulator và chờ ESP32 ONLINE. Chỉ dùng firmware local trỏ host.wokwi.internal cổng 18300. Không công khai binary có khóa thiết bị. Nếu mô phỏng chạy chậm, kiểm tra heartbeat trước khi quét.
4. Thẻ Blue Card 01020304 đã được cấp và gia hạn bằng mock trong volume parking-plate-local. Quét bên trái khi ảnh A hoặc biển thật đã vào khung. Kiểm tra phiên OPEN và biển vào. Mở Lượt quét RFID để xem quyết định. Ở chế độ ảnh, chạy lệnh dưới đây từ thư mục gốc để đổi sang biển B, thử quét phải. Đổi lại A để thử ra đúng biển. Nếu không có sự kiện quét, bỏ Hold, nhả thẻ rồi thử lại hoặc khởi động lại mô phỏng.
5. Mở Chi tiết phiên để xem biển vào và ra. Khi bị từ chối, kiểm tra ảnh và đọc cảnh báo trước khi quét lại. Biển sai do OCR cũng bị từ chối. Không tự chỉnh dữ liệu để vượt kiểm tra. Đóng hẳn Electron để kết thúc tiến trình cục bộ. Dừng Wokwi và dừng riêng DB bằng lệnh cuối nếu cần.

~~~powershell
pwsh -File scripts/plate-image.ps1 B
pwsh -File scripts/plate-image.ps1 A
docker compose -p parking-plate-local --env-file .runtime/iot.env -f ai-service/db.yml stop
~~~

## Build và chẩn đoán

~~~powershell
Push-Location backend
.\mvnw.cmd package
Pop-Location
npm.cmd --prefix desktop run build
pwsh -File firmware/wokwi/build.ps1 -LocalBackend
pwsh -File scripts/plate-preview.ps1 -TestImages -CheckOnly
pwsh -File scripts/plate-preview.ps1 -CheckOnly
~~~

CheckOnly kiểm tra API và nguồn ảnh, không khởi chạy Electron. Nếu DB mới chưa có thẻ, tạo người dùng thử, gán Blue Card trong trang Thẻ RFID và gia hạn trong chế độ mock. Không dùng thiết bị hoặc dữ liệu vận hành.

## Chạy cùng stack Docker chính (`main-parking` cổng `3000`)

Dùng `START-DOCKER-PLATE-AI.cmd` (hoặc thêm `-TestImages` để mô phỏng bằng ảnh thử). Script tự khởi động worker AI trên `127.0.0.1:18357` đồng bộ `PARKING_PLATE_TOKEN` từ `.env`, kết nối backend container thông qua `PARKING_PLATE_URL=http://host.docker.internal:18357/scan` và mở Desktop trỏ `http://localhost:3000`. Khi thử Wokwi với stack Docker chính, cấu hình Wokwi trỏ `host.wokwi.internal:3000` (khác cổng `18300` của bản preview riêng) và khớp `DEVICE_KEY` trong `.env`.

## Giới hạn

Backend chạy trên máy Windows cùng dịch vụ AI tại 127.0.0.1:18357. Chỉ bật trong launcher riêng. Trình cài Desktop cũ và môi trường từ xa không tự nhận thay đổi. Phần mềm lưu chuỗi biển trong DB, không lưu ảnh. Khi vào ghi lại biển của phiên, chưa đối chiếu danh sách xe đăng ký trước. Khi ra yêu cầu khớp tuyệt đối sau chuẩn hóa. Luồng thông thường ghi nhận theo quyết định RFID. Luồng có booking chờ xác nhận đi qua. Cả hai đều chưa chứng minh xe vật lý di chuyển. Chưa đánh giá độ chính xác ngoài thực địa, chống giả ảnh hoặc tải nhiều xe. Không sử dụng để vận hành cổng thật.
