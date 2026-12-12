# Desktop realtime client

Main mở một socket sau login/restore, giữ JSESSIONID trong Electron. Preload chỉ chuyển connected/disconnected/invalidate. Zod strict schema kiểm envelope, sequence trên mỗi socket lọc trùng/cũ. Auth reset và renderer navigation đóng socket, hủy timer. Endpoint suy từ cùng origin đã xác thực bằng config; loopback dùng ws, HTTPS dùng wss. Renderer không nhận secret hoặc payload raw.
