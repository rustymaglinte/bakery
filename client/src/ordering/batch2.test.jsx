import { QueryProvider } from "../test/providers";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../App";
import CartProvider from "../cart/CartProvider";
import { calls, categories, mockApi, products } from "../test/mockApi";
import { redirectTo } from "./redirect";

vi.mock("./redirect", () => ({ redirectTo: vi.fn() }));

// Stand-in for the Cloudflare widget: fails on the first attempt, then passes.
let turnstileAttempts = 0;
vi.mock("./Turnstile", () => ({
  default: function FakeTurnstile({ onToken, onError }) {
    turnstileAttempts++;
    queueMicrotask(() => (turnstileAttempts === 1 ? onError() : onToken("token-ok")));
    return <div data-testid="turnstile" />;
  },
}));

const onSale = products.filter((p) => !p.removedAt);
const TOKEN = "T".repeat(43);
const options = (overrides = {}) => ({
  pickupDates: [{ date: "2027-03-11", label: "Thursday, March 11", windows: [{ hour: 9, label: "9 AM – 10 AM" }] }],
  cutoffHour: 18,
  cutoffLabel: "6 PM",
  pickupHours: { open: "Tuesday–Sunday, 8 AM – 5 PM", closed: "Closed Mondays" },
  maxDaysAhead: 14,
  onlinePayments: true,
  turnstileSiteKey: null,
  ...overrides,
});

function renderAt(path, { cart, pending } = {}) {
  if (cart) localStorage.setItem("bakery.cart.v1", JSON.stringify(cart));
  if (pending) localStorage.setItem("bakery.pendingOrder.v1", JSON.stringify(pending));
  return render(
    <QueryProvider>
      <MemoryRouter initialEntries={[path]}>
        <CartProvider>
          <App />
        </CartProvider>
      </MemoryRouter>
    </QueryProvider>,
  );
}

async function fillDetails() {
  await userEvent.selectOptions(await screen.findByLabelText("Date"), "2027-03-11");
  await userEvent.selectOptions(screen.getByLabelText("Time"), "9");
  await userEvent.type(screen.getByLabelText("Name"), "Dana");
  await userEvent.type(screen.getByLabelText("Email"), "dana@example.test");
  await userEvent.type(screen.getByLabelText("Phone"), "585 555 1234");
}

describe("checkout resilience", () => {
  it("offers a retry when the verification check fails to load", async () => {
    turnstileAttempts = 0;
    const fetchMock = mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options({ onlinePayments: false, turnstileSiteKey: "site-key" })],
      "POST /orders": [201, { number: "MB-ABC234", status: "confirmed", managePath: `/orders/${TOKEN}` }],
      [`GET /orders/${TOKEN}`]: [404, { error: "Order not found" }],
    });
    renderAt("/order", { cart: [{ productId: 2, quantity: 1 }] });

    expect(await screen.findByText(/verification check couldn.t load/)).toBeInTheDocument();
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Place order/ }));
    expect(screen.getByText(/Retry it below/)).toBeInTheDocument();
    expect(calls(fetchMock, "POST /orders")).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByText(/verification check couldn.t load/)).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /Place order/ }));
    await waitFor(() => expect(calls(fetchMock, "POST /orders")).toHaveLength(1));
    expect(JSON.parse(calls(fetchMock, "POST /orders")[0][1].body).turnstileToken).toBe("token-ok");
  });

  it("keeps the cart and offers a retry when products fail to load", async () => {
    mockApi({ "GET /products": [500, { error: "boom" }], "GET /ordering/options": [200, options()] });
    renderAt("/order", { cart: [{ productId: 2, quantity: 3 }] });
    expect(await screen.findByRole("heading", { name: "Couldn't load your order" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("bakery.cart.v1"))).toEqual([{ productId: 2, quantity: 3 }]);
  });

  it("drops unavailable items and lowers quantities above the limit", async () => {
    mockApi({ "GET /products": [200, onSale], "GET /ordering/options": [200, options()] });
    renderAt("/order", {
      cart: [
        { productId: 1, quantity: 5 }, // limit 2
        { productId: 3, quantity: 1 }, // no longer sold
      ],
    });
    expect(await screen.findByText(/Your order was updated/)).toBeInTheDocument();
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem("bakery.cart.v1"))).toEqual([{ productId: 1, quantity: 2 }]),
    );
  });

  it("shows a redirect message, not an empty cart, while going to payment", async () => {
    mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options()],
      "POST /orders": [201, { number: "MB-ABC234", status: "pending_payment", managePath: `/orders/${TOKEN}`, checkoutUrl: "https://checkout.stripe.test/cs_1" }],
    });
    renderAt("/order", { cart: [{ productId: 1, quantity: 1 }] });
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
    expect(await screen.findByText("Taking you to secure payment…")).toBeInTheDocument();
    expect(screen.queryByText("Your order is empty")).not.toBeInTheDocument();
    expect(redirectTo).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("bakery.pendingOrder.v1"))).toEqual({ number: "MB-ABC234", managePath: `/orders/${TOKEN}` });
  });

  it("points back to an unpaid order after returning from payment", async () => {
    mockApi({ "GET /products": [200, onSale], "GET /ordering/options": [200, options()] });
    renderAt("/order", { pending: { number: "MB-ABC234", managePath: `/orders/${TOKEN}` } });
    expect(await screen.findByText(/is waiting for payment/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /complete the payment or cancel it/ })).toHaveAttribute("href", `/orders/${TOKEN}`);
  });
});

