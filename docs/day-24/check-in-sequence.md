# Check-in hiện có

ESP32 gửi eventId, bootId, gate IN và UID qua Device REST. Backend xác thực device, kiểm replay, khóa bãi, kiểm owner/thẻ, phiên hiện hành và sức chứa, ghi access event và phiên OPEN nếu được phép. Không dùng booking để quyết định. Xác nhận xe thực sự đi qua cần hợp đồng passage riêng và đối soát khi timeout.
