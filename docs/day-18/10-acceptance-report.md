# Nghiệm thu Day 18

**PARTIALLY COMPLETED.** PASS áp dụng theo phạm vi một bãi và luồng REST/WebSocket đã kiểm. AC18-08 áp dụng stream cố định, không có subscription động. AC18-23 là đánh giá tương thích, Web vẫn polling. AC18-12 kiểm fallback khi endpoint không có trong fixture.

| ID | Trạng thái | Tiêu chí |
| --- | --- | --- |
| AC18-01 | PASS | WebSocket backend hoạt động trong môi trường kiểm thử. |
| AC18-02 | PASS | WebSocket có xác thực và phân quyền. |
| AC18-03 | PASS | Desktop WebSocket Client kết nối được. |
| AC18-04 | PASS | Parking Monitor nhận dữ liệu realtime thực tế. |
| AC18-05 | NOT TESTED | Dashboard đồng bộ khi dữ liệu thay đổi. |
| AC18-06 | BLOCKED | Parking Session đồng bộ theo event. |
| AC18-07 | NOT TESTED | Không duplicate connection. |
| AC18-08 | PASS | Không duplicate subscription. |
| AC18-09 | NOT TESTED | Có cơ chế deduplicate event. |
| AC18-10 | NOT TESTED | Có cơ chế xử lý dữ liệu sai thứ tự. |
| AC18-11 | NOT TESTED | Automatic reconnect hoạt động. |
| AC18-12 | PASS | Polling fallback hoạt động. |
| AC18-13 | NOT TESTED | Có snapshot reconciliation sau reconnect. |
| AC18-14 | PASS | Logout cleanup hoạt động. |
| AC18-15 | PASS | Không làm suy yếu Authentication và Authorization. |
| AC18-16 | PASS | Không gây regression cho Day 17. |
| AC18-17 | PASS | Backend và Desktop build thành công trong môi trường hỗ trợ. |
| AC18-18 | PASS | Có test results thực tế. |
| AC18-19 | PASS | Có tài liệu Event Contract. |
| AC18-20 | PASS | Có kế hoạch Day 19. |
| AC18-21 | NOT TESTED | Không có secret trong source code hoặc log mới. |
| AC18-22 | PASS | Không giả lập dữ liệu realtime trong môi trường vận hành. |
| AC18-23 | PASS | Web compatibility được đánh giá. |
| AC18-24 | NOT TESTED | Device Monitoring phản ánh đúng khả năng backend hiện tại. |
| AC18-25 | PASS | Không tự động điều khiển barrier từ event nhận được. |

[Xem bằng chứng](09-test-results.md) và [backlog](backlog.md).
