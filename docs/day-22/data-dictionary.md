# Data Dictionary

Đọc trực tiếp từ Flyway V1 và V2. ID và timestamp gắn với chủ thẻ được xem là dữ liệu nội bộ; UID, thông tin người dùng, dữ liệu phiên và audit cần kiểm soát quyền truy cập.

## users

Danh tính người dùng và trạng thái.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `username` | `varchar(255)` | Không | — | Hạn chế |
| `password_hash` | `varchar(255)` | Không | — | Hạn chế |
| `full_name` | `varchar(255)` | Không | — | Hạn chế |
| `phone` | `varchar(255)` | Có | — | Hạn chế |
| `role` | `varchar(255)` | Không | — | Nội bộ |
| `status` | `varchar(255)` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE users ADD UNIQUE(username), ADD CHECK(role IN ('USER','ADMIN')), ADD CHECK(status IN ('ACTIVE','DISABLED'));`

## cards

Thẻ RFID và chủ thẻ.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `uid` | `varchar(255)` | Không | — | Hạn chế |
| `owner_id` | `uuid` | Không | — | Nội bộ |
| `status` | `varchar(255)` | Không | — | Nội bộ |
| `expires_at` | `timestamptz` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE cards ADD FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT;`
- `ALTER TABLE cards ADD UNIQUE(uid), ADD CHECK(status IN ('ENABLED','BLOCKED'));`
- `CREATE UNIQUE INDEX uq_enabled_card_owner ON cards(owner_id) WHERE status='ENABLED';`

## renewal_packages

Gói gia hạn.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `code` | `varchar(255)` | Không | — | Nội bộ |
| `name` | `varchar(255)` | Không | — | Hạn chế |
| `duration_days` | `integer` | Không | — | Nội bộ |
| `price_vnd` | `numeric(12,0)` | Không | — | Nội bộ |
| `enabled` | `boolean` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE renewal_packages ADD UNIQUE(code), ADD CHECK(duration_days > 0 AND price_vnd > 0);`

## renewal_orders

Đơn gia hạn và snapshot giá.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `card_id` | `uuid` | Không | — | Nội bộ |
| `owner_id_snapshot` | `uuid` | Không | — | Nội bộ |
| `created_by` | `uuid` | Không | — | Nội bộ |
| `package_id` | `uuid` | Không | — | Nội bộ |
| `package_code_snapshot` | `varchar(255)` | Không | — | Nội bộ |
| `duration_days_snapshot` | `integer` | Không | — | Nội bộ |
| `amount_vnd` | `numeric(12,0)` | Không | — | Nội bộ |
| `currency` | `varchar(255)` | Không | — | Nội bộ |
| `provider` | `varchar(255)` | Không | — | Nội bộ |
| `provider_order_code` | `bigint` | Không | — | Nội bộ |
| `provider_payment_id` | `varchar(255)` | Có | — | Nội bộ |
| `qr_payload` | `text` | Có | — | Hạn chế |
| `checkout_url` | `text` | Có | — | Nội bộ |
| `status` | `varchar(255)` | Không | — | Nội bộ |
| `expires_at` | `timestamptz` | Không | — | Nội bộ |
| `paid_at` | `timestamptz` | Có | — | Nội bộ |
| `idempotency_key` | `uuid` | Không | — | Nội bộ |
| `request_hash` | `varchar(255)` | Không | — | Hạn chế |
| `next_reconcile_at` | `timestamptz` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE renewal_orders ADD FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT;`
- `ALTER TABLE renewal_orders ADD FOREIGN KEY (owner_id_snapshot) REFERENCES users(id) ON DELETE RESTRICT;`
- `ALTER TABLE renewal_orders ADD FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT;`
- `ALTER TABLE renewal_orders ADD FOREIGN KEY (package_id) REFERENCES renewal_packages(id) ON DELETE RESTRICT;`
- `ALTER TABLE renewal_orders ADD UNIQUE(provider,provider_order_code), ADD UNIQUE(provider,provider_payment_id), ADD UNIQUE(id,card_id), ADD UNIQUE(created_by,idempotency_key), ADD CHECK(amount_vnd > 0 AND duration_days_snapshot > 0 AND currency='VND'), ADD CHECK(status IN ('CREATING','PENDING','PAID','FAILED','EXPIRED','REVIEW')), ADD CHECK(status <> 'PAID' OR paid_at IS NOT NULL);`
- `CREATE UNIQUE INDEX uq_live_order_card ON renewal_orders(card_id) WHERE status IN ('CREATING','PENDING');`
- `CREATE INDEX ix_orders_reconcile ON renewal_orders(status,next_reconcile_at);`

