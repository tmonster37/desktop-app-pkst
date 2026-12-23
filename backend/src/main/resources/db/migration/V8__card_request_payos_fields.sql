ALTER TABLE card_requests
  ADD COLUMN provider_order_code bigint,
  ADD COLUMN provider_payment_id varchar(255),
  ADD COLUMN checkout_url text;

CREATE UNIQUE INDEX uq_card_requests_provider_code
  ON card_requests(payment_mode, provider_order_code)
  WHERE provider_order_code IS NOT NULL;
