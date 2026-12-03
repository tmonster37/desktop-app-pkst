# Kiến trúc hệ thống

```mermaid
flowchart LR
  W["Trình duyệt"] --> N["Nginx :3000"]
  N -->|UI| F["Next.js"]
  N -->|REST /api/v1| B["Spring Boot :8080"]
  E["ESP32"] -->|HTTP device API qua LAN| N
  D["Electron dự kiến"] -.->|REST + session/CSRF| N
  B -->|JPA / Flyway| P[("PostgreSQL")]
  B <-->|API / webhook payOS| Y["payOS"]
```

## Module và triển khai

- Web dùng Next.js App Router, React và TypeScript. Catch-all render `ParkingApp.tsx`, có điều hướng theo pathname và `useResource` cho đọc dữ liệu/polling tuần tự. `api.ts` gửi cookie cùng origin, lấy CSRF khi cần và biểu diễn lỗi bằng `ApiError`. Next cũng rewrite `/api/*` sang `API_INTERNAL_URL` khi đi trực tiếp qua Web.
- Backend dùng Java 21, Spring Boot 3.5.16, Security, JPA, Flyway và PostgreSQL. Controller → service → `common/Store` (EntityManager), còn `QueryService` xử lý danh sách. Entity trong `model/`, DTO chủ yếu là Java record và projection JSON. Back-end sở hữu ràng buộc trạng thái, xác thực và phân quyền.
- Compose chạy `db`, `backend`, `frontend`, `proxy`; local Web/API ở cổng 3000. PostgreSQL 17.6 và cổng host 5440 chỉ bind loopback. Proxy webhook 8088 cũng chỉ bind loopback và chỉ có route payOS. Cấu hình qua `.env.example` và config local bị ignore.
- Desktop có main tạo cửa sổ, preload bridge mẫu, renderer React mẫu, Electron Vite và Electron Builder. Main dùng dev URL của renderer và HTML local khi đóng gói. Xem các khoảng trống bảo mật trong [tiến độ](PROJECT_STATUS.md) và [chỉ dẫn Desktop](../desktop/AGENTS.md).
- Có thể tái sử dụng từ Web các hành vi API/CSRF, bộ nhãn trạng thái, định dạng ngày/tiền, vòng đời loading/error và cách bố trí danh sách. Link/routing Next, relative fetch và cookie context cần phần tích hợp Electron riêng.

## Firmware và dữ liệu bãi xe

| Thiết bị | GPIO theo sketch và README |
| --- | --- |
| Hai RC522 | IN SS5/RST16, OUT SS17/RST33, SPI chung SCK18/MISO19/MOSI23 |
| Servo SG90 | IN 4, OUT 32 |
| IR | IN 34, OUT 35 |
| HC-SR04 | S1 TRIG27/ECHO36, S2 26/39, S3 25/13 |
| LCD I²C | SDA21/SCL22, 0x27 |
| Còi | IN 15, OUT 14 |

Sketch `SPS_24_Doi_Cong.ino` tách task phần cứng và mạng qua queue, retry Wi-Fi và giữ timer cổng cục bộ. Mức logic và dây thực tế cần kiểm tra trên mô hình. README mô tả yêu cầu chia áp ECHO và giới hạn an toàn của mô hình.

```mermaid
sequenceDiagram
  participant E as ESP32
  participant A as Backend
  participant P as PostgreSQL
  participant W as Web
  E->>A: Heartbeat với bootId, seq và ba slot
  A->>P: Cập nhật boot, thiết bị và trạng thái slot
  E->>A: Access event với eventId, UID và hướng
  A->>P: Kiểm tra thẻ, phiên, sức chứa và ghi quyết định
  A-->>E: ALLOW hoặc DENY và lệnh tương ứng
  Note over E: Chỉ xử lý phản hồi còn hiệu lực và khớp lượt quét
  W->>A: Poll occupancy và device summary
  A-->>W: Trạng thái hiệu lực kèm dữ liệu thời gian
```
