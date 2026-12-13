import { randomUUID } from "node:crypto";

export async function insertImage(db, { data, contentType }) {
  const id = randomUUID();
  await db.query("INSERT INTO product_images (id, content_type, data) VALUES ($1, $2, $3)", [
    id,
    contentType,
    data,
  ]);
  return id;
}

export async function getImage(db, id) {
  const { rows } = await db.query(
    "SELECT content_type, data FROM product_images WHERE id = $1",
    [id],
  );
  return rows[0] ?? null;
}

export async function deleteImage(db, id) {
  await db.query("DELETE FROM product_images WHERE id = $1", [id]);
}
