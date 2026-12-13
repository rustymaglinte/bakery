import { Router } from "express";
import { z } from "zod";
import { HttpError, notFound } from "../lib/httpError.js";
import { imageUpload, processProductImage } from "../lib/images.js";
import { withTransaction } from "../db/transaction.js";
import { deleteImage, insertImage } from "../repos/images.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { getCategoryIdByKey } from "../repos/categories.js";
import {
  insertProduct,
  listAllProducts,
  listVisibleProducts,
  lockProduct,
  removeProduct,
  restoreProduct,
  toProductJson,
  updateProduct,
} from "../repos/products.js";

// Prices arrive as dollar strings ("4.50") from the form and are stored as cents.
const price = z
  .string({ error: "Price is required" })
  .trim()
  .regex(/^\d{1,5}(\.\d{1,2})?$/, "Enter a price like 4.50 (up to 99999.99)")
  .transform((s) => Math.round(Number(s) * 100))
  .refine((cents) => cents > 0, "Price must be greater than zero");

const productFields = {
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or fewer"),
  description: z.string().trim().max(500, "Description must be 500 characters or fewer"),
  category: z.string({ error: "Category is required" }).trim().min(1, "Category is required"),
  price,
  // Blank = use the category default
  maxPerOrder: z
    .string()
    .trim()
    .regex(/^(\d{1,2})?$/, "Enter a whole number from 1 to 99, or leave blank")
    .transform((s) => (s === "" ? null : Number(s)))
    .refine((n) => n === null || (n >= 1 && n <= 99), "Enter a whole number from 1 to 99"),
};

const createSchema = z.object({
  ...productFields,
  description: productFields.description.default(""),
  // zod v4 defaults skip the transform, so give the transformed value
  maxPerOrder: productFields.maxPerOrder.default(null),
});
const updateSchema = z.object(productFields).partial();
const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

function parseId(raw) {
  const result = idSchema.safeParse(raw);
  if (!result.success) throw notFound("Product");
  return result.data;
}

async function resolveCategoryId(pool, key) {
  const id = await getCategoryIdByKey(pool, key);
  if (!id) throw new HttpError(400, "Validation failed", { category: "Unknown category" });
  return id;
}

const adminJson = (row) => toProductJson(row, { includeAdminFields: true });

export function productsRouter({ pool }) {
  const router = Router();

  // Public: products on sale. Admins can add ?include=removed to see everything.
  router.get("/", async (req, res) => {
    if (req.query.include === "removed") {
      if (!req.session?.adminId) throw new HttpError(401, "Authentication required");
      return res.json((await listAllProducts(pool)).map(adminJson));
    }
    const rows = await listVisibleProducts(pool);
    return res.json(rows.map((row) => toProductJson(row)));
  });

  router.post("/", requireAdmin, imageUpload, async (req, res) => {
    const data = createSchema.parse(req.body ?? {});
    const categoryId = await resolveCategoryId(pool, data.category);
    if (!req.file) {
      throw new HttpError(400, "Validation failed", { image: "An image is required" });
    }
    // CPU-heavy image work happens before the transaction opens.
    const image = await processProductImage(req.file.buffer);

    // Photo and product are saved together, or not at all.
    const row = await withTransaction(pool, async (tx) => {
      const imageId = await insertImage(tx, image);
      return insertProduct(tx, {
        categoryId,
        name: data.name,
        description: data.description,
        priceCents: data.price,
        imageId,
        maxPerOrder: data.maxPerOrder,
      });
    });
    res.status(201).json(adminJson(row));
  });

  router.patch("/:id", requireAdmin, imageUpload, async (req, res) => {
    const id = parseId(req.params.id);
    const data = updateSchema.parse(req.body ?? {});
    const categoryId = data.category ? await resolveCategoryId(pool, data.category) : undefined;
    const image = req.file ? await processProductImage(req.file.buffer) : null;

    const row = await withTransaction(pool, async (tx) => {
      const current = await lockProduct(tx, id);
      if (!current) throw notFound("Product");

      const changes = {
        name: data.name,
        description: data.description,
        priceCents: data.price,
        categoryId,
        maxPerOrder: data.maxPerOrder,
      };
      if (image) changes.imageId = await insertImage(tx, image);
      const updated = await updateProduct(tx, id, changes);
      // The old photo is no longer referenced; it goes in the same transaction.
      if (image) await deleteImage(tx, current.image_id);
      return updated;
    });
    res.json(adminJson(row));
  });

  // "Delete" hides the product from the public site; it can be restored.
  router.delete("/:id", requireAdmin, async (req, res) => {
    const id = parseId(req.params.id);
    if (!(await removeProduct(pool, id))) throw notFound("Product");
    res.status(204).end();
  });

  router.post("/:id/restore", requireAdmin, async (req, res) => {
    const id = parseId(req.params.id);
    const row = await restoreProduct(pool, id);
    if (!row) throw notFound("Product");
    res.json(adminJson(row));
  });

  return router;
}
