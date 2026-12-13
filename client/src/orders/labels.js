import { formatPrice } from "../utils/formatPrice";

// Order status badges. Customers and staff see slightly different wording.
const STATUS = {
  pending_payment: { customer: "Awaiting payment", admin: "Awaiting payment", bg: "warning", text: "dark" },
  confirmed: { customer: "Confirmed", admin: "Confirmed", bg: "success" },
  ready: { customer: "Ready for pickup", admin: "Ready", bg: "primary" },
  picked_up: { customer: "Picked up", admin: "Picked up", bg: "secondary" },
  cancelled: { customer: "Cancelled", admin: "Cancelled", bg: "secondary" },
  no_show: { customer: "Not picked up", admin: "No-show", bg: "secondary", adminBg: "danger" },
};

// { label, bg, text } for a react-bootstrap Badge
export function orderStatusBadge(status, audience = "customer") {
  const s = STATUS[status];
  return {
    label: s[audience],
    bg: (audience === "admin" && s.adminBg) || s.bg,
    text: s.text,
  };
}

// Where the money stands, from either the customer or admin order JSON.
export function paymentState(order) {
  const online = order.paymentMethod === "online";
  if (order.status === "cancelled" && online && order.paymentStatus === "paid") return "refund_pending";
  if (order.paymentStatus === "refunded") return "refunded";
  if (order.paymentStatus === "paid") return online ? "paid_online" : "paid_in_person";
  if (!online) return "due_at_pickup";
  return "unpaid";
}

// Sentence for the customer's order page
export function customerPaymentText(order) {
  const total = formatPrice(order.totalCents);
  return {
    refund_pending: `Refund of ${total} in progress`,
    refunded: "Refunded",
    paid_online: "Paid online",
    paid_in_person: "Paid",
    due_at_pickup: `Pay at pickup: ${total}`,
    unpaid: "Not paid yet",
  }[paymentState(order)];
}

// { label, bg, text } badge for the admin orders page
export function adminPaymentBadge(order) {
  const total = formatPrice(order.totalCents);
  return {
    refund_pending: { label: "Refund pending", bg: "danger" },
    refunded: { label: "Refunded", bg: "secondary" },
    paid_online: { label: "Paid online", bg: "success" },
    paid_in_person: { label: "Paid", bg: "success" },
    due_at_pickup: { label: `Collect ${total}`, bg: "warning", text: "dark" },
    unpaid: { label: "Unpaid", bg: "light", text: "dark" },
  }[paymentState(order)];
}
