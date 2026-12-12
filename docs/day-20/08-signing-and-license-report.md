# Ký số và quyền phân phối

Build nội bộ đặt `CSC_IDENTITY_AUTO_DISCOVERY=false`. Dùng `Get-AuthenticodeSignature` để ghi trạng thái từng PE thay vì suy ra từ việc build thành công. Bản unsigned có thể gặp cảnh báo publisher hoặc reputation trên Windows. Không yêu cầu thay đổi Windows Defender hoặc SmartScreen.

README ghi nguồn gốc mã Web/Backend/Firmware và chưa xác nhận quyền phân phối rộng. Không có hồ sơ chứng chỉ production trong worktree. Rà giấy phép repo gốc, dependencies, icon và thông báo bên thứ ba trước khi public. Giữ lại các file license upstream trong runtime Electron.
