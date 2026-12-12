# Log và chẩn đoán

Main ghi log về `userData/logs/app.log`. Rotation mặc định 1 MiB, tối đa ba file cũ. Logger redact nhóm password, authorization, token, cookie và CSRF header. Dùng mã sự kiện, timestamp và thông tin phiên bản để đối chiếu. Trước khi chia sẻ log, rà dữ liệu cá nhân và chỉ gửi phần cần thiết. Chưa cấu hình crash reporting bên ngoài hoặc kiểm dump production.
