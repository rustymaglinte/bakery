import { describe, expect, it } from "vitest";
import { validateProduct } from "./productValidation";

const values = { name: "Rye Loaf", category: "breads", description: "", price: "6.50" };
const png = (size = 1000) => ({ type: "image/png", size });

describe("validateProduct", () => {
  it("accepts a valid new product", () => {
    expect(validateProduct(values, png(), { requireImage: true })).toEqual({});
  });

  it("allows editing without a new image", () => {
    expect(validateProduct(values, null, { requireImage: false })).toEqual({});
  });

  it("requires name, category, price and image", () => {
    const errors = validateProduct(
      { name: " ", category: "", description: "", price: "" },
      null,
      { requireImage: true },
    );
    expect(Object.keys(errors).sort()).toEqual(["category", "image", "name", "price"]);
  });

  it.each(["abc", "0", "0.00", "-2", "1.234", "100000"])("rejects price %s", (price) => {
    expect(validateProduct({ ...values, price }, null, { requireImage: false }).price).toBeDefined();
  });

  it("rejects long text", () => {
    const errors = validateProduct(
      { ...values, name: "x".repeat(101), description: "y".repeat(501) },
      null,
      { requireImage: false },
    );
    expect(errors.name).toBeDefined();
    expect(errors.description).toBeDefined();
  });

  it("rejects wrong image types and oversized images", () => {
    expect(validateProduct(values, { type: "image/gif", size: 10 }, { requireImage: true }).image).toMatch(/JPEG/);
    expect(validateProduct(values, png(5 * 1024 * 1024 + 1), { requireImage: true }).image).toMatch(/5 MB/);
  });
});
