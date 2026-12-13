import { Router } from "express";
import { z } from "zod";
import { HttpError, notFound } from "../lib/httpError.js";
import { deleteImage, imageUpload, saveProductImage } from "../lib/images.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { getCategoryIdByKey } from "../repos/categories.js";
import {
  getProduct,
  insertProduct,
  listAllProducts,
  listVisibleProducts,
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
};

const createSchema = z.object({
  ...productFields,
  description: productFields.description.default(""),
});
const updateSchema = z.object(productFields).partial();
const idSchema = z.coerce.number().int().positive();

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

export function productsRouter({ config, pool }) {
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

    const imageFile = await saveProductImage(req.file.buffer, config.uploadDir);
    try {
      const row = await insertProduct(pool, {
        categoryId,
        name: data.name,
        description: data.description,
        priceCents: data.price,
        imageFile,
      });
      res.status(201).json(adminJson(row));
    } catch (err) {
      await deleteImage(config.uploadDir, imageFile);
      throw err;
    }
  });

  router.patch("/:id", requireAdmin, imageUpload, async (req, res) => {
    const id = parseId(req.params.id);
    const data = updateSchema.parse(req.body ?? {});
    const existing = await getProduct(pool, id);
    if (!existing) throw notFound("Product");

    const changes = {
      name: data.name,
      description: data.description,
      priceCents: data.price,
      categoryId: data.category ? await resolveCategoryId(pool, data.category) : undefined,
    };
    if (req.file) changes.imageFile = await saveProductImage(req.file.buffer, config.uploadDir);

    let row;
    try {
      row = await updateProduct(pool, id, changes);
    } catch (err) {
      if (changes.imageFile) await deleteImage(config.uploadDir, changes.imageFile);
      throw err;
    }
    // The old image is no longer referenced once the new one is saved.
    if (changes.imageFile) await deleteImage(config.uploadDir, existing.image_file);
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
