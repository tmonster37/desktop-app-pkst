# Dependency và secret audit

| Kiểm tra | Kết quả |
| --- | --- |
| Desktop npm audit đầy đủ | FAIL exit 1, 12 mục gồm 1 High và 11 Moderate trong cây build. High là tar@7.5.24, đến từ electron-builder/app-builder-lib và node-gyp. |
| Desktop npm audit --omit=dev | PASS exit 0, 0 advisory phạm vi dependencies được registry kiểm |
| Frontend npm audit đầy đủ | PASS exit 0, 0 advisory được registry trả |
| Spring dependencies | Spring WebSocket/Messaging 6.2.19 do Spring Boot 3.5.16 quản lý, build verify thành công. Chưa có bằng chứng scanner Java/SBOM. |
| Secrets | Rà pattern trong diff và file mới, kiểm log test mới theo giá trị cấu hình riêng mà không xuất secret. Hạn chế ở phạm vi Day 18–19, chưa rà Git history. |

[tar advisory](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4) · [glob advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) · [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249). Các path tar nằm ở tooling build, cần chốt bản hỗ trợ và kiểm lại installer; không tự thay major. Kết quả registry production không đủ để xác nhận toàn bộ Electron runtime và installer an toàn.
