# Parking Session — Day 24

Backend hiện dùng OPEN, CLOSED và VOIDED. DeviceService hiện tạo/đóng phiên trong transaction của quyết định RFID và đồng bộ theo lock bãi. Partial unique OPEN giữ tối đa một phiên theo thẻ/owner. Chưa có khóa ngoại booking/session hoặc slot/session. V2 xác minh closure fields trên dữ liệu ghi mới. Khi triển khai booking check-in, cần xác nhận định danh thẻ, quyền owner, slot thực tế, cửa sổ đến và kết quả passage trước khi coi quy trình vào/ra hoàn tất.
