export async function listCategories(db) {
  const { rows } = await db.query(
    "SELECT key, label, heading FROM categories ORDER BY sort_order, id",
  );
  return rows;
}

export async function getCategoryIdByKey(db, key) {
  const { rows } = await db.query("SELECT id FROM categories WHERE key = $1", [key]);
  return rows[0]?.id ?? null;
}
