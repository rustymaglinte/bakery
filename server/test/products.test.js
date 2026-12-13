import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { loginAgent, setupTestApp } from "./helpers.js";

let ctx;
let admin;
let png;

beforeAll(async () => {
  ctx = await setupTestApp();
  admin = await loginAgent(ctx.app);
  png = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: "#c8a165" },
  })
    .png()
    .toBuffer();
});
afterAll(() => ctx.close());

// Every stored photo must belong to exactly one product (no orphans).
async function imageStats() {
  const { rows } = await ctx.pool.query(
    `SELECT (SELECT count(*) FROM product_images)::int AS images,
            (SELECT count(*) FROM products)::int AS products`,
  );
  return rows[0];
}

function createProduct(agent, fields, image = png, filename = "photo.png") {
  const req = agent.post("/api/products");
  for (const [k, v] of Object.entries(fields)) req.field(k, v);
  if (image) req.attach("image", image, { filename, contentType: "image/png" });
  return req;
}

const valid = {
  name: "Sourdough Loaf",
  description: "Naturally leavened, 24-hour ferment.",
  category: "breads",
  price: "8.50",
};

describe("public product API", () => {
  it("lists visible products without admin fields", async () => {
    const res = await request(ctx.app).get("/api/products");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(27);
    expect(res.body[0]).toEqual({
      id: expect.any(Number),
      category: "cakes",
      name: expect.any(String),
      description: expect.any(String),
      priceCents: expect.any(Number),
      imageUrl: expect.stringMatching(/^\/images\/[0-9a-f-]{36}$/),
      maxPerOrder: 2,
      requiresPrepayment: true,
    });
  });

  it("lists categories in display order", async () => {
    const res = await request(ctx.app).get("/api/categories");
    expect(res.body.map((c) => c.key)).toEqual(["cakes", "breads", "cookies", "pies", "muffins"]);
    expect(res.body[0]).toMatchObject({ defaultMaxPerOrder: 2, requiresPrepayment: true });
  });

  it("requires admin for the full listing", async () => {
    const res = await request(ctx.app).get("/api/products?include=removed");
    expect(res.status).toBe(401);
  });
});

describe("admin endpoints require login", () => {
  it.each([
    ["post", "/api/products"],
    ["patch", "/api/products/1"],
    ["delete", "/api/products/1"],
    ["post", "/api/products/1/restore"],
  ])("%s %s -> 401", async (method, url) => {
    const before = await imageStats();
    const res = await request(ctx.app)[method](url);
    expect(res.status).toBe(401);
    expect(await imageStats()).toEqual(before);
  });
});

describe("creating products", () => {
  it("creates a product and stores a resized WebP image", async () => {
    const res = await createProduct(admin, valid);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: "Sourdough Loaf",
      category: "breads",
      priceCents: 850,
      removedAt: null,
    });

    const img = await request(ctx.app).get(res.body.imageUrl).buffer(true);
    expect(img.status).toBe(200);
    expect(img.headers["content-type"]).toBe("image/webp");
    const meta = await sharp(img.body).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(1600);

    const pub = await request(ctx.app).get("/api/products");
    expect(pub.body.some((p) => p.id === res.body.id)).toBe(true);
  });

  it("reports every missing field", async () => {
    const res = await createProduct(admin, {}, null);
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(["category", "name", "price"]);
  });

  it("requires an image", async () => {
    const res = await createProduct(admin, valid, null);
    expect(res.status).toBe(400);
    expect(res.body.fields.image).toBeDefined();
  });

  it.each(["abc", "0", "0.00", "-1", "1.999", "100000"])("rejects price %s", async (p) => {
    const res = await createProduct(admin, { ...valid, price: p });
    expect(res.status).toBe(400);
    expect(res.body.fields.price).toBeDefined();
  });

  it("rejects an unknown category", async () => {
    const res = await createProduct(admin, { ...valid, category: "soups" });
    expect(res.status).toBe(400);
    expect(res.body.fields.category).toBe("Unknown category");
  });

  it("rejects a non-image file even when it claims to be a PNG", async () => {
    const before = await imageStats();
    const res = await createProduct(admin, valid, Buffer.from("not really a png"));
    expect(res.status).toBe(400);
    expect(res.body.fields.image).toBeDefined();
    expect(await imageStats()).toEqual(before);
  });

  it("rejects disallowed file types", async () => {
    const res = await admin
      .post("/api/products")
      .field(valid)
      .attach("image", Buffer.from("GIF89a"), { filename: "a.gif", contentType: "image/gif" });
    expect(res.status).toBe(400);
  });

  it("rejects images over 5 MB", async () => {
    const res = await createProduct(admin, valid, Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(res.status).toBe(413);
  });
});

