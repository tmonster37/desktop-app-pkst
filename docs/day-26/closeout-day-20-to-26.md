# Đóng các hạng mục Day 20–26 trước Day 27

## Booking và xác nhận passage

Flyway V5 thêm bản ghi ý định vào bãi gắn với device, boot, event, thẻ và booking. Phiên có FK tới booking và slot, unique booking/session và partial unique cho slot OPEN. Giữ V1–V4 và các session cũ không có booking.

Hai API pilot dưới `/api/v1/device` dùng `X-Device-Id` và `X-Device-Key`:

| API | Dữ liệu | Kết quả |
| --- | --- | --- |
| POST /booking-entry-intents | eventId UUID v4, bootId, cardUid | Kiểm thẻ, chủ booking, giờ booking, sức chứa và sensor snapshot. Trả WAITING_FOR_PASSAGE, intentId và hạn tối đa 30 giây. Không tạo OPEN |
| POST /booking-entry-passages | intentId, bootId | Xác thực cùng thiết bị và boot. Trong transaction tạo OPEN, liên kết booking/slot, chuyển CHECKED_IN, lưu audit và phát event sau commit |

Cùng eventId hoặc ACK được gửi lại trả tham chiếu cũ. Intent hết hạn không tạo phiên, ACK muộn trả 409. Trong lúc còn intent, legacy IN của chủ thẻ và hủy lịch bị chặn. Booking đã hủy không giữ sức chứa. Khi phiên đã link đóng bằng OUT hợp lệ hoặc hiệu chỉnh CLOSE, booking chuyển COMPLETED. Hiệu chỉnh REOPEN/VOID của phiên booking cần quy trình đối soát. OUT hiện giữ contract legacy, chưa xác nhận physical exit riêng.

Khóa theo thứ tự lot → device → user → card → booking. Intents là reservation ngắn trong DB. Mất ACK hoặc cần sửa phiên sau khi xe đã đi qua phải đối soát thủ công. Responses của API pilot không chứa lệnh điều khiển barrier.

## Thiết bị và tương thích

Firmware hiện tại dùng một IR chống vướng cho mỗi cổng. Tín hiệu bị chắn rồi thông lại chưa đủ xác định xe đi đúng hướng. Giữ firmware vật lý ở contract hiện hành. Cần một bộ phát passage đáng tin cậy hoặc bố trí sensor định hướng đã kiểm tra trước khi bật pilot. Phần kiểm thử trong repo mô phỏng request của thiết bị, không xác nhận chuyển động của barrier thật.

Web hiển thị CHECKED_IN và COMPLETED. Desktop source mới có danh sách booking trong Xe vào/ra, báo cáo tiền mặt theo ngày, CSV và xác nhận admin đã thực thu trước khi ghi phiếu. Các thao tác qua IPC schema/allowlist, quyền do backend xác thực. App mới dùng kênh operations qua Main, lọc invalidation booking/session/payment, REST fallback và giữ kênh parking cũ. EXE Windows 1.0.0 đã phát hành nội bộ vẫn dùng kênh parking.

## Điều kiện còn mở

| Mốc | Phần chưa nghiệm thu |
| --- | --- |
| Day 20–20.1 | Code signing, quyền phân phối, Windows sạch install/upgrade/uninstall, High trong chuỗi build Electron Builder. Bản hiện có dùng nội bộ |
| Day 21–22 | Đối soát dữ liệu legacy ngoài test, backup/restore với dữ liệu vận hành và benchmark đại diện |
| Day 23–24 | Passage vật lý đúng hướng tại cổng vào/ra, retry khi mất tín hiệu và đối soát trên thiết bị thật. API đóng phiên theo OUT vẫn tương thích legacy |
| Day 25 | Gateway sandbox cho phí theo phiên, hoàn tiền, biểu giá vận hành và lịch sử occupancy |
| Day 26 | WSS giữa máy khác, site scope và fan-out nhiều instance |

Không có chuyển sang Day 27, triển khai production, gọi thanh toán thật hoặc điều khiển barrier thật trong lượt này.

## Bằng chứng kiểm thử

- Backend: 42/42 trên PostgreSQL test, gồm upgrade V1 → V5, RFID hợp lệ, không mở phiên trước passage, ACK trùng, sai boot, ACK muộn, chặn hủy khi intent đang hiệu lực và hoàn tất booking khi checkout. Lần đầu suite phát hiện booking đã hủy vẫn có thể giữ sức chứa khi đồng hồ lùi. Đã sửa bộ đếm chỉ xét booking còn CONFIRMED và chạy lại.
- Đóng gói backend: mvnw.cmd -o -DskipTests package đạt. Lần trước Spring Boot Maven không thể thay JAR khi tiến trình dùng file đó còn chạy. Đã tách thời điểm đóng gói và chạy thử.
- Firmware host: g++ C++17 với header của sketch chạy qua deadline, retry, correlation, open-once, boot, denial, presence và wrap. Đây là kiểm thử logic host.
- Desktop npm audit: production 0 cảnh báo, full audit 1 High và 11 Moderate. Cổng kiểm toán vẫn giữ nguyên.

- Smoke HTTP TCP và PostgreSQL 16 Docker độc lập: heartbeat mô phỏng → quét RFID giữ intent và 0 phiên → ACK tạo đúng 1 phiên OPEN gắn slot/booking → ACK lặp trả cùng session → legacy OUT kết thúc COMPLETED:CLOSED. Exit 0.
- Playwright tích hợp: Desktop 5/5, gồm Electron mới nhận booking qua operations WebSocket trước mốc polling, đọc báo cáo thu và EXE 1.0.0. Web 6/6 trên backend V5.
- Desktop regression: fixture 9/9, API 12/12, unit 32/32, lint và production build exit 0. Web production build đã chạy trước lượt Playwright.