## payment_receipts

Receipt đã xác minh.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `provider` | `varchar(255)` | Không | — | Nội bộ |
| `transaction_ref` | `varchar(255)` | Có | — | Nội bộ |
| `delivery_hash` | `varchar(255)` | Không | — | Nội bộ |
| `order_id` | `uuid` | Có | — | Nội bộ |
| `provider_order_code` | `bigint` | Có | — | Nội bộ |
| `amount_vnd` | `numeric(12,0)` | Có | — | Nội bộ |
| `currency` | `varchar(255)` | Có | — | Nội bộ |
| `paid_at` | `timestamptz` | Có | — | Nội bộ |
| `verification_status` | `varchar(255)` | Không | — | Nội bộ |
| `processing_status` | `varchar(255)` | Không | — | Nội bộ |
| `sanitized_payload` | `text` | Không | — | Hạn chế |
| `received_at` | `timestamptz` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE payment_receipts ADD FOREIGN KEY (order_id) REFERENCES renewal_orders(id) ON DELETE RESTRICT;`
- `ALTER TABLE payment_receipts ADD UNIQUE(provider,transaction_ref), ADD UNIQUE(provider,delivery_hash), ADD CHECK(verification_status='VERIFIED'), ADD CHECK(processing_status IN ('RECEIVED','APPLIED','DUPLICATE','REVIEW','UNMATCHED','EXCESS_PAYMENT_REVIEW'));`

## card_renewals

Kết quả áp dụng gia hạn.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `order_id` | `uuid` | Không | — | Nội bộ |
| `card_id` | `uuid` | Không | — | Nội bộ |
| `old_expires_at` | `timestamptz` | Có | — | Nội bộ |
| `new_expires_at` | `timestamptz` | Không | — | Nội bộ |
| `applied_at` | `timestamptz` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE card_renewals ADD FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT;`
- `ALTER TABLE card_renewals ADD UNIQUE(order_id), ADD FOREIGN KEY(order_id,card_id) REFERENCES renewal_orders(id,card_id) ON DELETE RESTRICT, ADD CHECK(new_expires_at > applied_at AND (old_expires_at IS NULL OR new_expires_at > old_expires_at));`

## parking_lots

Cấu hình sức chứa bãi.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `code` | `varchar(255)` | Không | — | Nội bộ |
| `capacity` | `integer` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE parking_lots ADD UNIQUE(code), ADD CHECK(capacity=3);`

## parking_sessions

Phiên vào ra theo thẻ và bãi.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `lot_id` | `uuid` | Không | — | Nội bộ |
| `card_id` | `uuid` | Không | — | Nội bộ |
| `owner_id_snapshot` | `uuid` | Không | — | Nội bộ |
| `status` | `varchar(255)` | Không | — | Nội bộ |
| `entry_at` | `timestamptz` | Không | — | Nội bộ |
| `exit_at` | `timestamptz` | Có | — | Nội bộ |
| `closure_type` | `varchar(255)` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE parking_sessions ADD FOREIGN KEY (lot_id) REFERENCES parking_lots(id) ON DELETE RESTRICT;`
- `ALTER TABLE parking_sessions ADD FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT;`
- `ALTER TABLE parking_sessions ADD FOREIGN KEY (owner_id_snapshot) REFERENCES users(id) ON DELETE RESTRICT;`
- `ALTER TABLE parking_sessions ADD CHECK((status='OPEN' AND exit_at IS NULL AND closure_type IS NULL) OR (status='CLOSED' AND exit_at >= entry_at AND closure_type IN ('SCAN','ADMIN')) OR (status='VOIDED' AND exit_at IS NULL AND closure_type='ADMIN'));`
- `CREATE UNIQUE INDEX uq_open_session_card ON parking_sessions(card_id) WHERE status='OPEN';`
- `CREATE UNIQUE INDEX uq_open_session_owner ON parking_sessions(owner_id_snapshot) WHERE status='OPEN';`
- `CREATE INDEX ix_session_owner_time ON parking_sessions(owner_id_snapshot,entry_at DESC);`
- `CREATE INDEX ix_session_card_time ON parking_sessions(card_id,entry_at DESC);`
- V2 thêm `ck_parking_session_closure_fields` với `NOT VALID`; xem [migration](migration-report.md).