describe("per-order limits", () => {
  it("applies category defaults and starter overrides", async () => {
    const products = (await request(ctx.app).get("/api/products")).body;
    const byName = Object.fromEntries(products.map((p) => [p.name, p]));
    expect(byName["Chocolate Drip Cake"]).toMatchObject({ maxPerOrder: 2, requiresPrepayment: true });
    expect(byName["Classic Apple Pie"]).toMatchObject({ maxPerOrder: 2, requiresPrepayment: false });
    expect(byName["Mini Apple Tarts (2)"].maxPerOrder).toBe(5);
    expect(byName["Croissant Basket (6)"].maxPerOrder).toBe(4);
    expect(byName["Crusty French Rolls (2)"].maxPerOrder).toBe(12);
    expect(byName["Banana Muffin"].maxPerOrder).toBe(24);
  });

  it("lets admins set and clear a product's limit", async () => {
    const set = await admin.patch("/api/products/10").field("maxPerOrder", "6");
    expect(set.body).toMatchObject({ maxPerOrder: 6, maxPerOrderOverride: 6 });
    const cleared = await admin.patch("/api/products/10").field("maxPerOrder", "");
    expect(cleared.body).toMatchObject({ maxPerOrder: 24, maxPerOrderOverride: null });
  });

  it.each(["0", "100", "2.5", "abc"])("rejects limit %s", async (value) => {
    const res = await admin.patch("/api/products/10").field("maxPerOrder", value);
    expect(res.status).toBe(400);
    expect(res.body.fields.maxPerOrder).toBeDefined();
  });

  it("uses the category default for new products unless one is given", async () => {
    const res = await createProduct(admin, { ...valid, maxPerOrder: "3" });
    expect(res.body).toMatchObject({ maxPerOrder: 3, maxPerOrderOverride: 3 });
  });
});

