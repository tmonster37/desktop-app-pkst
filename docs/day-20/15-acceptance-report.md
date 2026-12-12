# Nghiệm thu Day 20

**PARTIALLY COMPLETED. Phát hành chính thức chưa sẵn sàng.**

| ID | Tiêu chí | Trạng thái | Bằng chứng hoặc giới hạn |
|---|---|---|---|
| AC20-01 | Day 18–19 đã được xác minh. | FAIL | Suite fixture xác minh lại lỗi stale trên Day 19. |
| AC20-02 | Release blockers đã được phân loại. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-03 | Application metadata hợp lệ. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-04 | Product Name nhất quán. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-05 | Application version hợp lệ. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-06 | Application icon hợp lệ. | PASS | Builder dùng icon ICO của dự án và tạo PE. |
| AC20-07 | Production configuration hoạt động. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-08 | Server URL có thể cấu hình. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-09 | Không gửi token server cũ sang server mới. | PASS | Đổi cấu hình yêu cầu phiên chưa đăng nhập, đóng socket, xóa cookie và thoát tiến trình. |
| AC20-10 | Electron packaging configuration hợp lệ. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-11 | Desktop production build thành công. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-12 | Windows installer được tạo thực tế. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-13 | Portable artifact được tạo nếu thuộc phạm vi hỗ trợ. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-14 | Installer có checksum SHA-256. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-15 | Packaged application khởi động được. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-16 | Login hoạt động trong packaged application. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-17 | Backend API integration không bị regression. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-18 | WebSocket không bị regression. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-19 | Network recovery không bị regression. | NOT TESTED | Ca recovery fixture timeout sau lỗi baseline; xem test results. |
| AC20-20 | Production logging không chứa secret. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-21 | Electron security không bị suy yếu. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-22 | Không chứa secret trong packaged resources. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-23 | Application settings được lưu phù hợp. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-24 | Application lifecycle cleanup hoạt động. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-25 | Installation test đã thực hiện hoặc có blocker rõ ràng. | BLOCKED | Thiếu Windows sạch để cài mới. |
| AC20-26 | Upgrade test đã thực hiện hoặc có giới hạn rõ ràng. | NOT TESTED | Cần một cài đặt phiên bản trước và bộ dữ liệu thử. |
| AC20-27 | Uninstall test đã thực hiện hoặc có blocker rõ ràng. | BLOCKED | Thiếu Windows sạch để kiểm tra gỡ cài đặt. |
| AC20-28 | Cross-machine connectivity được kiểm thử hoặc ghi NOT TESTED. | NOT TESTED | Kiểm thử hiện tại dùng loopback. |
| AC20-29 | Code signing status được xác định. | PASS | Authenticode NotSigned trên cả hai EXE. |
| AC20-30 | License compliance được đánh giá. | PASS | Đã đánh giá. Quyền phân phối và notice còn chờ xác nhận. |
| AC20-31 | GitHub Actions build workflow được chuẩn bị. | PASS | Có workflow manual, chưa chạy trên GitHub. |
| AC20-32 | Release Notes được tạo. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-33 | User Manual được tạo. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-34 | Troubleshooting Guide được tạo. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-35 | Không có P0 chưa xử lý ảnh hưởng bản release. | NOT TESTED | Chưa đủ bằng chứng cho môi trường Windows sạch. |
| AC20-36 | Không có P1 chặn nghiệp vụ chính chưa xử lý. | FAIL | Advisory High của tooling và bộ fixture còn lỗi. |
| AC20-37 | Không làm mất dữ liệu. | PASS | Chỉ ghi dữ liệu riêng trong môi trường test. Hành vi nâng cấp và gỡ chưa được xác minh. |
| AC20-38 | Git diff không chứa secret. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-39 | Có Acceptance Report. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |
| AC20-40 | Có kế hoạch triển khai Day 21. | PASS | Xem bằng chứng và phạm vi trong báo cáo Day 20. |

[Kết quả chạy lệnh](14-test-results.md) · [Báo cáo tổng hợp](day-20-summary.md)

## Xác minh bổ sung Day 20.1

Các ca stale, polling, reconnect và fixture 9/9 đã qua khi chạy lại. Cảnh báo High của tooling và các điều kiện phân phối Windows vẫn mở. Bảng phía trên lưu kết quả tại thời điểm Day 20. [Kết quả Day 20.1](stabilization-test-results.md).
