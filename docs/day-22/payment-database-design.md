# Pricing và payment — PARTIAL

Hiện tại renewal_packages, renewal_orders, payment_receipts và card_renewals phục vụ gia hạn thẻ. Lưu VND chính xác theo amount_vnd, currency, snapshot duration, provider và idempotency key. Giá theo phiên là mô hình mới: policy version, interval/rule, grace period, vehicle type và snapshot tính phí cho session. Dùng số nguyên theo đơn vị nhỏ nhất hoặc numeric phù hợp. Tách mock/sandbox/actual và khóa unique theo provider transaction ID. Không lưu dữ liệu thẻ thanh toán.
