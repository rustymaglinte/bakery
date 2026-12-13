import { useEffect } from "react";
import useProducts from "../hooks/useProducts";
import { useCart } from "./cartContext";

// Joins the cart with current product data, and keeps the stored cart in line
// with what is actually on sale (removed products, lowered limits).
export default function useCartLines() {
  const cart = useCart();
  const { products, loading, error, reload } = useProducts();
  const { reconcile } = cart;

  useEffect(() => {
    if (!loading && !error) reconcile(products);
  }, [products, loading, error, reconcile]);

  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = [];
  for (const item of cart.items) {
    const product = byId.get(item.productId);
    if (product) lines.push({ product, quantity: Math.min(item.quantity, product.maxPerOrder) });
  }

  return {
    cart,
    lines,
    subtotalCents: lines.reduce((sum, l) => sum + l.product.priceCents * l.quantity, 0),
    requiresPrepayment: lines.some((l) => l.product.requiresPrepayment),
    loading,
    error,
    reload,
  };
}
