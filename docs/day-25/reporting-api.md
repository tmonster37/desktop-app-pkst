# API phí và báo cáo

Mọi đường dẫn dưới `/api/v1/admin`; Spring Security yêu cầu ADMIN, thay đổi yêu cầu CSRF.

| Method | Route | Mục đích |
|---|---|---|
| POST | /parking/tariffs | lotId, vehicleType, effectiveAt, rateVnd, unitMinutes, graceMinutes, capVnd, reason |
| POST | /parking/sessions/{id}/fee | Tính phí một lần, body vehicleType |
| GET | /parking/sessions/{id}/fee | Đọc snapshot và phiếu thu nếu có |
| POST | /parking/sessions/{id}/cash | Ghi nhận tiền đã nhận, body reason |
| GET | /reports/parking?from=YYYY-MM-DD&to=YYYY-MM-DD | Báo cáo ngày Việt Nam, tối đa 93 ngày, to bao gồm ngày cuối |

Web Báo cáo có lọc ngày, CSV và tra cứu/thu theo UUID phiên. Báo cáo tổng hợp entry, exit, booking mới, tiền mặt đã ghi nhận, thời lượng trung bình theo ngày ra và số phiên OPEN hiện tại. Khoản phí chưa thu, mock/mock renewals, sandbox và PayOS gia hạn không vào doanh thu tiền mặt. Chưa có lịch sử occupancy, doanh thu provider, phân bổ theo site hoặc giao diện thu phí mới trên Desktop.
