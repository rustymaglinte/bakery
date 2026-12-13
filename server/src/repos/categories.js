export async function listCategories(db) {
  const { rows } = await db.query(
    `SELECT key, label, heading, default_max_per_order, requires_prepayment
     FROM categories ORDER BY sort_order, id`,
  );
  return rows.map((r) => ({
    key: r.key,
    label: r.label,
    heading: r.heading,
    defaultMaxPerOrder: r.default_max_per_order,
    requiresPrepayment: r.requires_prepayment,
  }));
}

export async function getCategoryIdByKey(db, key) {
  const { rows } = await db.query("SELECT id FROM categories WHERE key = $1", [key]);
  return rows[0]?.id ?? null;
}
