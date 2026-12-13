const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// Prices come from the API in cents.
export const formatPrice = (priceCents) => usd.format(priceCents / 100);
