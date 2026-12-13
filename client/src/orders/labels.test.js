import { describe, expect, it } from "vitest";
import { adminPaymentBadge, customerPaymentText, orderStatusBadge, paymentState } from "./labels";

const order = (overrides) => ({ status: "confirmed", paymentMethod: "online", paymentStatus: "paid", totalCents: 1250, ...overrides });

describe("order labels", () => {
  it.each([
    [order({}), "paid_online"],
    [order({ paymentMethod: "pickup", paymentStatus: "paid" }), "paid_in_person"],
    [order({ paymentMethod: "pickup", paymentStatus: "unpaid" }), "due_at_pickup"],
    [order({ status: "cancelled" }), "refund_pending"],
    [order({ status: "cancelled", paymentStatus: "refunded" }), "refunded"],
    [order({ status: "pending_payment", paymentStatus: "unpaid" }), "unpaid"],
  ])("%j is %s", (o, state) => {
    expect(paymentState(o)).toBe(state);
  });

  it("words payments for customers and staff", () => {
    const due = order({ paymentMethod: "pickup", paymentStatus: "unpaid" });
    expect(customerPaymentText(due)).toBe("Pay at pickup: $12.50");
    expect(adminPaymentBadge(due)).toEqual({ label: "Collect $12.50", bg: "warning", text: "dark" });
    expect(customerPaymentText(order({ status: "cancelled" }))).toBe("Refund of $12.50 in progress");
  });

  it("uses audience-specific status wording", () => {
    expect(orderStatusBadge("no_show", "customer")).toMatchObject({ label: "Not picked up", bg: "secondary" });
    expect(orderStatusBadge("no_show", "admin")).toMatchObject({ label: "No-show", bg: "danger" });
    expect(orderStatusBadge("ready", "customer").label).toBe("Ready for pickup");
  });
});
