import { QueryProvider } from "../test/providers";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../App";
import { calls, categories, mockApi, products } from "../test/mockApi";

const ADMIN = { email: "owner@bakery.test" };

function renderAt(path) {
  return render(
    <QueryProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryProvider>,
  );
}

const signedIn = (extra = {}) => ({
  "GET /auth/me": [200, ADMIN],
  "GET /categories": [200, categories],
  "GET /products?include=removed": [200, products],
  ...extra,
});

describe("admin login", () => {
  it("redirects to the login page when signed out", async () => {
    mockApi({ "GET /auth/me": [401, { error: "Not signed in" }] });
    renderAt("/admin");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows the server's error for bad credentials", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": [401, { error: "Not signed in" }],
      "POST /auth/login": [401, { error: "Invalid email or password" }],
    });
    renderAt("/admin/login");
    await userEvent.type(await screen.findByLabelText("Email"), "owner@bakery.test");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(JSON.parse(calls(fetchMock, "POST /auth/login")[0][1].body)).toEqual({
      email: "owner@bakery.test",
      password: "wrong",
    });
  });

  it("opens the dashboard after signing in", async () => {
    mockApi(
      signedIn({
        "GET /auth/me": [401, { error: "Not signed in" }],
        "POST /auth/login": [200, ADMIN],
      }),
    );
    renderAt("/admin/login");
    await userEvent.type(await screen.findByLabelText("Email"), ADMIN.email);
    await userEvent.type(screen.getByLabelText("Password"), "correct-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Inventory" })).toBeInTheDocument();
    expect(screen.getByText(ADMIN.email)).toBeInTheDocument();
  });
});

