# Spring WebSocket

Endpoint raw WebSocket dùng starter do Spring Boot quản lý. Dùng phiên servlet hiện tại và default same-origin của Spring cho browser. Electron gửi cookie từ Main. Session hết hiệu lực bị đóng mã 1008 qua kiểm tra định kỳ. Tối đa 32 socket, một socket mỗi phiên server. Inbound application message bị từ chối và giới hạn 1 KiB. Một async send đang chờ mỗi socket, timeout hai giây. Nginx có location Upgrade riêng; WSS production và ingress TLS chưa nghiệm thu.

DeviceController chỉ xếp tín hiệu khi heartbeat trả accepted sau lời gọi service transaction. Tín hiệu gộp trong cửa sổ 1 giây, heartbeat ứng dụng tối đa khoảng 15 giây khi yên tĩnh. Không có command, topic tự chọn hoặc payload ADMIN. Vô hiệu tài khoản/đổi mật khẩu tiếp tục theo REST RequestGuard. Rà soát revocation tức thì riêng cho disable không qua REST tồn tại trong backlog.
