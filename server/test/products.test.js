import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

const uploadFiles = () => fs.readdir(ctx.uploadDir);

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
      imageUrl: expect.stringMatching(/^\/uploads\/.+\.webp$/),
    });
  });

  it("lists categories in display order", async () => {
    const res = await request(ctx.app).get("/api/categories");
    expect(res.body.map((c) => c.key)).toEqual(["cakes", "breads", "cookies", "pies", "muffins"]);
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
    const before = await uploadFiles();
    const res = await request(ctx.app)[method](url);
    expect(res.status).toBe(401);
    expect(await uploadFiles()).toEqual(before);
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

    const file = path.join(ctx.uploadDir, path.basename(res.body.imageUrl));
    const meta = await sharp(file).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(1600);

    const img = await request(ctx.app).get(res.body.imageUrl);
    expect(img.status).toBe(200);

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
    const before = await uploadFiles();
    const res = await createProduct(admin, valid, Buffer.from("not really a png"));
    expect(res.status).toBe(400);
    expect(res.body.fields.image).toBeDefined();
    expect(await uploadFiles()).toEqual(before);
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

  it("replaces the image and deletes the old file", async () => {
    const before = (await admin.get("/api/products?include=removed")).body.find((p) => p.id === 2);
    const oldFile = path.basename(before.imageUrl);

    const res = await admin
      .patch("/api/products/2")
      .attach("image", png, { filename: "new.png", contentType: "image/png" });
    expect(res.status).toBe(200);
    expect(res.body.imageUrl).not.toBe(before.imageUrl);

    const files = await uploadFiles();
    expect(files).not.toContain(oldFile);
    expect(files).toContain(path.basename(res.body.imageUrl));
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

  it("blocks cross-origin removal", async () => {
    const res = await admin.delete("/api/products/4").set("Origin", "https://evil.example");
    expect(res.status).toBe(403);
  });
});
