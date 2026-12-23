-- Seed default parking tariffs (idempotent) and add per-visit PayOS QR orders.
INSERT INTO parking_tariffs(id, lot_id, vehicle_type, effective_at, rate_vnd, unit_minutes, grace_minutes, cap_vnd)
VALUES
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'CAR', '2024-01-01T00:00:00Z', 10000, 60, 0, 100000),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', 'MOTORCYCLE', '2024-01-01T00:00:00Z', 5000, 60, 0, 30000)
ON CONFLICT (lot_id, vehicle_type, effective_at) DO NOTHING;

CREATE TABLE parking_fee_orders (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES parking_fees(session_id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_vnd bigint NOT NULL CHECK (amount_vnd > 0),
  currency varchar(16) NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  provider varchar(32) NOT NULL,
  provider_order_code bigint NOT NULL,
  provider_payment_id varchar(255),
  qr_payload text,
  checkout_url text,
  status varchar(32) NOT NULL CHECK (status IN ('CREATING','PENDING','PAID','EXPIRED','FAILED','REVIEW')),
  transaction_ref varchar(255),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  UNIQUE (provider, provider_order_code),
  CHECK (status <> 'PAID' OR paid_at IS NOT NULL)
);

CREATE UNIQUE INDEX uq_live_fee_order_session
  ON parking_fee_orders(session_id)
  WHERE status IN ('CREATING','PENDING');

CREATE UNIQUE INDEX uq_paid_fee_order_session
  ON parking_fee_orders(session_id)
  WHERE status = 'PAID';

CREATE INDEX ix_fee_orders_paid_at ON parking_fee_orders(paid_at);
