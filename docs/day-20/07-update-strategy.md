# Chiến lược cập nhật

Bỏ feed placeholder khỏi cấu hình Builder. Day 20 phát hành ứng viên qua checksum và kiểm tra thủ công. Workflow CI chỉ upload artifact build nội bộ khi qua audit, không tạo GitHub Release. Kênh update chính thức cần HTTPS, phiên bản đã xác nhận, signing/trust, duyệt phát hành, kiểm upgrade và đường rollback. Không khởi tạo polling auto-updater khi chưa có feed được cấp quyền.
