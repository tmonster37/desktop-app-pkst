# Toàn vẹn dữ liệu

- Giữ partial unique OPEN theo card và owner. Lock theo bãi ngăn oversubscription hiện tại. Slot không có relationship với phiên; concurrent assignment chưa áp dụng.
- V1 kiểm tra status, thứ tự entry/exit, loại closure. V2 chặn SQL UNKNOWN do trường bắt buộc bị NULL. Kiểm tra các hàng cũ bằng truy vấn ở [migration report](migration-report.md).
- Giữ unique receipt, idempotency order và khóa giao dịch. Plate, vehicle, booking range và device assignment đa site chưa có bảng; chưa thêm constraint cho đối tượng chưa được định nghĩa.
