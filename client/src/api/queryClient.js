import { QueryClient } from "@tanstack/react-query";

// Retry once for network and server errors, never for 4xx (those won't change).
const retry = (failureCount, error) =>
  failureCount < 1 && !(error?.status >= 400 && error?.status < 500);

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry,
        // Coming back to the tab refreshes data older than staleTime, so the
        // public site picks up admin edits without a reload.
        refetchOnWindowFocus: true,
      },
    },
  });
}
