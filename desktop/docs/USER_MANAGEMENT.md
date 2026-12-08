# Day 10 — Quản lý người dùng

Màn `/users` dành ADMIN. `GET /api/v1/admin/users` trả các tài khoản USER, hỗ trợ search, status và paging. `POST /api/v1/admin/users` tạo USER với mật khẩu ban đầu; `PATCH /api/v1/admin/users/{id}` sửa họ tên, điện thoại và ACTIVE/DISABLED. Backend không cho tạo ADMIN hoặc đổi role qua API này.

Form kiểm username 3–50 ký tự, mật khẩu 10–72 byte UTF-8, tên tối đa 100 và điện thoại tối đa 20 ký tự; backend vẫn là nguồn xác thực. Mật khẩu chỉ nhập khi tạo và được xóa khỏi state khi đóng form hoặc lưu xong. Không hiển thị password hash/token.
