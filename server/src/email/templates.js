import { ORDERING, formatHour, formatPickupDate, formatWindow } from "../ordering/schedule.js";

const BAKERY = {
  name: "My Bakery",
  address: "2740 Monroe Ave, Rochester, NY 14618",
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents) => usd.format(cents / 100);

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const pickupText = (order) =>
  `${formatPickupDate(order.pickup_date)}, ${formatWindow(order.pickup_hour)}`;

function itemsText(items, totalCents) {
  const lines = items.map(
    (i) => `  ${i.quantity} × ${i.product_name}  ${money(i.unit_price_cents * i.quantity)}`,
  );
  return `${lines.join("\n")}\n  Total: ${money(totalCents)}`;
}

function itemsHtml(items, totalCents) {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:4px 8px">${i.quantity} ×</td>` +
        `<td style="padding:4px 8px">${escapeHtml(i.product_name)}</td>` +
        `<td style="padding:4px 8px;text-align:right">${money(i.unit_price_cents * i.quantity)}</td></tr>`,
    )
    .join("");
  return (
    `<table style="border-collapse:collapse;margin:12px 0">${rows}` +
    `<tr><td></td><td style="padding:4px 8px;font-weight:bold">Total</td>` +
    `<td style="padding:4px 8px;text-align:right;font-weight:bold">${money(totalCents)}</td></tr></table>`
  );
}

const paymentText = (order) =>
  order.payment_status === "paid"
    ? "Paid online"
    : order.payment_status === "refunded"
      ? "Refunded"
      : `Pay at pickup: ${money(order.total_cents)}`;

function layout(title, bodyHtml) {
  return (
    `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#222;max-width:560px;margin:0 auto;padding:16px">` +
    `<h2 style="color:#a15a36;margin-top:0">${escapeHtml(title)}</h2>${bodyHtml}` +
    `<p style="color:#777;font-size:13px;margin-top:24px">${BAKERY.name} · ${BAKERY.address}</p>` +
    `</body></html>`
  );
}

const button = (href, label) =>
  `<p><a href="${escapeHtml(href)}" style="display:inline-block;background:#222;color:#fff;` +
  `padding:10px 16px;border-radius:6px;text-decoration:none">${escapeHtml(label)}</a></p>`;

const cancelPolicy = `You can cancel until ${formatHour(ORDERING.cutoffHour)} the day before pickup.`;

export function orderConfirmedEmail(order, items, manageUrl) {
  const subject = `Order ${order.number} confirmed – pickup ${formatPickupDate(order.pickup_date)}`;
  const text = [
    `Thanks, ${order.customer_name}! Your order ${order.number} is confirmed.`,
    "",
    `Pickup: ${pickupText(order)}`,
    `Where: ${BAKERY.name}, ${BAKERY.address}`,
    `Payment: ${paymentText(order)}`,
    "",
    itemsText(items, order.total_cents),
    "",
    `View or cancel your order: ${manageUrl}`,
    cancelPolicy,
  ].join("\n");
  const html = layout(
    `Order ${order.number} confirmed`,
    `<p>Thanks, ${escapeHtml(order.customer_name)}! We'll have your order ready.</p>` +
      `<p><strong>Pickup:</strong> ${escapeHtml(pickupText(order))}<br>` +
      `<strong>Where:</strong> ${BAKERY.name}, ${BAKERY.address}<br>` +
      `<strong>Payment:</strong> ${escapeHtml(paymentText(order))}<br>` +
      `<strong>Order number:</strong> ${escapeHtml(order.number)}</p>` +
      itemsHtml(items, order.total_cents) +
      button(manageUrl, "View or cancel your order") +
      `<p style="font-size:13px;color:#555">${cancelPolicy} Keep this email: the link is how you manage your order.</p>`,
  );
  return { to: order.customer_email, subject, text, html };
}

export function orderCancelledEmail(order, items) {
  const refund =
    order.payment_status === "refunded"
      ? `Your payment of ${money(order.total_cents)} has been refunded. It can take 5–10 business days to appear.`
      : "";
  const subject = `Order ${order.number} cancelled`;
  const text = [
    `Hi ${order.customer_name}, your order ${order.number} for ${pickupText(order)} has been cancelled.`,
    refund,
    "",
    itemsText(items, order.total_cents),
  ]
    .filter((l) => l !== null)
    .join("\n");
  const html = layout(
    `Order ${order.number} cancelled`,
    `<p>Hi ${escapeHtml(order.customer_name)}, your order for ${escapeHtml(pickupText(order))} has been cancelled.</p>` +
      (refund ? `<p>${escapeHtml(refund)}</p>` : "") +
      itemsHtml(items, order.total_cents),
  );
  return { to: order.customer_email, subject, text, html };
}

export function orderReadyEmail(order) {
  const subject = `Order ${order.number} is ready for pickup`;
  const due = order.payment_status === "paid" ? "" : ` Please bring ${money(order.total_cents)}.`;
  const text = `Hi ${order.customer_name}, your order ${order.number} is ready for pickup ${pickupText(order)} at ${BAKERY.address}.${due}`;
  const html = layout(
    `Your order is ready`,
    `<p>Hi ${escapeHtml(order.customer_name)}, order <strong>${escapeHtml(order.number)}</strong> is ready ` +
      `for pickup ${escapeHtml(pickupText(order))} at ${BAKERY.address}.${escapeHtml(due)}</p>`,
  );
  return { to: order.customer_email, subject, text, html };
}

export function newOrderAlertEmail(order, items, to, adminUrl) {
  const subject = `New order ${order.number} – ${formatPickupDate(order.pickup_date)} ${formatWindow(order.pickup_hour)}`;
  const contact = `${order.customer_name}, ${order.customer_email}, ${order.customer_phone}`;
  const text = [
    `New order ${order.number} (${paymentText(order)})`,
    `Pickup: ${pickupText(order)}`,
    `Customer: ${contact}`,
    order.notes ? `Notes: ${order.notes}` : null,
    "",
    itemsText(items, order.total_cents),
    "",
    adminUrl,
  ]
    .filter((l) => l !== null)
    .join("\n");
  const html = layout(
    `New order ${order.number}`,
    `<p><strong>Pickup:</strong> ${escapeHtml(pickupText(order))}<br>` +
      `<strong>Customer:</strong> ${escapeHtml(contact)}<br>` +
      `<strong>Payment:</strong> ${escapeHtml(paymentText(order))}` +
      (order.notes ? `<br><strong>Notes:</strong> ${escapeHtml(order.notes)}` : "") +
      `</p>` +
      itemsHtml(items, order.total_cents) +
      button(adminUrl, "Open orders"),
  );
  return { to, subject, text, html };
}
