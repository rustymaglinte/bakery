import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../App";
import CartProvider from "../cart/CartProvider";
import { QueryProvider } from "../test/providers";
import { categories, mockApi, products } from "../test/mockApi";

const onSale = products.filter((p) => !p.removedAt);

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

describe("keyboard accessibility", () => {
  it("moves between category tabs with arrow keys, Home and End", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [200, onSale] });
    renderAt("/");
    const cakes = await screen.findByRole("tab", { name: "Cakes" });
    const breads = screen.getByRole("tab", { name: "Breads & Pastries" });
    expect(cakes).toHaveAttribute("tabindex", "0");
    expect(breads).toHaveAttribute("tabindex", "-1");

    cakes.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(breads).toHaveFocus();
    expect(breads).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}"); // wraps around
    expect(cakes).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(breads).toHaveFocus();
  });

  it("keeps focus on the order controls as they change", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [200, onSale] });
    renderAt("/");
    await userEvent.click(await screen.findByRole("button", { name: "Add Chocolate Drip Cake to order" }));
    expect(screen.getByRole("button", { name: "Add one Chocolate Drip Cake" })).toHaveFocus();

    await userEvent.keyboard("{Enter}"); // to the limit of 2: + is disabled
    expect(screen.getByRole("button", { name: "Remove one Chocolate Drip Cake" })).toHaveFocus();

    await userEvent.keyboard("{Enter}{Enter}"); // back to 0
    expect(screen.getByRole("button", { name: "Add Chocolate Drip Cake to order" })).toHaveFocus();
  });

  it("keeps focus in the cart list and announces removed items", async () => {
    mockApi({ "GET /products": [200, onSale], "GET /ordering/options": [200, { pickupDates: [], cutoffLabel: "6 PM", pickupHours: { open: "", closed: "" }, onlinePayments: true }] });
    renderAt("/order", [
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1 },
    ]);
    await userEvent.click(await screen.findByRole("button", { name: "Remove Butter Croissant from order" }));
    expect(screen.getByRole("list", { name: "Items in your order" })).toHaveFocus();
    expect(screen.getByText("Butter Croissant removed from your order")).toBeInTheDocument();
  });

  it("focuses the first invalid checkout field", async () => {
    mockApi({
      "GET /products": [200, onSale],
      "GET /ordering/options": [200, {
        pickupDates: [{ date: "2027-03-11", label: "Thursday, March 11", windows: [{ hour: 9, label: "9 AM – 10 AM" }] }],
        cutoffLabel: "6 PM",
        pickupHours: { open: "Tuesday–Sunday, 8 AM – 5 PM", closed: "Closed Mondays" },
        onlinePayments: false,
      }],
    });
    renderAt("/order", [{ productId: 2, quantity: 1 }]);
    await userEvent.selectOptions(await screen.findByLabelText("Date"), "2027-03-11");
    await userEvent.selectOptions(screen.getByLabelText("Time"), "9");
    await userEvent.click(screen.getByRole("button", { name: /Place order/ }));
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(within(screen.getByLabelText("Name").parentElement).getByText("Name is required")).toBeInTheDocument();
  });
});
