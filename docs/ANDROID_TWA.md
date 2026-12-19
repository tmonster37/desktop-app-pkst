# MAIN Parking APK với Bubblewrap

Trusted Web Activity (TWA) mở PWA của MAIN Parking trên Android. Web và APK dùng chung origin, màn hình và `/api/v1`. Tên miền, mã gói Android và chứng chỉ ký xác định ứng dụng nào được mở Web ở chế độ toàn màn hình. [Hướng dẫn TWA của Chrome](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/).

## Chuẩn bị địa chỉ Web

Triển khai bản Web có PWA cùng backend tại một origin HTTPS ổn định. Chứng chỉ phải hợp lệ trên Android. Trên điện thoại, mở trang Web và thử đăng nhập. Trên máy build, kiểm tra `/manifest.webmanifest` trả về manifest MAIN Smart Parking. Dùng cùng origin trong cấu hình `PUBLIC_URL` của backend nếu môi trường bật realtime qua WebSocket.

## Build APK trên Windows

Chạy từ thư mục gốc và thay `https://<ten-mien-cua-ban>` bằng origin đã triển khai.

```powershell
.\scripts\build-android.ps1 -WebOrigin 'https://<ten-mien-cua-ban>'
```

Bubblewrap có thể yêu cầu cài JDK 17 và Android SDK ở lần chạy đầu. Chọn mã gói Android và nhập mật khẩu ký khi CLI yêu cầu. Dự án được tạo trong `.runtime/android-twa/`. APK ký có tên `app-release-signed.apk`. Giữ keystore và mật khẩu ngoài Git. Dùng cùng mã gói và khóa ký khi cập nhật APK đã phát hành. [Tài liệu CLI Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap/tree/main/packages/cli).

## Xác minh tên miền và cài thử

1. Trong `.runtime/android-twa/`, xem `signingKey` trong `twa-manifest.json`. Dùng `keytool -list -v -keystore '<duong-dan-keystore>' -alias '<alias>'` để lấy SHA-256 của chứng chỉ ký APK.
2. Đăng ký dấu vân tay và sinh Digital Asset Links trong cùng thư mục.

   ```powershell
   npx.cmd --yes --package=@bubblewrap/cli@1.28.1 -- bubblewrap fingerprint add '<SHA-256>' --output=assetlinks.json
   ```

3. Phục vụ tệp đã sinh tại `https://<ten-mien-cua-ban>/.well-known/assetlinks.json` với HTTP 200, `Content-Type: application/json` và không chuyển hướng. Với bản triển khai Next.js của dự án, có thể đặt tệp tại `frontend/public/.well-known/assetlinks.json` trước khi build và triển khai Web. Nếu phân phối qua Google Play, thêm SHA-256 của **App signing key** trong Play Console. [Yêu cầu Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks).
4. Cài và mở APK trên Android. Kiểm tra ứng dụng mở toàn màn hình, đăng nhập, xem trạng thái bãi xe, đặt chỗ và phục hồi kết nối. Nếu thấy thanh địa chỉ Chrome, kiểm tra origin, mã gói, HTTP 200 và SHA-256 của APK đang cài. [Xác minh TWA](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/#validate-the-association).
