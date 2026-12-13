import { useCallback, useEffect, useMemo, useState } from "react";
import { CartContext } from "./cartContext";

const STORAGE_KEY = "bakery.cart.v1";

// Only product IDs and quantities are kept in the browser; names and prices
// always come from the API, and the server re-checks everything at checkout.
function loadItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((i) => Number.isInteger(i?.productId) && Number.isInteger(i?.quantity) && i.quantity > 0)
      : [];
  } catch {
    return [];
  }
}

export default function CartProvider({ children }) {
  const [items, setItems] = useState(loadItems);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // storage unavailable (private mode): the cart just won't persist
    }
  }, [items]);

  const setQuantity = useCallback((productId, quantity, max = 99) => {
    const q = Math.max(0, Math.min(quantity, max));
    setItems((current) => {
      const rest = current.filter((i) => i.productId !== productId);
      if (q === 0) return rest;
      const existing = current.find((i) => i.productId === productId);
      return existing
        ? current.map((i) => (i.productId === productId ? { productId, quantity: q } : i))
        : [...rest, { productId, quantity: q }];
    });
  }, []);

  const remove = useCallback((productId) => setQuantity(productId, 0), [setQuantity]);
  const clear = useCallback(() => setItems([]), []);

  // Brings the cart in line with what is on sale now: drops products that are
  // no longer sold and lowers quantities above a product's current limit.
  const [adjusted, setAdjusted] = useState(false);
  const reconcile = useCallback(
    (products) => {
      const byId = new Map(products.map((p) => [p.id, p]));
      const next = items
        .filter((i) => byId.has(i.productId))
        .map((i) => ({ ...i, quantity: Math.min(i.quantity, byId.get(i.productId).maxPerOrder) }));
      const changed =
        next.length !== items.length || next.some((i, n) => i.quantity !== items[n].quantity);
      if (!changed) return;
      setItems(next);
      setAdjusted(true);
    },
    [items],
  );
  const dismissAdjusted = useCallback(() => setAdjusted(false), []);

  const value = useMemo(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      quantityOf: (productId) => items.find((i) => i.productId === productId)?.quantity ?? 0,
      setQuantity,
      remove,
      clear,
      reconcile,
      adjusted,
      dismissAdjusted,
    }),
    [items, setQuantity, remove, clear, reconcile, adjusted, dismissAdjusted],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
