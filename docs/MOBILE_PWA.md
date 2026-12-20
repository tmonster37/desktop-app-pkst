# MAIN Parking trên điện thoại

Nếu cần file cài Android, xem [đóng gói APK bằng Bubblewrap](ANDROID_TWA.md).

PWA dùng các màn hình responsive của Next.js, gồm đăng nhập, theo dõi bãi xe, đặt chỗ, thẻ RFID và lịch sử gửi xe. Trình duyệt gọi `/api/v1` cùng origin, dùng cookie phiên và CSRF theo [kiến trúc hiện tại](ARCHITECTURE.md#7-luồng-đăng-nhập-vai-trò-và-phân-quyền).

## Cài lên màn hình chính

1. Mở [MAIN Parking trên Render](https://main-parking-web.onrender.com) bằng trình duyệt trên điện thoại.
2. Trên Android, mở menu **⋮** của Chrome, chọn **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính**, rồi xác nhận **Cài đặt** nếu được hỏi. [Hướng dẫn Chrome trên Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid).
3. Trên iPhone, trong Safari chọn **Chia sẻ → Thêm vào MH chính**. Bật **Mở dưới dạng ứng dụng web** nếu tùy chọn này xuất hiện, rồi bấm **Thêm**. [Hướng dẫn Safari trên iPhone](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios).
4. Mở **MAIN Parking** từ màn hình chính và đăng nhập.

## Mất kết nối và kiểm thử

Sau lần mở trực tuyến và kích hoạt service worker, điều hướng hoặc tải lại khi mất kết nối sẽ hiển thị trang **Không thể kết nối**. Bấm **Thử lại** khi mạng đã phục hồi. Cache Storage của PWA chỉ chứa [trang mất kết nối](../frontend/public/offline.html). Đặt chỗ, thanh toán và dữ liệu tài khoản cần kết nối tới máy chủ.

Chạy `npm run build` rồi `npm run start` trong `frontend/` để thử trên localhost. Kiểm tra bằng `npm run test:e2e -- pwa.spec.ts` khi Web đang nghe ở cổng `3000`. Đặt `E2E_BASE_URL=https://main-parking-web.onrender.com` để chạy cùng ca kiểm thử trên Render. Sau đó kiểm tra thao tác cài, mở ứng dụng, đăng nhập và đặt chỗ trên Chrome Android và Safari iPhone qua cùng URL HTTPS.