describe("editing products", () => {
  it("updates only the provided fields", async () => {
    const res = await admin.patch("/api/products/1").field("price", "49.99").field("name", "Orange Torte");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, name: "Orange Torte", priceCents: 4999, category: "cakes" });
    expect(res.body.description).toMatch(/mirror glaze/);
  });

  it("can move a product to another category", async () => {
    const res = await admin.patch("/api/products/1").field("category", "pies");
    expect(res.body.category).toBe("pies");
    await admin.patch("/api/products/1").field("category", "cakes");
  });

  it("replaces the image and deletes the old one in the same save", async () => {
    const before = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 2);
    const statsBefore = await imageStats();

    const res = await admin
      .patch("/api/products/2")
      .attach("image", png, { filename: "new.png", contentType: "image/png" });
    expect(res.status).toBe(200);
    expect(res.body.imageUrl).not.toBe(before.imageUrl);

    expect((await request(ctx.app).get(res.body.imageUrl)).status).toBe(200);
    expect((await request(ctx.app).get(before.imageUrl)).status).toBe(404);
    expect(await imageStats()).toEqual(statsBefore);
  });

  it("keeps product and photo unchanged when an edit fails", async () => {
    const before = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 5);
    const statsBefore = await imageStats();
    // Valid input that the database rejects mid-save: a temporary constraint
    // makes the product UPDATE fail after the new photo row was inserted.
    await ctx.pool.query("ALTER TABLE products ADD CONSTRAINT test_block CHECK (price_cents <> 1234)");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await admin
        .patch("/api/products/5")
        .field("price", "12.34")
        .attach("image", png, { filename: "new.png", contentType: "image/png" });
      expect(res.status).toBe(500);
    } finally {
      consoleError.mockRestore();
      await ctx.pool.query("ALTER TABLE products DROP CONSTRAINT test_block");
    }
    const after = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 5);
    expect(after).toEqual(before);
    expect(await imageStats()).toEqual(statsBefore);
  });

  it("handles concurrent photo replacements without leaving orphans", async () => {
    const replace = () =>
      admin
        .patch("/api/products/6")
        .attach("image", png, { filename: "new.png", contentType: "image/png" });
    const results = await Promise.all([replace(), replace(), replace()]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    const stats = await imageStats();
    expect(stats.images).toBe(stats.products);
  });

  it("validates edited fields", async () => {
    const res = await admin.patch("/api/products/1").field("name", "  ").field("price", "free");
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(["name", "price"]);
  });

  it.each(["99999", "abc", "-3"])("returns 404 for product id %s", async (id) => {
    const res = await admin.patch(`/api/products/${id}`).field("name", "x");
    expect(res.status).toBe(404);
  });
});

describe("serving images", () => {
  it("serves photos with long-lived caching and answers revalidation with 304", async () => {
    const [product] = (await request(ctx.app).get("/api/products")).body;
    const res = await request(ctx.app).get(product.imageUrl);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");

    const again = await request(ctx.app)
      .get(product.imageUrl)
      .set("If-None-Match", res.headers.etag);
    expect(again.status).toBe(304);
  });

  it.each(["/images/not-a-uuid", "/images/00000000-0000-4000-8000-000000000000"])(
    "returns 404 for %s",
    async (url) => {
      const res = await request(ctx.app).get(url);
      expect(res.status).toBe(404);
      expect(res.headers["cache-control"] ?? "").not.toMatch(/immutable/);
    },
  );
});

describe("removing and restoring products", () => {
  it("hides a removed product from the public site but keeps it for admins", async () => {
    expect((await admin.delete("/api/products/3")).status).toBe(204);

    const pub = await request(ctx.app).get("/api/products");
    expect(pub.body.some((p) => p.id === 3)).toBe(false);

    const all = await admin.get("/api/products?include=removed");
    const removed = all.body.find((p) => p.id === 3);
    expect(removed.removedAt).toEqual(expect.any(String));
  });

  it("is idempotent and keeps the first removal time", async () => {
    const first = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 3);
    expect((await admin.delete("/api/products/3")).status).toBe(204);
    const second = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 3);
    expect(second.removedAt).toBe(first.removedAt);
  });

  it("restores a removed product", async () => {
    const res = await admin.post("/api/products/3/restore");
    expect(res.status).toBe(200);
    expect(res.body.removedAt).toBeNull();
    const pub = await request(ctx.app).get("/api/products");
    expect(pub.body.some((p) => p.id === 3)).toBe(true);
  });

  it("returns 404 for unknown products", async () => {
    expect((await admin.delete("/api/products/99999")).status).toBe(404);
    expect((await admin.post("/api/products/99999/restore")).status).toBe(404);
  });

  it("keeps the photo of a removed product", async () => {
    const product = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 3);
    await admin.delete("/api/products/3");
    expect((await request(ctx.app).get(product.imageUrl)).status).toBe(200);
    await admin.post("/api/products/3/restore");
  });

  it("blocks cross-origin removal", async () => {
    const res = await admin.delete("/api/products/4").set("Origin", "https://evil.example");
    expect(res.status).toBe(403);
  });
});
