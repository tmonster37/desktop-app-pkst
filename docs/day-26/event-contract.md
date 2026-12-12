# Hợp đồng sự kiện v1

Operations endpoint phát heartbeat theo contract v1 và batch dạng `{eventType:"operations.changed",schemaVersion:1,eventId,occurredAt,sequence,changes:[...]}`. sequence tăng theo tiến trình, có thể có khoảng trống. Client bỏ sequence cũ trong socket hiện tại và tải REST snapshot khi kết nối lại. Batch không mang ID tài nguyên, thông tin khách hay dữ liệu thanh toán.

| Change | Người nhận |
|---|---|
| booking.created, booking.confirmed, booking.cancelled, booking.expired | Owner và ADMIN |
| parking.session.created, parking.session.completed, parking.session.updated | Owner và ADMIN |
| payment.completed | Owner và ADMIN. Kiểm tra loại thanh toán qua REST |
| parking.slot.updated, device.status.updated | Phiên được xác thực trên hệ thống một bãi |

Topic scope theo site là việc sau. Gate và guidance không phát event khi chưa có nguồn có thẩm quyền.
