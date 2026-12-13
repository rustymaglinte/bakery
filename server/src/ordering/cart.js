// Turns the requested items into priced order lines using current product data.
// Prices always come from the database; the client only sends IDs and quantities.

// items: [{ productId, quantity }]
// products: rows from the database (id, name, price_cents, removed_at,
//           effective_max_per_order, requires_prepayment)
// Returns { lines, totalCents, requiresPrepayment } or { errors: { items: [...] } }.
export function priceCart(items, products) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const quantities = new Map();
  for (const { productId, quantity } of items) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  const problems = [];
  const lines = [];
  for (const [productId, quantity] of quantities) {
    const product = byId.get(productId);
    if (!product || product.removed_at) {
      problems.push(
        product
          ? `${product.name} is no longer available`
          : "An item in your order is no longer available",
      );
      continue;
    }
    if (quantity > product.effective_max_per_order) {
      problems.push(
        `You can order up to ${product.effective_max_per_order} of ${product.name} per order`,
      );
      continue;
    }
    lines.push({
      productId,
      productName: product.name,
      unitPriceCents: product.price_cents,
      quantity,
      requiresPrepayment: product.requires_prepayment,
    });
  }

  if (problems.length > 0) return { errors: { items: problems } };
  if (lines.length === 0) return { errors: { items: ["Your order is empty"] } };

  return {
    lines,
    totalCents: lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0),
    requiresPrepayment: lines.some((l) => l.requiresPrepayment),
  };
}
