// Full-page navigation to an external URL (Stripe Checkout). Separate module so tests can replace it.
export function redirectTo(url) {
  window.location.assign(url);
}
