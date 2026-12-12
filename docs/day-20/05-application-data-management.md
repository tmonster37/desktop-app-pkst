# Dữ liệu người dùng

Electron dùng thư mục `userData` dưới AppData theo tên ứng dụng. Có `server-settings.json`, `native-preferences.json`, dữ liệu Chromium và `logs/app.log`. File cấu hình máy chủ chỉ có origin và timeout. Cookie nghiệp vụ nằm trong partition in-memory Main, password không được lưu. Reset URL không ảnh hưởng record PostgreSQL hoặc config tính năng khác. NSIS khai báo giữ appData sau uninstall. Cần kiểm hành vi đó trong ca Windows sạch. CSV xuất theo đường người dùng chọn.
