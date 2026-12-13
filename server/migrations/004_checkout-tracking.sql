-- Up Migration

-- When the current Stripe checkout session was started. Staleness checks use
-- this rather than the order's creation time, so a resumed checkout isn't
-- expired while the customer is still paying.
ALTER TABLE orders ADD COLUMN checkout_started_at timestamptz;
UPDATE orders SET checkout_started_at = created_at WHERE stripe_session_id IS NOT NULL;

DROP INDEX orders_pending_payment_idx;
CREATE INDEX orders_pending_payment_idx ON orders (COALESCE(checkout_started_at, created_at))
  WHERE status = 'pending_payment';

-- Cancelled orders that still hold an online payment (refund owed)
CREATE INDEX orders_refund_owed_idx ON orders (id)
  WHERE status = 'cancelled' AND payment_method = 'online' AND payment_status = 'paid';

-- Down Migration

DROP INDEX orders_refund_owed_idx;
DROP INDEX orders_pending_payment_idx;
CREATE INDEX orders_pending_payment_idx ON orders (created_at) WHERE status = 'pending_payment';
ALTER TABLE orders DROP COLUMN checkout_started_at;