## access_events

Quyết định quét của thiết bị.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `device_id` | `uuid` | Không | — | Nội bộ |
| `event_id` | `uuid` | Không | — | Nội bộ |
| `boot_id` | `uuid` | Không | — | Nội bộ |
| `gate` | `varchar(255)` | Không | — | Nội bộ |
| `card_uid` | `varchar(255)` | Không | — | Hạn chế |
| `card_id` | `uuid` | Có | — | Nội bộ |
| `session_id` | `uuid` | Có | — | Nội bộ |
| `decision` | `varchar(255)` | Không | — | Nội bộ |
| `reason` | `varchar(255)` | Không | — | Nội bộ |
| `request_hash` | `varchar(255)` | Không | — | Hạn chế |
| `response_json` | `text` | Không | — | Hạn chế |
| `received_at` | `timestamptz` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE access_events ADD FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT;`
- `ALTER TABLE access_events ADD FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT;`
- `ALTER TABLE access_events ADD FOREIGN KEY (session_id) REFERENCES parking_sessions(id) ON DELETE RESTRICT;`
- `ALTER TABLE access_events ADD UNIQUE(device_id,event_id), ADD CHECK(gate IN ('IN','OUT')), ADD CHECK(decision IN ('ALLOW','DENY'));`
- `CREATE INDEX ix_events_time ON access_events(received_at DESC);`

## devices

Registry, firmware và heartbeat gần nhất.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `code` | `varchar(255)` | Không | — | Nội bộ |
| `api_key_hash` | `varchar(255)` | Không | — | Nội bộ |
| `enabled` | `boolean` | Không | — | Nội bộ |
| `current_boot_id` | `uuid` | Có | — | Nội bộ |
| `last_seen_at` | `timestamptz` | Có | — | Nội bộ |
| `firmware_version` | `varchar(255)` | Có | — | Nội bộ |
| `uptime_ms` | `bigint` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE devices ADD UNIQUE(code);`

## device_boots

Trình tự sự kiện theo boot.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `device_id` | `uuid` | Không | — | Nội bộ |
| `boot_id` | `uuid` | Không | — | Nội bộ |
| `last_seq` | `bigint` | Không | — | Nội bộ |
| `first_seen_at` | `timestamptz` | Không | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE device_boots ADD FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT;`
- `ALTER TABLE device_boots ADD UNIQUE(device_id,boot_id), ADD CHECK(last_seq >= 0);`

## parking_slots

Vị trí và lần cảm biến báo gần nhất.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `lot_id` | `uuid` | Không | — | Nội bộ |
| `code` | `varchar(255)` | Không | — | Nội bộ |
| `device_id` | `uuid` | Không | — | Nội bộ |
| `reported_state` | `varchar(255)` | Không | — | Nội bộ |
| `reported_at` | `timestamptz` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.

- `ALTER TABLE parking_slots ADD FOREIGN KEY (lot_id) REFERENCES parking_lots(id) ON DELETE RESTRICT;`
- `ALTER TABLE parking_slots ADD FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT;`
- `ALTER TABLE parking_slots ADD UNIQUE(lot_id,code), ADD CHECK(code IN ('S1','S2','S3')), ADD CHECK(reported_state IN ('FREE','OCCUPIED','UNKNOWN'));`

## audit_logs

Audit thao tác quản trị.

| Cột | Kiểu | Nullable | Default | Phân loại |
|---|---|---|---|---|
| `id` | `uuid` | Không | — | Nội bộ |
| `created_at` | `timestamptz` | Không | now() | Nội bộ |
| `updated_at` | `timestamptz` | Không | now() | Nội bộ |
| `actor_type` | `varchar(255)` | Không | — | Nội bộ |
| `actor_id` | `uuid` | Có | — | Nội bộ |
| `action` | `varchar(255)` | Không | — | Nội bộ |
| `entity_type` | `varchar(255)` | Không | — | Nội bộ |
| `entity_id` | `uuid` | Không | — | Nội bộ |
| `before_json` | `text` | Không | — | Hạn chế |
| `after_json` | `text` | Không | — | Hạn chế |
| `reason` | `text` | Có | — | Nội bộ |

Ràng buộc và index khai báo ngoài CREATE TABLE.
