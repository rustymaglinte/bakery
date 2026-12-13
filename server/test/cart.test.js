import { describe, expect, it } from "vitest";
import { priceCart } from "../src/ordering/cart.js";

const product = (id, overrides = {}) => ({
  id,
  name: `Product ${id}`,
  price_cents: 250,
  removed_at: null,
  effective_max_per_order: 24,
  requires_prepayment: false,
  ...overrides,
});

const products = [
  product(1, { name: "Chocolate Drip Cake", price_cents: 5500, effective_max_per_order: 2, requires_prepayment: true }),
  product(2, { name: "Banana Muffin", price_cents: 350 }),
  product(3, { name: "Old Cake", removed_at: new Date() }),
];

describe("priceCart", () => {
  it("prices lines from product data and totals them", () => {
    const result = priceCart(
      [
        { productId: 2, quantity: 6 },
        { productId: 1, quantity: 1 },
      ],
      products,
    );
    expect(result.totalCents).toBe(6 * 350 + 5500);
    expect(result.lines).toEqual([
      { productId: 2, productName: "Banana Muffin", unitPriceCents: 350, quantity: 6, requiresPrepayment: false },
      { productId: 1, productName: "Chocolate Drip Cake", unitPriceCents: 5500, quantity: 1, requiresPrepayment: true },
    ]);
    expect(result.requiresPrepayment).toBe(true);
  });

  it("merges repeated products before checking limits", () => {
    const result = priceCart(
      [
        { productId: 1, quantity: 1 },
        { productId: 1, quantity: 2 },
      ],
      products,
    );
    expect(result.errors.items).toEqual(["You can order up to 2 of Chocolate Drip Cake per order"]);
  });

  it("allows exactly the limit", () => {
    expect(priceCart([{ productId: 2, quantity: 24 }], products).totalCents).toBe(24 * 350);
    expect(priceCart([{ productId: 2, quantity: 25 }], products).errors).toBeDefined();
  });

  it("rejects removed and unknown products", () => {
    const result = priceCart(
      [
        { productId: 3, quantity: 1 },
        { productId: 99, quantity: 1 },
      ],
      products,
    );
    expect(result.errors.items).toEqual([
      "Old Cake is no longer available",
      "An item in your order is no longer available",
    ]);
  });

  it("rejects an empty order", () => {
    expect(priceCart([], products).errors.items).toEqual(["Your order is empty"]);
  });

  it("does not require prepayment without cakes", () => {
    expect(priceCart([{ productId: 2, quantity: 1 }], products).requiresPrepayment).toBe(false);
  });
});
