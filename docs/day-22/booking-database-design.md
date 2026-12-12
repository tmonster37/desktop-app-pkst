# Booking — PROPOSED

Booking chứa id, customer, vehicle, lot/site, tùy chọn slot, start/end, expiresAt, state, timestamps và thông tin hủy. Dùng timestamptz với khoảng nửa mở [start,end). Nếu gán slot, chọn exclusion constraint GiST theo slot và giao cắt thời gian cho trạng thái giữ chỗ. Nếu giữ capacity, khóa record capacity theo lot hoặc bucket trong transaction rồi kiểm chồng lấn. Không dùng unique trên start để chặn giao cắt. Đối chiếu PENDING, CONFIRMED, CHECKED_IN, COMPLETED, CANCELLED, EXPIRED với quy tắc Day 23.
