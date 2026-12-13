import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../App";
import { calls, categories, mockApi, products } from "../test/mockApi";

const ADMIN = { email: "owner@bakery.test" };

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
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
