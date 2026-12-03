# MAIN Smart Parking Desktop

Ứng dụng Windows dự kiến dùng Electron, React, TypeScript và Vite để quản lý hệ thống MAIN Smart Parking. Desktop tái sử dụng Spring Boot REST API; không truy cập PostgreSQL trực tiếp.

## Trạng thái

Ngày 1: đã khảo sát mã nguồn và tạo bộ khung Electron. Màn hình hiện tại vẫn là mẫu electron-vite; chưa có chức năng bãi xe. Xem [kế hoạch](docs/development-plan.md) và [danh mục API](docs/api-inventory.md).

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

## Hệ thống Web hiện tại

Xem [README gốc](../README.md). Repository có `scripts/start-local.ps1` cho Windows hoặc `compose.yaml` cho Docker. Ngày 2026-12-03, Docker Compose đã build và chạy cả bốn service; Web tại `http://localhost:3000` trả HTTP 200. Đường chạy local không dùng Docker vẫn cần Maven Wrapper hợp lệ hoặc Maven cài sẵn.
