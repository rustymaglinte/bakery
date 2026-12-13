import { useCallback } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

// One place for API data: cache keys, fetchers and refresh rules.
export const queryKeys = {
  products: ["products"],
  categories: ["categories"],
  orderingOptions: ["ordering-options"],
  adminProducts: ["admin", "products"],
  adminOrders: (date) => ["admin", "orders", date ?? "today"],
  order: (token) => ["order", token],
};

const fetchJson = (path) => ({ signal }) => api(path, { signal });

// Common shape for components: { data, loading, error, reload, ... }
const asResult = (query) => ({
  data: query.data,
  loading: query.isPending,
  error: query.error,
  reload: query.refetch,
  fetching: query.isFetching,
  isPlaceholderData: query.isPlaceholderData,
});

export const useProductsQuery = () =>
  asResult(useQuery({ queryKey: queryKeys.products, queryFn: fetchJson("/products") }));

export const useCategoriesQuery = () =>
  asResult(
    useQuery({ queryKey: queryKeys.categories, queryFn: fetchJson("/categories"), staleTime: 5 * 60_000 }),
  );

export const useOrderingOptions = () =>
  asResult(useQuery({ queryKey: queryKeys.orderingOptions, queryFn: fetchJson("/ordering/options") }));

export const useAdminProducts = () =>
  asResult(
    useQuery({
      queryKey: queryKeys.adminProducts,
      queryFn: fetchJson("/products?include=removed"),
      staleTime: 0,
    }),
  );

// Keeps the previous day on screen (marked as placeholder) while another loads.
export const useAdminOrders = (date) =>
  asResult(
    useQuery({
      queryKey: queryKeys.adminOrders(date),
      queryFn: fetchJson(date ? `/admin/orders?date=${encodeURIComponent(date)}` : "/admin/orders"),
      placeholderData: keepPreviousData,
      staleTime: 0,
    }),
  );

// Customer order page. While waiting for Stripe's confirmation it polls every
// 2 seconds, up to `maxPolls` times.
export const PAYMENT_MAX_POLLS = 15;

export function useCustomerOrder(token, { pollWhilePending = false, maxPolls = PAYMENT_MAX_POLLS } = {}) {
  const queryClient = useQueryClient();
  const result = asResult(
    useQuery({
      queryKey: queryKeys.order(token),
      queryFn: fetchJson(`/orders/${token}`),
      staleTime: 0,
      refetchInterval: (query) =>
        pollWhilePending &&
        query.state.data?.status === "pending_payment" &&
        query.state.dataUpdateCount <= maxPolls
          ? 2000
          : false,
    }),
  );
  // Number of successful loads so far (the result object doesn't expose it).
  const updates = queryClient.getQueryState(queryKeys.order(token))?.dataUpdateCount ?? 0;
  return { ...result, updates };
}

// After an admin changes products, refresh both the admin list and the public menu.
export function useRefreshProducts() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminProducts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.products }),
      ]),
    [queryClient],
  );
}
