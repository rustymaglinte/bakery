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

const onSale = products.filter((p) => !p.removedAt);
const TOKEN = "T".repeat(43);

const options = (overrides = {}) => ({
  pickupDates: [
    {
      date: "2027-03-11",
      label: "Thursday, March 11",
      windows: [
        { hour: 8, label: "8 AM – 9 AM" },
        { hour: 9, label: "9 AM – 10 AM" },
      ],
    },
  ],
  cutoffHour: 18,
  cutoffLabel: "6 PM",
  pickupHours: { open: "Tuesday–Sunday, 8 AM – 5 PM", closed: "Closed Mondays" },
  maxDaysAhead: 14,
  onlinePayments: true,
  turnstileSiteKey: null,
  ...overrides,
});

function renderAt(path, cart) {
  if (cart) localStorage.setItem("bakery.cart.v1", JSON.stringify(cart));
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

const cartIn = () => JSON.parse(localStorage.getItem("bakery.cart.v1"));

async function fillDetails() {
  await userEvent.selectOptions(await screen.findByLabelText("Date"), "2027-03-11");
  await userEvent.selectOptions(screen.getByLabelText("Time"), "9");
  await userEvent.type(screen.getByLabelText("Name"), "Dana");
  await userEvent.type(screen.getByLabelText("Email"), "dana@example.test");
  await userEvent.type(screen.getByLabelText("Phone"), "585 555 1234");
}

describe("adding to the order from the menu", () => {
  it("respects the per-order limit and remembers the cart", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [200, onSale] });
    renderAt("/");

    await userEvent.click(await screen.findByRole("button", { name: "Add Chocolate Drip Cake to order" }));
    const more = screen.getByRole("button", { name: "Add one Chocolate Drip Cake" });
    await userEvent.click(more);
    expect(more).toBeDisabled();
    expect(screen.getByText("Limit 2 per order")).toBeInTheDocument();
    expect(cartIn()).toEqual([{ productId: 1, quantity: 2 }]);

    await userEvent.click(screen.getByRole("button", { name: /Your order/ }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getAllByText("$110.00")).toHaveLength(2); // line total and subtotal
    expect(within(drawer).getByRole("link", { name: "Choose pickup time" })).toHaveAttribute("href", "/order");
  });
});

describe("checkout", () => {
  it("requires online payment for cakes and redirects to Stripe", async () => {
    const fetchMock = mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options()],
      "POST /orders": [201, { number: "MB-ABC234", status: "pending_payment", managePath: `/orders/${TOKEN}`, checkoutUrl: "https://checkout.stripe.test/cs_1" }],
    });
    renderAt("/order", [{ productId: 1, quantity: 1 }]);

    expect(await screen.findByLabelText("Pay at pickup")).toBeDisabled();
    expect(screen.getByText("Orders with cakes need to be paid online.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Pay online now/)).toBeChecked();

    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Continue to payment · \$55\.00/ }));

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith("https://checkout.stripe.test/cs_1"));
    const body = JSON.parse(calls(fetchMock, "POST /orders")[0][1].body);
    expect(body).toMatchObject({
      items: [{ productId: 1, quantity: 1 }],
      pickupDate: "2027-03-11",
      pickupHour: 9,
      name: "Dana",
      email: "dana@example.test",
      phone: "585 555 1234",
      paymentMethod: "online",
      idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(body).not.toHaveProperty("totalCents");
    expect(cartIn()).toEqual([]);
  });

  it("places a pay-at-pickup order and opens the order page", async () => {
    mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options({ onlinePayments: false })],
      "POST /orders": [201, { number: "MB-ABC234", status: "confirmed", managePath: `/orders/${TOKEN}` }],
      [`GET /orders/${TOKEN}`]: [200, {
        number: "MB-ABC234", status: "confirmed", paymentMethod: "pickup", paymentStatus: "unpaid",
        pickupDateLabel: "Thursday, March 11", pickupWindowLabel: "9 AM – 10 AM", customerName: "Dana",
        items: [{ name: "Butter Croissant", quantity: 4, unitPriceCents: 375 }], totalCents: 1500,
        canCancel: true, canPay: false,
      }],
    });
    renderAt("/order", [{ productId: 2, quantity: 4 }]);

    expect(await screen.findByLabelText("Pay at pickup")).toBeChecked();
    expect(screen.queryByLabelText(/Pay online now/)).not.toBeInTheDocument();
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Place order · \$15\.00/ }));

    expect(await screen.findByText(/Thank you! Your order is placed/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Order MB-ABC234" })).toBeInTheDocument();
    expect(screen.getByText("Pay at pickup: $15.00")).toBeInTheDocument();
  });

  it("shows the server's field errors", async () => {
    mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options({ onlinePayments: false })],
      "POST /orders": [400, { error: "Choose another pickup time", fields: { pickupDate: "Orders need at least one day's notice" } }],
    });
    renderAt("/order", [{ productId: 2, quantity: 1 }]);
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Place order/ }));
    expect(await screen.findByText("Orders need at least one day's notice")).toBeInTheDocument();
    expect(cartIn()).toEqual([{ productId: 2, quantity: 1 }]);
  });

  it("checks required details before sending", async () => {
    const fetchMock = mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options({ onlinePayments: false })],
    });
    renderAt("/order", [{ productId: 2, quantity: 1 }]);
    await userEvent.click(await screen.findByRole("button", { name: /Place order/ }));
    expect(screen.getByText("Choose a pickup date")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(calls(fetchMock, "POST /orders")).toHaveLength(0);
  });

  it("continues with the existing order when a submission is retried", async () => {
    mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, options()],
      "POST /orders": [200, { number: "MB-ABC234", status: "pending_payment", duplicate: true, managePath: `/orders/${TOKEN}`, checkoutUrl: "https://checkout.stripe.test/cs_9" }],
    });
    renderAt("/order", [{ productId: 1, quantity: 1 }]);
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith("https://checkout.stripe.test/cs_9"));
    expect(screen.queryByText(/already placed/)).not.toBeInTheDocument();
  });

  it("explains an empty order", async () => {
    mockApi({ "GET /products": [200, onSale], "GET /ordering/options": [200, options()] });
    renderAt("/order");
    expect(await screen.findByRole("heading", { name: "Your order is empty" })).toBeInTheDocument();
  });
});

