-- Up Migration

CREATE TABLE categories (
  id         serial PRIMARY KEY,
  key        text NOT NULL UNIQUE CHECK (key ~ '^[a-z0-9-]+$'),
  label      text NOT NULL,
  heading    text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id          serial PRIMARY KEY,
  category_id integer NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  -- File name inside the uploads directory, e.g. "3f2a....webp"
  image_file  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  -- Set when an admin removes the product from public view
  removed_at  timestamptz
);

CREATE INDEX products_visible_by_category_idx ON products (category_id) WHERE removed_at IS NULL;

CREATE TABLE admins (
  id            serial PRIMARY KEY,
  email         text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX admins_email_lower_idx ON admins (lower(email));

-- Session store used by connect-pg-simple
CREATE TABLE session (
  sid    varchar NOT NULL PRIMARY KEY,
  sess   json NOT NULL,
  expire timestamp(6) NOT NULL
);

CREATE INDEX session_expire_idx ON session (expire);

-- Down Migration

DROP TABLE session;
DROP TABLE admins;
DROP TABLE products;
DROP TABLE categories;
