const ORDER_COLUMNS = `
  id, number, token_nonce, status, payment_method, payment_status, customer_name, customer_email,
  customer_phone, notes, pickup_date, pickup_hour, total_cents, stripe_session_id,
  stripe_payment_intent_id, checkout_started_at, cancel_reason, created_at, updated_at`;

export async function insertOrder(db, order) {
  const { rows } = await db.query(
    `INSERT INTO orders (number, token_nonce, token_hash, status, payment_method, customer_name,
       customer_email, customer_phone, notes, pickup_date, pickup_hour, total_cents, idempotency_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     ON CONFLICT (number) DO NOTHING
     RETURNING ${ORDER_COLUMNS}`,
    [
      order.number,
      order.tokenNonce,
      order.tokenHash,
      order.status,
      order.paymentMethod,
      order.customerName,
      order.customerEmail,
      order.customerPhone,
      order.notes,
      order.pickupDate,
      order.pickupHour,
      order.totalCents,
      order.idempotencyKey,
    ],
  );
  // null when the random order number was already taken
  return rows[0] ?? null;
}

export async function insertOrderItems(db, orderId, lines) {
  for (const line of lines) {
    await db.query(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
       VALUES ($1, $2, $3, $4, $5)`,
      [orderId, line.productId, line.productName, line.unitPriceCents, line.quantity],
    );
  }
}

export async function getOrderItems(db, orderId) {
  const { rows } = await db.query(
    `SELECT product_id, product_name, unit_price_cents, quantity
     FROM order_items WHERE order_id = $1 ORDER BY id`,
    [orderId],
  );
  return rows;
}

export async function findOrderByTokenHash(db, tokenHash) {
  const { rows } = await db.query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE token_hash = $1`, [
    tokenHash,
  ]);
  return rows[0] ?? null;
}

export async function findOrderByIdempotencyKey(db, key) {
  const { rows } = await db.query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE idempotency_key = $1`, [
    key,
  ]);
  return rows[0] ?? null;
}

export async function findOrderByStripeSession(db, sessionId, { lock = false } = {}) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE stripe_session_id = $1 ${lock ? "FOR UPDATE" : ""}`,
    [sessionId],
  );
  return rows[0] ?? null;
}

export async function findOrderById(db, id) {
  const { rows } = await db.query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

// Records a new checkout session only if the order still has the session the
// caller saw, so two concurrent "complete payment" clicks can't overwrite each
// other's session. Returns true when this caller's session was stored.
export async function swapCheckoutSession(db, orderId, expectedSessionId, newSessionId) {
  const { rowCount } = await db.query(
    `UPDATE orders SET stripe_session_id = $3, checkout_started_at = now(), updated_at = now()
     WHERE id = $1 AND status = 'pending_payment' AND stripe_session_id IS NOT DISTINCT FROM $2`,
    [orderId, expectedSessionId, newSessionId],
  );
  return rowCount === 1;
}

export async function lockOrder(db, id) {
  const { rows } = await db.query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1 FOR UPDATE`, [
    id,
  ]);
  return rows[0] ?? null;
}

const UPDATABLE = {
  status: "status",
  paymentStatus: "payment_status",
  stripeSessionId: "stripe_session_id",
  stripePaymentIntentId: "stripe_payment_intent_id",
  cancelReason: "cancel_reason",
};

export async function updateOrder(db, id, changes) {
  const sets = [];
  const values = [];
  for (const [field, column] of Object.entries(UPDATABLE)) {
    if (changes[field] !== undefined) {
      values.push(changes[field]);
      sets.push(`${column} = $${values.length}`);
    }
  }
  values.push(id);
  const { rows } = await db.query(
    `UPDATE orders SET ${sets.join(", ")}, updated_at = now() WHERE id = $${values.length}
     RETURNING ${ORDER_COLUMNS}`,
    values,
  );
  return rows[0];
}

// Serializes order placement per customer so the "pay at pickup" limits can't
// be bypassed by sending several orders at once.
export async function lockCustomer(db, email, phone) {
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1)), pg_advisory_xact_lock(hashtext($2))", [
    `email:${email.toLowerCase()}`,
    `phone:${phone}`,
  ]);
}

export async function hasNoShow(db, email, phone) {
  const { rows } = await db.query(
    `SELECT 1 FROM orders
     WHERE status = 'no_show' AND (lower(customer_email) = lower($1) OR customer_phone = $2)
     LIMIT 1`,
    [email, phone],
  );
  return rows.length > 0;
}

export async function hasOpenPayAtPickupOrder(db, email, phone, today) {
  const { rows } = await db.query(
    `SELECT 1 FROM orders
     WHERE payment_method = 'pickup' AND payment_status = 'unpaid'
       AND status IN ('confirmed', 'ready') AND pickup_date >= $3
       AND (lower(customer_email) = lower($1) OR customer_phone = $2)
     LIMIT 1`,
    [email, phone, today],
  );
  return rows.length > 0;
}

// Orders whose current checkout started more than `olderThanMinutes` ago.
export async function findStalePendingOrders(db, olderThanMinutes) {
  const { rows } = await db.query(
    `SELECT id, stripe_session_id FROM orders
     WHERE status = 'pending_payment'
       AND COALESCE(checkout_started_at, created_at) < now() - make_interval(mins => $1)
     ORDER BY id LIMIT 50`,
    [olderThanMinutes],
  );
  return rows;
}

// Cancelled orders still holding an online payment.
export async function findRefundsOwed(db) {
  const { rows } = await db.query(
    `SELECT id FROM orders
     WHERE status = 'cancelled' AND payment_method = 'online' AND payment_status = 'paid'
     ORDER BY id LIMIT 50`,
  );
  return rows;
}

export async function listOrdersForDate(db, date) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE pickup_date = $1 ORDER BY pickup_hour, id`,
    [date],
  );
  return rows;
}

export async function getItemsForOrders(db, orderIds) {
  const { rows } = await db.query(
    `SELECT order_id, product_id, product_name, unit_price_cents, quantity
     FROM order_items WHERE order_id = ANY($1) ORDER BY id`,
    [orderIds],
  );
  return rows;
}

// Number of open orders per pickup date in a range (for the admin date picker).
export async function countOpenOrdersByDate(db, from, to) {
  const { rows } = await db.query(
    `SELECT pickup_date AS date, count(*)::int AS orders FROM orders
     WHERE pickup_date BETWEEN $1 AND $2 AND status IN ('confirmed', 'ready')
     GROUP BY pickup_date ORDER BY pickup_date`,
    [from, to],
  );
  return rows;
}
