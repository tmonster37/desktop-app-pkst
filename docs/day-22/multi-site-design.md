# Multi-site — PROPOSED

Site → Lot → Zone → Slot. Membership liên kết user và site với quyền vận hành. REST lấy site scope từ đối tượng và membership. Uniqueness slot theo zone/lot, device code theo mô hình định danh được xác thực. Kế hoạch migration thêm các FK nullable, tạo một site legacy dựa vào dữ liệu đã kiểm tra, backfill từng nhóm, đối soát và kiểm quyền rồi mới bắt buộc FK. Giữ thiết bị và Desktop hiện tại dùng cấu hình bãi mặc định trong giai đoạn chuyển tiếp.
