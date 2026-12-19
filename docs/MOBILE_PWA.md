# MAIN Parking trên điện thoại

Nếu cần file cài Android, xem [đóng gói APK bằng Bubblewrap](ANDROID_TWA.md).

PWA dùng các màn hình responsive của Next.js, gồm đăng nhập, theo dõi bãi xe, đặt chỗ, thẻ RFID và lịch sử gửi xe. Trình duyệt gọi `/api/v1` cùng origin, dùng cookie phiên và CSRF theo [kiến trúc hiện tại](ARCHITECTURE.md#7-luồng-đăng-nhập-vai-trò-và-phân-quyền).

## Cài lên màn hình chính

1. Mở địa chỉ HTTPS của Web trên điện thoại. Với môi trường LAN, điện thoại cần truy cập được máy chủ và tin cậy chứng chỉ khớp địa chỉ đang mở. Cổng HTTP `3000` qua IP LAN dùng để mở Web thông thường.
2. Trên Android, mở menu Chrome và chọn **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính** tùy phiên bản. Trên iPhone, chọn **Chia sẻ → Thêm vào MH chính** trong Safari.
3. Mở **MAIN Parking** từ màn hình chính và đăng nhập nếu được yêu cầu. [Hướng dẫn cài PWA theo trình duyệt](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing).

## Mất kết nối và kiểm thử

Sau lần mở trực tuyến và kích hoạt service worker, điều hướng hoặc tải lại khi mất kết nối sẽ hiển thị trang **Không thể kết nối**. Bấm **Thử lại** khi mạng đã phục hồi. Cache Storage của PWA chỉ chứa [trang mất kết nối](../frontend/public/offline.html). Đặt chỗ, thanh toán và dữ liệu tài khoản cần kết nối tới máy chủ.

Chạy `npm run build` rồi `npm run start` trong `frontend/` để thử trên localhost. Kiểm tra bằng `npm run test:e2e -- pwa.spec.ts` khi Web đang nghe ở cổng `3000`. Có thể đặt `E2E_BASE_URL` tới bản build ở địa chỉ loopback khác. Sau đó kiểm tra thao tác cài, mở ứng dụng, đăng nhập và đặt chỗ trên Chrome Android và Safari iPhone qua cùng URL HTTPS.