describe("admin dashboard", () => {
  it("lists products on sale and can filter to removed ones", async () => {
    mockApi(signedIn());
    renderAt("/admin");
    expect(await screen.findByText("Chocolate Drip Cake")).toBeInTheDocument();
    expect(screen.queryByText("Old Fruit Cake")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Removed/ }));
    expect(screen.getByText("Old Fruit Cake")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore Old Fruit Cake" })).toBeInTheDocument();
  });

  it("removes a product after confirmation", async () => {
    const fetchMock = mockApi(signedIn({ "DELETE /products/1": [204] }));
    renderAt("/admin");
    await userEvent.click(await screen.findByRole("button", { name: "Remove Chocolate Drip Cake" }));

    const dialog = await screen.findByRole("dialog");
    expect(calls(fetchMock, "DELETE /products/1")).toHaveLength(0);
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove from site" }));

    expect(await screen.findByText(/was removed from the website/)).toBeInTheDocument();
    expect(calls(fetchMock, "DELETE /products/1")).toHaveLength(1);
  });

  it("validates the add form before sending anything", async () => {
    const fetchMock = mockApi(signedIn());
    renderAt("/admin");
    await userEvent.click(await screen.findByRole("button", { name: "+ Add product" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add product" }));

    expect(within(dialog).getByText("Name is required")).toBeInTheDocument();
    expect(within(dialog).getByText("Price is required")).toBeInTheDocument();
    expect(within(dialog).getByText("An image is required")).toBeInTheDocument();
    expect(calls(fetchMock, "POST /products")).toHaveLength(0);
  });

  it("adds a product with a photo as multipart form data", async () => {
    const created = { ...products[1], id: 9, name: "Rye Loaf", priceCents: 650 };
    const fetchMock = mockApi(signedIn({ "POST /products": [201, created] }));
    renderAt("/admin");
    await userEvent.click(await screen.findByRole("button", { name: "+ Add product" }));
    const dialog = await screen.findByRole("dialog");

    await userEvent.type(within(dialog).getByLabelText("Name"), "Rye Loaf");
    await userEvent.selectOptions(within(dialog).getByLabelText("Category"), "breads");
    await userEvent.type(within(dialog).getByLabelText("Price"), "6.50");
    const photo = new File(["fake"], "rye.png", { type: "image/png" });
    await userEvent.upload(within(dialog).getByLabelText("Photo"), photo);
    await userEvent.click(within(dialog).getByRole("button", { name: "Add product" }));

    expect(await screen.findByText(/“Rye Loaf” was added/)).toBeInTheDocument();
    const body = calls(fetchMock, "POST /products")[0][1].body;
    expect(body).toBeInstanceOf(FormData);
    expect(Object.fromEntries([...body.entries()].filter(([k]) => k !== "image"))).toEqual({
      name: "Rye Loaf",
      category: "breads",
      description: "",
      price: "6.50",
      maxPerOrder: "",
    });
    expect(body.get("image").name).toBe("rye.png");
  });

  it("shows server field errors when an edit is rejected", async () => {
    mockApi(
      signedIn({
        "PATCH /products/1": [400, { error: "Validation failed", fields: { price: "Enter a price like 4.50" } }],
      }),
    );
    renderAt("/admin");
    await userEvent.click(await screen.findByRole("button", { name: "Edit Chocolate Drip Cake" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Price")).toHaveValue("55.00");

    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await within(dialog).findByText("Enter a price like 4.50")).toBeInTheDocument();
  });

  it("returns to the login page when the session expires", async () => {
    mockApi(signedIn({ "GET /products?include=removed": [401, { error: "Authentication required" }] }));
    renderAt("/admin");
    expect(await screen.findByText(/session has expired/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("admin orders page", () => {
  const ordersDay = {
    date: "2027-03-11",
    dateLabel: "Thursday, March 11",
    today: "2027-03-10",
    orders: [
      {
        id: 7, number: "MB-AAA222", status: "confirmed", paymentMethod: "pickup", paymentStatus: "unpaid",
        customerName: "Dana", customerEmail: "dana@example.test", customerPhone: "5855551234", notes: "Birthday!",
        pickupDate: "2027-03-11", pickupHour: 9, pickupWindowLabel: "9 AM – 10 AM", totalCents: 2100,
        items: [{ productId: 2, name: "Butter Croissant", quantity: 6, unitPriceCents: 350 }],
      },
      {
        id: 8, number: "MB-BBB333", status: "cancelled", paymentMethod: "online", paymentStatus: "refunded",
        customerName: "Lee", customerEmail: "lee@example.test", customerPhone: "5855559876", notes: "",
        pickupDate: "2027-03-11", pickupHour: 10, pickupWindowLabel: "10 AM – 11 AM", totalCents: 5500,
        items: [{ productId: 1, name: "Chocolate Drip Cake", quantity: 1, unitPriceCents: 5500 }],
      },
    ],
    prepList: [{ productId: 2, name: "Butter Croissant", quantity: 6 }],
    upcoming: [{ date: "2027-03-11", label: "Thursday, March 11", orders: 1 }],
  };

  it("shows open orders by pickup window with the prep list", async () => {
    mockApi({ "GET /auth/me": [200, ADMIN], "GET /admin/orders": [200, ordersDay] });
    renderAt("/admin/orders");

    const order = await screen.findByRole("article", { name: "Order MB-AAA222" });
    expect(within(order).getByText("(585) 555-1234")).toBeInTheDocument();
    expect(within(order).getByText("Collect $21.00")).toBeInTheDocument();
    expect(within(order).getByText("Note: Birthday!")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Pickup 9 AM – 10 AM" })).toBeInTheDocument();
    expect(screen.queryByText("MB-BBB333")).not.toBeInTheDocument();

    const prep = screen.getByRole("region", { name: "Prep list" });
    expect(within(prep).getByText("Butter Croissant")).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText(/Show cancelled and completed orders/));
    expect(screen.getByText("MB-BBB333")).toBeInTheDocument();
  });

  it("marks an order ready and confirms cancellations", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": [200, ADMIN],
      "GET /admin/orders": [200, ordersDay],
      "POST /admin/orders/7/status": [200, { id: 7, status: "ready" }],
      "POST /admin/orders/7/cancel": [200, { id: 7, status: "cancelled" }],
    });
    renderAt("/admin/orders");
    const order = await screen.findByRole("article", { name: "Order MB-AAA222" });

    await userEvent.click(within(order).getByRole("button", { name: "Mark ready" }));
    expect(await screen.findByText(/MB-AAA222 marked ready/)).toBeInTheDocument();
    expect(JSON.parse(calls(fetchMock, "POST /admin/orders/7/status")[0][1].body)).toEqual({ status: "ready" });

    await userEvent.click(within(order).getByRole("button", { name: "Cancel" }));
    const dialog = await screen.findByRole("dialog");
    expect(calls(fetchMock, "POST /admin/orders/7/cancel")).toHaveLength(0);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));
    expect(await screen.findByText(/MB-AAA222 cancelled/)).toBeInTheDocument();
  });
});
