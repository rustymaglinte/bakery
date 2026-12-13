import useProducts from "../hooks/useProducts";
import { useCart } from "./cartContext";

// Joins the cart with current product data.
export default function useCartLines() {
  const cart = useCart();
  const { products, loading, error } = useProducts();
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = [];
  const unavailable = [];
  for (const item of cart.items) {
    const product = byId.get(item.productId);
    if (product) lines.push({ product, quantity: Math.min(item.quantity, product.maxPerOrder) });
    else unavailable.push(item.productId);
  }

  return {
    cart,
    lines,
    // Items that are no longer sold (only known once products have loaded)
    unavailable: loading || error ? [] : unavailable,
    subtotalCents: lines.reduce((sum, l) => sum + l.product.priceCents * l.quantity, 0),
    requiresPrepayment: lines.some((l) => l.product.requiresPrepayment),
    loading,
    error,
  };
}
