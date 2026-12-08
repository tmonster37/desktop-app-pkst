# MAIN Smart Parking Desktop

Ứng dụng Windows dự kiến dùng Electron, React, TypeScript và Vite để quản lý hệ thống MAIN Smart Parking. Desktop tái sử dụng Spring Boot REST API; không truy cập PostgreSQL trực tiếp.

## Trạng thái

Day 02 đã nghiệm thu cửa sổ Electron và bridge tối thiểu trên Windows. Màn hình khởi tạo hiển thị tên ứng dụng và phiên bản. Xem [tiến độ](../docs/PROJECT_STATUS.md) và [danh mục API](../docs/API_REFERENCE.md).

## Cấu trúc

- `src/main`: Electron main process, tạo cửa sổ.
- `src/preload`: bridge giữa main và renderer.
- `src/renderer`: React UI.

## Chạy bộ khung

Yêu cầu Node.js và npm. Trên PowerShell có thể dùng `npm.cmd` nếu chính sách thực thi chặn `npm.ps1`.

```powershell
npm.cmd ci
npm.cmd run dev
```

`npm.cmd run build` kiểm tra TypeScript và tạo bundle. Đây chưa phải bộ cài Windows.

Sau khi build, chạy `npm.cmd exec -- electron scripts/smoke.mjs` để kiểm tra cửa sổ, sandbox, IPC và chính sách điều hướng trên Windows. Dùng terminal Windows thông thường khi chạy kiểm tra này.

Ở chế độ phát triển, `npm.cmd run dev` mở Component Showcase. Xem [Design System](docs/DESIGN_SYSTEM.md) để biết các component, theme và cách kiểm thử với bản build thử.

## Hệ thống Web hiện tại

Xem [README gốc](../README.md). Repository có `scripts/start-local.ps1` cho Windows hoặc `compose.yaml` cho Docker. Ngày 2026-12-03, Docker Compose đã build và chạy cả bốn service; Web tại `http://localhost:3000` trả HTTP 200. Đường chạy local không dùng Docker vẫn cần Maven Wrapper hợp lệ hoặc Maven cài sẵn.