describe("order page errors", () => {
  const view = {
    number: "MB-ABC234", status: "confirmed", paymentMethod: "pickup", paymentStatus: "unpaid",
    pickupDateLabel: "Thursday, March 11", pickupWindowLabel: "9 AM – 10 AM", customerName: "Dana",
    items: [{ name: "Butter Croissant", quantity: 1, unitPriceCents: 375 }], totalCents: 375,
    canCancel: true, canPay: false,
  };

  it("shows a failed cancellation inside the dialog", async () => {
    mockApi({
      [`GET /orders/${TOKEN}`]: [200, view],
      [`POST /orders/${TOKEN}/cancel`]: [409, { error: "This order can no longer be cancelled online. Please call the bakery." }],
    });
    renderAt(`/orders/${TOKEN}`);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));
    expect(await within(dialog).findByText(/Please call the bakery/)).toBeInTheDocument();
  });

  it("forgets the unpaid-order reminder once the order is settled", async () => {
    mockApi({ [`GET /orders/${TOKEN}`]: [200, view] });
    renderAt(`/orders/${TOKEN}`, { pending: { number: "MB-ABC234", managePath: `/orders/${TOKEN}` } });
    await screen.findByRole("heading", { name: "Order MB-ABC234" });
    expect(localStorage.getItem("bakery.pendingOrder.v1")).toBeNull();
  });
});

describe("admin fixes", () => {
  const ADMIN = { email: "owner@bakery.test" };
  const day = (date) => ({ date, dateLabel: date, today: "2027-03-10", orders: [], prepList: [], upcoming: [] });

  it("keeps the admin signed in when sign-out fails", async () => {
    mockApi({
      "GET /auth/me": [200, ADMIN],
      "GET /categories": [200, categories],
      "GET /products?include=removed": [200, products],
      "POST /auth/logout": [500, { error: "Internal server error" }],
    });
    renderAt("/admin");
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByText(/Couldn't sign out/)).toBeInTheDocument();
    expect(screen.getByText(ADMIN.email)).toBeInTheDocument();
  });

  it("steps through days from the requested date, not the one still on screen", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": [200, ADMIN],
      "GET /admin/orders": [200, day("2027-03-10")],
      "GET /admin/orders?date=2027-03-11": [200, day("2027-03-11")],
      "GET /admin/orders?date=2027-03-12": [200, day("2027-03-12")],
    });
    renderAt("/admin/orders");
    const next = await screen.findByRole("button", { name: "Next day" });
    await userEvent.click(next);
    await userEvent.click(next);
    await waitFor(() => expect(calls(fetchMock, "GET /admin/orders?date=2027-03-12")).toHaveLength(1));
    expect(await screen.findByLabelText("Pickup date")).toHaveValue("2027-03-12");
  });

  it("shows a failed admin cancellation inside the dialog", async () => {
    const order = {
      id: 7, number: "MB-AAA222", status: "confirmed", paymentMethod: "pickup", paymentStatus: "unpaid",
      customerName: "Dana", customerEmail: "d@example.test", customerPhone: "5855551234", notes: "",
      pickupDate: "2027-03-11", pickupHour: 9, pickupWindowLabel: "9 AM – 10 AM", totalCents: 375,
      items: [{ productId: 2, name: "Butter Croissant", quantity: 1, unitPriceCents: 375 }],
    };
    mockApi({
      "GET /auth/me": [200, ADMIN],
      "GET /admin/orders": [200, { ...day("2027-03-11"), orders: [order] }],
      "POST /admin/orders/7/cancel": [502, { error: "Stripe is unavailable" }],
    });
    renderAt("/admin/orders");
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));
    expect(await within(dialog).findByText("Stripe is unavailable")).toBeInTheDocument();
  });
});
