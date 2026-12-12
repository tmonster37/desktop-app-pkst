# Thanh toán phí gửi xe

Admin tính phí trước, đối soát tiền mặt đã nhận và gửi lý do. Backend lấy số tiền từ snapshot và khóa phiên trong transaction. Phiếu thu unique theo session, gửi lại trả cùng receipt ID, ghi audit một lần. Phiên đã thay đổi và phí 0 không tạo phiếu thu. Phiếu thu mới tạo event `payment.completed` sau commit.

Phí gửi xe và gia hạn RFID dùng bảng và hợp đồng riêng. Giữ nguyên logic bên nhận webhook PayOS và đối soát gia hạn. Ngày này không tạo giao dịch provider thực, không thêm lưu thông tin thẻ, chưa tích hợp sandbox provider cho phí theo phiên, hoàn tiền hoặc bàn giao quỹ.
