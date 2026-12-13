import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Fresh cache per test, no retries (tests assert on the first error).
export function QueryProvider({ children }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