describe("order page", () => {
  const view = (overrides = {}) => ({
    number: "MB-ABC234", status: "confirmed", paymentMethod: "online", paymentStatus: "paid",
    pickupDateLabel: "Thursday, March 11", pickupWindowLabel: "9 AM – 10 AM", customerName: "Dana",
    items: [{ name: "Chocolate Drip Cake", quantity: 1, unitPriceCents: 5500 }], totalCents: 5500,
    canCancel: true, canPay: false, ...overrides,
  });

  it("waits for payment confirmation after returning from Stripe", async () => {
    let n = 0;
    mockApi({ [`GET /orders/${TOKEN}`]: () => [200, ++n < 2 ? view({ status: "pending_payment", paymentStatus: "unpaid", canPay: true }) : view()] });
    renderAt(`/orders/${TOKEN}?checkout=success`);
    expect(await screen.findByText("Confirming your payment…")).toBeInTheDocument();
    expect(await screen.findByText(/Payment received/, {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it("cancels with a refund notice", async () => {
    const fetchMock = mockApi({
      [`GET /orders/${TOKEN}`]: [200, view()],
      [`POST /orders/${TOKEN}/cancel`]: [200, view({ status: "cancelled", paymentStatus: "refunded", canCancel: false })],
    });
    renderAt(`/orders/${TOKEN}`);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/\$55\.00 will be refunded/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));

    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Refunded")).toBeInTheDocument();
    expect(calls(fetchMock, `POST /orders/${TOKEN}/cancel`)).toHaveLength(1);
  });

  it("offers to complete an abandoned payment", async () => {
    mockApi({
      [`GET /orders/${TOKEN}`]: [200, view({ status: "pending_payment", paymentStatus: "unpaid", canPay: true })],
      [`POST /orders/${TOKEN}/checkout`]: [200, { checkoutUrl: "https://checkout.stripe.test/cs_2" }],
    });
    renderAt(`/orders/${TOKEN}?checkout=cancelled`);
    expect(await screen.findByText(/payment wasn't completed/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Complete payment" }));
    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith("https://checkout.stripe.test/cs_2"));
  });

  it("shows a refund that is still in progress", async () => {
    mockApi({ [`GET /orders/${TOKEN}`]: [200, view({ status: "cancelled", paymentStatus: "paid", refundPending: true, canCancel: false })] });
    renderAt(`/orders/${TOKEN}`);
    expect(await screen.findByText("Refund of $55.00 in progress")).toBeInTheDocument();
  });

  it("explains an invalid or expired link", async () => {
    mockApi({ [`GET /orders/${TOKEN}`]: [404, { error: "Order not found" }] });
    renderAt(`/orders/${TOKEN}`);
    expect(await screen.findByText(/stop working a week after pickup/)).toBeInTheDocument();
  });
});
