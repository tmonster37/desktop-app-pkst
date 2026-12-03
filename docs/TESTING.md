# Kiểm thử

| Phạm vi | Lệnh hoặc quy trình | Ca chính |
| --- | --- | --- |
| API contract (offline, gốc repo) | `python scripts/check_contract.py` | Đối chiếu route controller, schema refs, migration |
| Backend (trong backend, Java 21) | `mvnw.cmd test` trên Windows hoặc `./mvnw test` trên hệ tương thích | IntegrationTest dùng PostgreSQL nhúng, auth, phân quyền, thiết bị, phiên, thanh toán. Có PaymentModeTest và PayosSignatureTest |
| Web (trong frontend) | `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run test:e2e` | Playwright cần stack local có cấu hình dev/mock và dữ liệu kiểm thử cô lập. Xem playwright.config.ts và parking.spec.ts |
| Desktop (trong desktop) | `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run dev` | TypeScript, build 3 process, quan sát cửa sổ Windows và kiểm thử IPC khi thay đổi. Dùng `npm.cmd run build:win` cho kiểm tra installer |
| ESP32 | Chạy host C++ cho hai file `firmware/test/*_test.cpp`; Verify/Upload bằng cấu hình Arduino trong README | Parse giao thức, trạng thái access controller, sau đó thử USB, Wi-Fi, RFID IN/OUT, cảm biến, mất mạng và servo trên mô hình |

## Bằng chứng

- Day 02 (04-12-2026) chạy `npm.cmd run build` thành công. `npm.cmd run lint` thoát 0, có cảnh báo định dạng CRLF trong các file sẵn có.
- Smoke test Electron Windows với bundle local qua `electron scripts/smoke.mjs` thành công. Đã xác minh cửa sổ hiển thị và tải HTML local, tên ứng dụng, kích thước tối thiểu, các thiết lập bảo mật, IPC trả phiên bản, chặn popup và điều hướng ngoài.

- Phiên tài liệu: Desktop build exit 0. Typecheck node/web và build main/preload/renderer hoàn tất. npm cảnh báo cấu hình mirror cũ.
- Phiên tài liệu: check_contract exit 1 vì thiếu POST /renewal-orders/{id}/simulate-payment trong OpenAPI. Tài liệu API đã kê route từ controller. Generator và OpenAPI hiện là việc theo dõi riêng.
- Day 01 (03-12-2026): Docker Compose khởi động bốn service, DB healthy, Web 200, đăng nhập admin và 9 nhóm API smoke trả 200. Kiểm tra HTTP thành công chỉ xác nhận các request đã chạy.
- Sau khi đổi khóa local, backend được tạo lại và CSRF endpoint trả 200. Kết quả này chưa xác minh ESP32.

## Chưa kiểm thử trong phiên tài liệu

Chưa chạy Maven suite, Playwright, installer Windows, payOS live, host C++ hoặc build/upload ESP32. Chưa kiểm tra trực quan đầy đủ Web, xác nhận Wi-Fi mới hoặc nạp OTA mới trên mô hình. Thông tin linh kiện và GPIO lấy từ sketch/README. Không ghi kết quả mô phỏng thành kết quả phần cứng.
