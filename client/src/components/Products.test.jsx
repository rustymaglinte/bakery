import { QueryProvider } from "../test/providers";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CartProvider from "../cart/CartProvider";
import Products from "./Products";
import { categories, mockApi, products } from "../test/mockApi";

const visibleProducts = products.filter((p) => !p.removedAt);

describe("Products section", () => {
  it("shows products from the API grouped by category tab", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [200, visibleProducts] });
    render(
      <QueryProvider>
        <CartProvider>
          <Products />
        </CartProvider>
      </QueryProvider>,
    );

    expect(await screen.findByText("Chocolate Drip Cake")).toBeInTheDocument();
    expect(screen.getByText("$55.00")).toBeInTheDocument();
    expect(screen.queryByText("Butter Croissant")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Breads & Pastries" }));
    expect(screen.getByRole("tab", { name: "Breads & Pastries" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Butter Croissant")).toBeInTheDocument();
    expect(screen.getByText("$3.75")).toBeInTheDocument();
  });

  it("shows an error message when the API fails", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [500, { error: "boom" }] });
    render(
      <QueryProvider>
        <CartProvider>
          <Products />
        </CartProvider>
      </QueryProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load the menu/i);
  });

  it("shows an empty state for a category with no products", async () => {
    mockApi({ "GET /categories": [200, categories], "GET /products": [200, [visibleProducts[0]]] });
    render(
      <QueryProvider>
        <CartProvider>
          <Products />
        </CartProvider>
      </QueryProvider>,
    );
    await screen.findByText("Chocolate Drip Cake");
    await userEvent.click(screen.getByRole("tab", { name: "Breads & Pastries" }));
    expect(screen.getByText(/nothing in this category/i)).toBeInTheDocument();
  });
});
