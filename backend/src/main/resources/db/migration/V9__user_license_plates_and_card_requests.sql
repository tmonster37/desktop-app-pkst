CREATE TABLE user_license_plates (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  plate_number varchar(32) NOT NULL,
  UNIQUE (user_id, plate_number),
  CHECK (length(btrim(plate_number)) >= 4)
);
CREATE INDEX ix_user_license_plates_user ON user_license_plates(user_id);
CREATE INDEX ix_user_license_plates_plate ON user_license_plates(plate_number);

CREATE TABLE card_requests (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  package_id uuid NOT NULL REFERENCES renewal_packages(id) ON DELETE RESTRICT,
  package_code_snapshot varchar(255) NOT NULL,
  amount_vnd numeric(12,0) NOT NULL,
  currency varchar(255) NOT NULL,
  payment_mode varchar(255) NOT NULL,
  license_plates_json text NOT NULL,
  status varchar(255) NOT NULL,
  qr_payload text,
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  idempotency_key uuid NOT NULL,
  UNIQUE (user_id, idempotency_key),
  CHECK (amount_vnd > 0 AND currency = 'VND'),
  CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
  CHECK (status <> 'PAID' OR paid_at IS NOT NULL)
);
CREATE INDEX ix_card_requests_user ON card_requests(user_id, created_at DESC);
