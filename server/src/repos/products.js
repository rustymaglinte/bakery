const SELECT_PRODUCT = `
  SELECT p.id, c.key AS category, p.name, p.description, p.price_cents,
         p.image_id, p.created_at, p.updated_at, p.removed_at
  FROM products p
  JOIN categories c ON c.id = p.category_id`;

export function toProductJson(row, { includeAdminFields = false } = {}) {
  const product = {
    id: row.id,
    category: row.category,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    imageUrl: `/images/${row.image_id}`,
  };
  if (includeAdminFields) {
    product.createdAt = row.created_at;
    product.updatedAt = row.updated_at;
    product.removedAt = row.removed_at;
  }
  return product;
}

// Public listing: only products currently on sale.
export async function listVisibleProducts(db) {
  const { rows } = await db.query(
    `${SELECT_PRODUCT} WHERE p.removed_at IS NULL ORDER BY c.sort_order, p.id`,
  );
  return rows;
}

// Admin listing: everything, including removed products.
export async function listAllProducts(db) {
  const { rows } = await db.query(`${SELECT_PRODUCT} ORDER BY c.sort_order, p.id`);
  return rows;
}

export async function getProduct(db, id) {
  const { rows } = await db.query(`${SELECT_PRODUCT} WHERE p.id = $1`, [id]);
  return rows[0] ?? null;
}

// Locks the product row until the transaction ends, so concurrent edits of the
// same product run one after another (and always see the current image).
export async function lockProduct(db, id) {
  const { rows } = await db.query("SELECT id, image_id FROM products WHERE id = $1 FOR UPDATE", [
    id,
  ]);
  return rows[0] ?? null;
}

export async function insertProduct(db, { categoryId, name, description, priceCents, imageId }) {
  const { rows } = await db.query(
    `INSERT INTO products (category_id, name, description, price_cents, image_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [categoryId, name, description, priceCents, imageId],
  );
  return getProduct(db, rows[0].id);
}

const UPDATABLE_COLUMNS = {
  categoryId: "category_id",
  name: "name",
  description: "description",
  priceCents: "price_cents",
  imageId: "image_id",
};

// Updates only the provided fields. Returns the updated row, or null if missing.
export async function updateProduct(db, id, changes) {
  const sets = [];
  const values = [];
  for (const [field, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (changes[field] !== undefined) {
      values.push(changes[field]);
      sets.push(`${column} = $${values.length}`);
    }
  }
  if (sets.length === 0) return getProduct(db, id);
  values.push(id);
  const { rowCount } = await db.query(
    `UPDATE products SET ${sets.join(", ")}, updated_at = now() WHERE id = $${values.length}`,
    values,
  );
  return rowCount ? getProduct(db, id) : null;
}

// Hides a product from the public site. Idempotent: keeps the first removal time.
export async function removeProduct(db, id) {
  const { rowCount } = await db.query(
    "UPDATE products SET removed_at = COALESCE(removed_at, now()) WHERE id = $1",
    [id],
  );
  return rowCount > 0;
}

export async function restoreProduct(db, id) {
  const { rowCount } = await db.query(
    "UPDATE products SET removed_at = NULL, updated_at = now() WHERE id = $1",
    [id],
  );
  return rowCount ? getProduct(db, id) : null;
}
