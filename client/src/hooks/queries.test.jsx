import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryKeys, useRefreshProducts } from "./queries";

describe("useRefreshProducts", () => {
  it("marks both the admin list and the public menu as stale", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.products, [{ id: 1 }]);
    client.setQueryData(queryKeys.adminProducts, [{ id: 1 }]);
    client.setQueryData(queryKeys.categories, [{ key: "cakes" }]);

    const wrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useRefreshProducts(), { wrapper });
    await result.current();

    expect(client.getQueryState(queryKeys.products).isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.adminProducts).isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.categories).isInvalidated).toBe(false);
  });
});
