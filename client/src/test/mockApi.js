import { vi } from "vitest";

export const categories = [
  { key: "cakes", label: "Cakes", heading: "Delicious Cakes", defaultMaxPerOrder: 2, requiresPrepayment: true },
  { key: "breads", label: "Breads & Pastries", heading: "Fresh Breads and Pastries", defaultMaxPerOrder: 24, requiresPrepayment: false },
];

export const products = [
  { id: 1, category: "cakes", name: "Chocolate Drip Cake", description: "Rich.", priceCents: 5500, imageUrl: "/images/aaaaaaaa-0000-4000-8000-000000000001", removedAt: null, maxPerOrder: 2, requiresPrepayment: true },
  { id: 2, category: "breads", name: "Butter Croissant", description: "Flaky.", priceCents: 375, imageUrl: "/images/aaaaaaaa-0000-4000-8000-000000000002", removedAt: null, maxPerOrder: 24, requiresPrepayment: false },
  { id: 3, category: "cakes", name: "Old Fruit Cake", description: "Retired.", priceCents: 3000, imageUrl: "/images/aaaaaaaa-0000-4000-8000-000000000003", removedAt: "2026-12-01T10:00:00Z", maxPerOrder: 2, requiresPrepayment: true },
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
