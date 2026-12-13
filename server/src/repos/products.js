const SELECT_PRODUCT = `
  SELECT p.id, c.key AS category, p.name, p.description, p.price_cents,
         p.image_file, p.created_at, p.updated_at, p.removed_at
  FROM products p
  JOIN categories c ON c.id = p.category_id`;

export function toProductJson(row, { includeAdminFields = false } = {}) {
  const product = {
    id: row.id,
    category: row.category,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    imageUrl: `/uploads/${row.image_file}`,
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
