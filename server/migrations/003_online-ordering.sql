-- Up Migration

-- Per-order limits and prepayment rules
ALTER TABLE categories
  ADD COLUMN default_max_per_order integer NOT NULL DEFAULT 24
    CHECK (default_max_per_order BETWEEN 1 AND 99),
  ADD COLUMN requires_prepayment boolean NOT NULL DEFAULT false;

-- NULL means "use the category default"
ALTER TABLE products
  ADD COLUMN max_per_order integer CHECK (max_per_order BETWEEN 1 AND 99);

UPDATE categories SET default_max_per_order = 2, requires_prepayment = true WHERE key = 'cakes';
UPDATE categories SET default_max_per_order = 2 WHERE key = 'pies';

-- Starter products that differ from their category default
UPDATE products SET max_per_order = 5
  WHERE name IN ('Mini Apple Tarts (2)', 'Fruit & Prune Tartlet');
UPDATE products SET max_per_order = 4
  WHERE name IN ('Croissant Basket (6)', 'Cream Puffs (6)');
UPDATE products SET max_per_order = 12
  WHERE name = 'Crusty French Rolls (2)';

CREATE TABLE orders (
  id              serial PRIMARY KEY,
  -- Short code read out at the counter, e.g. MB-7K3Q2
  number          text NOT NULL UNIQUE,
  -- The "manage your order" link token is HMAC(server secret, token_nonce).
  -- Only the nonce and a SHA-256 of the token are stored, so the database
  -- alone can't produce working links, but the server can re-create the link
  -- for later emails (e.g. after online payment).
  token_nonce     text NOT NULL,
  token_hash      text NOT NULL UNIQUE,
  status          text NOT NULL CHECK (status IN
                    ('pending_payment', 'confirmed', 'ready', 'picked_up', 'cancelled', 'no_show')),
  payment_method  text NOT NULL CHECK (payment_method IN ('online', 'pickup')),
  payment_status  text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  customer_name   text NOT NULL CHECK (char_length(customer_name) BETWEEN 1 AND 100),
  customer_email  text NOT NULL CHECK (char_length(customer_email) <= 254),
  -- Digits only, for matching repeat customers
  customer_phone  text NOT NULL CHECK (customer_phone ~ '^[0-9]{7,15}$'),
  notes           text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  pickup_date     date NOT NULL,
  pickup_hour     smallint NOT NULL CHECK (pickup_hour BETWEEN 0 AND 23),
  total_cents     integer NOT NULL CHECK (total_cents > 0),
  idempotency_key uuid NOT NULL UNIQUE,
  stripe_session_id        text UNIQUE,
  stripe_payment_intent_id text,
  cancel_reason   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_pickup_idx ON orders (pickup_date, status);
CREATE INDEX orders_email_idx ON orders (lower(customer_email));
CREATE INDEX orders_phone_idx ON orders (customer_phone);
CREATE INDEX orders_pending_payment_idx ON orders (created_at) WHERE status = 'pending_payment';

CREATE TABLE order_items (
  id               serial PRIMARY KEY,
  order_id         integer NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id       integer NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  -- Copies taken when the order is placed; later product edits don't change orders
  product_name     text NOT NULL,
  unit_price_cents integer NOT NULL CHECK (unit_price_cents > 0),
  quantity         integer NOT NULL CHECK (quantity BETWEEN 1 AND 99)
);

CREATE INDEX order_items_order_idx ON order_items (order_id);

-- Emails are queued in the same transaction as the change that causes them,
-- then delivered (with retries) by a background worker.
CREATE TABLE email_outbox (
  id              serial PRIMARY KEY,
  to_address      text NOT NULL,
  subject         text NOT NULL,
  text_body       text NOT NULL,
  html_body       text NOT NULL,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  attempts        integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz
);

CREATE INDEX email_outbox_due_idx ON email_outbox (next_attempt_at) WHERE status = 'pending';

-- Down Migration

DROP TABLE email_outbox;
DROP TABLE order_items;
DROP TABLE orders;
ALTER TABLE products DROP COLUMN max_per_order;
ALTER TABLE categories DROP COLUMN requires_prepayment, DROP COLUMN default_max_per_order;
