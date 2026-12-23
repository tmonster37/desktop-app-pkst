ALTER TABLE card_requests
  ADD COLUMN assigned_card_id uuid REFERENCES cards(id) ON DELETE SET NULL,
  ADD COLUMN fulfilled_at timestamptz;

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'card_requests'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE card_requests DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE card_requests
  ADD CONSTRAINT ck_card_requests_status
    CHECK (status IN ('PENDING', 'PAID', 'FULFILLED', 'FAILED', 'CANCELLED')),
  ADD CONSTRAINT ck_card_requests_paid_at
    CHECK (status NOT IN ('PAID', 'FULFILLED') OR paid_at IS NOT NULL),
  ADD CONSTRAINT ck_card_requests_fulfilled
    CHECK (status <> 'FULFILLED' OR (assigned_card_id IS NOT NULL AND fulfilled_at IS NOT NULL));

UPDATE card_requests cr
SET status = 'FULFILLED',
    assigned_card_id = matched.card_id,
    fulfilled_at = matched.card_created_at,
    updated_at = now()
FROM (
  SELECT DISTINCT ON (r.id)
    r.id AS req_id,
    c.id AS card_id,
    c.created_at AS card_created_at
  FROM card_requests r
  JOIN cards c ON c.owner_id = r.user_id AND c.created_at >= r.created_at
  WHERE r.status = 'PAID'
  ORDER BY r.id, c.created_at DESC
) matched
WHERE cr.id = matched.req_id;
