import { vi } from "vitest";

export const categories = [
  { key: "cakes", label: "Cakes", heading: "Delicious Cakes" },
  { key: "breads", label: "Breads & Pastries", heading: "Fresh Breads and Pastries" },
];

export const products = [
  { id: 1, category: "cakes", name: "Chocolate Drip Cake", description: "Rich.", priceCents: 5500, imageUrl: "/uploads/a.webp", removedAt: null },
  { id: 2, category: "breads", name: "Butter Croissant", description: "Flaky.", priceCents: 375, imageUrl: "/uploads/b.webp", removedAt: null },
  { id: 3, category: "cakes", name: "Old Fruit Cake", description: "Retired.", priceCents: 3000, imageUrl: "/uploads/c.webp", removedAt: "2026-12-01T10:00:00Z" },
];

const json = (status, body) =>
  Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );

// Installs a fetch mock. `routes` maps "METHOD /path" to a handler returning
// [status, body]; unmatched requests fail the test loudly.
export function mockApi(routes) {
  const fetchMock = vi.fn((url, init = {}) => {
    const key = `${init.method ?? "GET"} ${url.replace(/^\/api/, "")}`;
    const handler = routes[key];
    if (!handler) return json(500, { error: `Unmocked request: ${key}` });
    const [status, body] = typeof handler === "function" ? handler(init) : handler;
    return json(status, body);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export const calls = (fetchMock, key) =>
  fetchMock.mock.calls.filter(([url, init = {}]) => `${init.method ?? "GET"} ${url.replace(/^\/api/, "")}` === key);
