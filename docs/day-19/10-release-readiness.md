# Release readiness

**NOT READY** cho bản Windows chính thức. Electron Builder có appId vn.parking.desktop, NSIS target mặc định và cấu hình app name. Production build được kiểm. Cần xử lý audit High của công cụ đóng gói, rà artifact contents, icon, placeholder URL auto-update, môi trường HTTPS/WSS, quyền phân phối mã gốc và chứng chỉ ký. Chưa chạy installer/portable, upgrade/uninstall, hoặc ký. Chưa kiểm WSS production. [Day 20](../day-20/implementation-plan.md).
