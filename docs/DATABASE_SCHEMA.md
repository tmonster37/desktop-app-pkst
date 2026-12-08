# PostgreSQL schema

Nguồn: [Flyway V1](../backend/src/main/resources/db/migration/V1__initial_schema.sql). 13 bảng khớp mapping JPA. Sequence provider_order_code_seq bắt đầu từ 100000. Tất cả bảng có id uuid PRIMARY KEY, created_at và updated_at là timestamptz NOT NULL DEFAULT now().

## users

Entity: [User](../backend/src/main/java/vn/parking/model/User.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `username` | `varchar(255)` | NOT NULL |
| `password_hash` | `varchar(255)` | NOT NULL |
| `full_name` | `varchar(255)` | NOT NULL |
| `phone` | `varchar(255)` | nullable |
| `role` | `varchar(255)` | NOT NULL |
| `status` | `varchar(255)` | NOT NULL |

- `UNIQUE(username), ADD CHECK(role IN ('USER','ADMIN')), ADD CHECK(status IN ('ACTIVE','DISABLED'))`

## cards

Entity: [Card](../backend/src/main/java/vn/parking/model/Card.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `uid` | `varchar(255)` | NOT NULL |
| `owner_id` | `uuid` | NOT NULL |
| `status` | `varchar(255)` | NOT NULL |
| `expires_at` | `timestamptz` | nullable |

- `FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT`
- `UNIQUE(uid), ADD CHECK(status IN ('ENABLED','BLOCKED'))`
- `CREATE UNIQUE INDEX uq_enabled_card_owner ON cards(owner_id) WHERE status='ENABLED'`

## renewal_packages

Entity: [RenewalPackage](../backend/src/main/java/vn/parking/model/RenewalPackage.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `code` | `varchar(255)` | NOT NULL |
| `name` | `varchar(255)` | NOT NULL |
| `duration_days` | `integer` | NOT NULL |
| `price_vnd` | `numeric(12,0)` | NOT NULL |
| `enabled` | `boolean` | NOT NULL |

- `UNIQUE(code), ADD CHECK(duration_days > 0 AND price_vnd > 0)`

## renewal_orders

Entity: [RenewalOrder](../backend/src/main/java/vn/parking/model/RenewalOrder.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `card_id` | `uuid` | NOT NULL |
| `owner_id_snapshot` | `uuid` | NOT NULL |
| `created_by` | `uuid` | NOT NULL |
| `package_id` | `uuid` | NOT NULL |
| `package_code_snapshot` | `varchar(255)` | NOT NULL |
| `duration_days_snapshot` | `integer` | NOT NULL |
| `amount_vnd` | `numeric(12,0)` | NOT NULL |
| `currency` | `varchar(255)` | NOT NULL |
| `provider` | `varchar(255)` | NOT NULL |
| `provider_order_code` | `bigint` | NOT NULL |
| `provider_payment_id` | `varchar(255)` | nullable |
| `qr_payload` | `text` | nullable |
| `checkout_url` | `text` | nullable |
| `status` | `varchar(255)` | NOT NULL |
| `expires_at` | `timestamptz` | NOT NULL |
| `paid_at` | `timestamptz` | nullable |
| `idempotency_key` | `uuid` | NOT NULL |
| `request_hash` | `varchar(255)` | NOT NULL |
| `next_reconcile_at` | `timestamptz` | nullable |

- `FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT`
- `FOREIGN KEY (owner_id_snapshot) REFERENCES users(id) ON DELETE RESTRICT`
- `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT`
- `FOREIGN KEY (package_id) REFERENCES renewal_packages(id) ON DELETE RESTRICT`
- `UNIQUE(provider,provider_order_code), ADD UNIQUE(provider,provider_payment_id), ADD UNIQUE(id,card_id), ADD UNIQUE(created_by,idempotency_key), ADD CHECK(amount_vnd > 0 AND duration_days_snapshot > 0 AND currency='VND'), ADD CHECK(status IN ('CREATING','PENDING','PAID','FAILED','EXPIRED','REVIEW')), ADD CHECK(status <> 'PAID' OR paid_at IS NOT NULL)`
- `CREATE UNIQUE INDEX uq_live_order_card ON renewal_orders(card_id) WHERE status IN ('CREATING','PENDING')`
- `CREATE INDEX ix_orders_reconcile ON renewal_orders(status,next_reconcile_at)`

## payment_receipts

Entity: [PaymentReceipt](../backend/src/main/java/vn/parking/model/PaymentReceipt.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `provider` | `varchar(255)` | NOT NULL |
| `transaction_ref` | `varchar(255)` | nullable |
| `delivery_hash` | `varchar(255)` | NOT NULL |
| `order_id` | `uuid` | nullable |
| `provider_order_code` | `bigint` | nullable |
| `amount_vnd` | `numeric(12,0)` | nullable |
| `currency` | `varchar(255)` | nullable |
| `paid_at` | `timestamptz` | nullable |
| `verification_status` | `varchar(255)` | NOT NULL |
| `processing_status` | `varchar(255)` | NOT NULL |
| `sanitized_payload` | `text` | NOT NULL |
| `received_at` | `timestamptz` | NOT NULL |

- `FOREIGN KEY (order_id) REFERENCES renewal_orders(id) ON DELETE RESTRICT`
- `UNIQUE(provider,transaction_ref), ADD UNIQUE(provider,delivery_hash), ADD CHECK(verification_status='VERIFIED'), ADD CHECK(processing_status IN ('RECEIVED','APPLIED','DUPLICATE','REVIEW','UNMATCHED','EXCESS_PAYMENT_REVIEW'))`

## card_renewals

Entity: [CardRenewal](../backend/src/main/java/vn/parking/model/CardRenewal.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `order_id` | `uuid` | NOT NULL |
| `card_id` | `uuid` | NOT NULL |
| `old_expires_at` | `timestamptz` | nullable |
| `new_expires_at` | `timestamptz` | NOT NULL |
| `applied_at` | `timestamptz` | NOT NULL |

- `FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT`
- `UNIQUE(order_id), ADD FOREIGN KEY(order_id,card_id) REFERENCES renewal_orders(id,card_id) ON DELETE RESTRICT, ADD CHECK(new_expires_at > applied_at AND (old_expires_at IS NULL OR new_expires_at > old_expires_at))`

## parking_lots

Entity: [ParkingLot](../backend/src/main/java/vn/parking/model/ParkingLot.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `code` | `varchar(255)` | NOT NULL |
| `capacity` | `integer` | NOT NULL |

- `UNIQUE(code), ADD CHECK(capacity=3)`

## parking_sessions

Entity: [ParkingSession](../backend/src/main/java/vn/parking/model/ParkingSession.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `lot_id` | `uuid` | NOT NULL |
| `card_id` | `uuid` | NOT NULL |
| `owner_id_snapshot` | `uuid` | NOT NULL |
| `status` | `varchar(255)` | NOT NULL |
| `entry_at` | `timestamptz` | NOT NULL |
| `exit_at` | `timestamptz` | nullable |
| `closure_type` | `varchar(255)` | nullable |

- `FOREIGN KEY (lot_id) REFERENCES parking_lots(id) ON DELETE RESTRICT`
- `FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT`
- `FOREIGN KEY (owner_id_snapshot) REFERENCES users(id) ON DELETE RESTRICT`
- `CHECK((status='OPEN' AND exit_at IS NULL AND closure_type IS NULL) OR (status='CLOSED' AND exit_at >= entry_at AND closure_type IN ('SCAN','ADMIN')) OR (status='VOIDED' AND exit_at IS NULL AND closure_type='ADMIN'))`
- `CREATE UNIQUE INDEX uq_open_session_card ON parking_sessions(card_id) WHERE status='OPEN'`
- `CREATE UNIQUE INDEX uq_open_session_owner ON parking_sessions(owner_id_snapshot) WHERE status='OPEN'`
- `CREATE INDEX ix_session_owner_time ON parking_sessions(owner_id_snapshot,entry_at DESC)`
- `CREATE INDEX ix_session_card_time ON parking_sessions(card_id,entry_at DESC)`

## access_events

Entity: [AccessEvent](../backend/src/main/java/vn/parking/model/AccessEvent.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `device_id` | `uuid` | NOT NULL |
| `event_id` | `uuid` | NOT NULL |
| `boot_id` | `uuid` | NOT NULL |
| `gate` | `varchar(255)` | NOT NULL |
| `card_uid` | `varchar(255)` | NOT NULL |
| `card_id` | `uuid` | nullable |
| `session_id` | `uuid` | nullable |
| `decision` | `varchar(255)` | NOT NULL |
| `reason` | `varchar(255)` | NOT NULL |
| `request_hash` | `varchar(255)` | NOT NULL |
| `response_json` | `text` | NOT NULL |
| `received_at` | `timestamptz` | NOT NULL |

- `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT`
- `FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE RESTRICT`
- `FOREIGN KEY (session_id) REFERENCES parking_sessions(id) ON DELETE RESTRICT`
- `UNIQUE(device_id,event_id), ADD CHECK(gate IN ('IN','OUT')), ADD CHECK(decision IN ('ALLOW','DENY'))`
- `CREATE INDEX ix_events_time ON access_events(received_at DESC)`

## devices

Entity: [Device](../backend/src/main/java/vn/parking/model/Device.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `code` | `varchar(255)` | NOT NULL |
| `api_key_hash` | `varchar(255)` | NOT NULL |
| `enabled` | `boolean` | NOT NULL |
| `current_boot_id` | `uuid` | nullable |
| `last_seen_at` | `timestamptz` | nullable |
| `firmware_version` | `varchar(255)` | nullable |
| `uptime_ms` | `bigint` | nullable |

- `UNIQUE(code)`

## device_boots

Entity: [DeviceBoot](../backend/src/main/java/vn/parking/model/DeviceBoot.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `device_id` | `uuid` | NOT NULL |
| `boot_id` | `uuid` | NOT NULL |
| `last_seq` | `bigint` | NOT NULL |
| `first_seen_at` | `timestamptz` | NOT NULL |

- `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT`
- `UNIQUE(device_id,boot_id), ADD CHECK(last_seq >= 0)`

## parking_slots

Entity: [ParkingSlot](../backend/src/main/java/vn/parking/model/ParkingSlot.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `lot_id` | `uuid` | NOT NULL |
| `code` | `varchar(255)` | NOT NULL |
| `device_id` | `uuid` | NOT NULL |
| `reported_state` | `varchar(255)` | NOT NULL |
| `reported_at` | `timestamptz` | nullable |

- `FOREIGN KEY (lot_id) REFERENCES parking_lots(id) ON DELETE RESTRICT`
- `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT`
- `UNIQUE(lot_id,code), ADD CHECK(code IN ('S1','S2','S3')), ADD CHECK(reported_state IN ('FREE','OCCUPIED','UNKNOWN'))`

## audit_logs

Entity: [AuditLog](../backend/src/main/java/vn/parking/model/AuditLog.java).

| Cột | Kiểu | Ràng buộc cột |
| --- | --- | --- |
| `actor_type` | `varchar(255)` | NOT NULL |
| `actor_id` | `uuid` | nullable |
| `action` | `varchar(255)` | NOT NULL |
| `entity_type` | `varchar(255)` | NOT NULL |
| `entity_id` | `uuid` | NOT NULL |
| `before_json` | `text` | NOT NULL |
| `after_json` | `text` | NOT NULL |
| `reason` | `text` | nullable |


## Quan hệ FK

Audit lưu tham chiếu nghiệp vụ. access_events.boot_id và devices.current_boot_id không có FK riêng.

```mermaid
erDiagram
  USERS {
    uuid id PK
  }
  CARDS {
    uuid id PK
  }
  RENEWAL_PACKAGES {
    uuid id PK
  }
  RENEWAL_ORDERS {
    uuid id PK
  }
  PAYMENT_RECEIPTS {
    uuid id PK
  }
  CARD_RENEWALS {
    uuid id PK
  }
  PARKING_LOTS {
    uuid id PK
  }
  PARKING_SESSIONS {
    uuid id PK
  }
  ACCESS_EVENTS {
    uuid id PK
  }
  DEVICES {
    uuid id PK
  }
  DEVICE_BOOTS {
    uuid id PK
  }
  PARKING_SLOTS {
    uuid id PK
  }
  AUDIT_LOGS {
    uuid id PK
  }
  USERS ||--o{ CARDS : owner_id
  CARDS ||--o{ RENEWAL_ORDERS : card_id
  USERS ||--o{ RENEWAL_ORDERS : owner_id_snapshot
  USERS ||--o{ RENEWAL_ORDERS : created_by
  RENEWAL_PACKAGES ||--o{ RENEWAL_ORDERS : package_id
  RENEWAL_ORDERS o|--o{ PAYMENT_RECEIPTS : order_id
  CARDS ||--o{ CARD_RENEWALS : card_id
  PARKING_LOTS ||--o{ PARKING_SESSIONS : lot_id
  CARDS ||--o{ PARKING_SESSIONS : card_id
  USERS ||--o{ PARKING_SESSIONS : owner_id_snapshot
  DEVICES ||--o{ ACCESS_EVENTS : device_id
  CARDS o|--o{ ACCESS_EVENTS : card_id
  PARKING_SESSIONS o|--o{ ACCESS_EVENTS : session_id
  DEVICES ||--o{ DEVICE_BOOTS : device_id
  PARKING_LOTS ||--o{ PARKING_SLOTS : lot_id
  DEVICES ||--o{ PARKING_SLOTS : device_id
  RENEWAL_ORDERS ||--o| CARD_RENEWALS : order_id_card_id
```
