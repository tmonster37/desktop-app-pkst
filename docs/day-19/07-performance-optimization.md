# Tối ưu và quản lý tài nguyên

Tách Dashboard, Parking và các nhóm Management/Operations theo route. Giữ login eager, Suspense ở vùng nội dung để shell vẫn dùng được trong lúc tải chunk. JS initial 2.215.684 → 958.822 byte, giảm khoảng 56,7%. Tổng raw assets 2.215.684 → 2.243.166 byte, tăng khoảng 1,2%. Đây là kết quả kích thước build, chưa phải số đo thời gian khởi động hoặc bộ nhớ.

IPC/preload subscription trả cleanup. WebSocket Main hủy retry/watchdog và đóng socket khi auth reset. REST xử lý AbortController; cache theo tài khoản và cancel khi logout. Một vòng E2E điều hướng/đổi phiên/đóng cửa sổ giúp phát hiện regression chức năng. Chưa có soak đủ dài để kết luận về memory leak.
