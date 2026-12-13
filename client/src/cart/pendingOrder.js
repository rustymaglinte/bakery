// Remembers an order that was sent to Stripe but not yet paid, so a customer
// who comes back (e.g. with the Back button) can find it instead of facing an
// empty cart and ordering twice.
const KEY = "bakery.pendingOrder.v1";

export function savePendingOrder(order) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ number: order.number, managePath: order.managePath }));
  } catch {
    // storage unavailable
  }
}

export function loadPendingOrder() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return value?.managePath?.startsWith("/orders/") ? value : null;
  } catch {
    return null;
  }
}

export function clearPendingOrder(number) {
  try {
    if (!number || loadPendingOrder()?.number === number) localStorage.removeItem(KEY);
  } catch {
    // storage unavailable
  }
}
