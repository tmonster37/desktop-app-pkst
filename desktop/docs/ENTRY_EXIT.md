# Day 10 — Xe vào/ra

Màn `/parking-sessions` dùng hai nguồn riêng: `GET /api/v1/parking/sessions` cho phiên gửi xe (USER thấy phiên của mình) và `GET /api/v1/admin/access-events` cho lượt quét (ADMIN). Nguồn: [controller](../../backend/src/main/java/vn/parking/common/WebController.java), [query](../../backend/src/main/java/vn/parking/common/QueryService.java), [UI](../src/renderer/src/pages/ManagementPages.tsx).

Có trạng thái loading/empty/error, làm mới, phân trang 20 bản ghi, chi tiết modal, lọc trạng thái phiên/ID thẻ hoặc hướng quét/UID/quyết định, khoảng ngày theo Asia/Ho_Chi_Minh. Backend chưa hỗ trợ tìm kiếm UID tự do trên phiên; không gộp denied scan thành lượt xe vào thành công. Nút hiệu chỉnh phiên ADMIN chưa có trong Day 10.
