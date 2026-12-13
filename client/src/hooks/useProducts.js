import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

// Products currently on sale, shared by the menu, cart and checkout so the
// page makes one request. Cached for a minute; reload() forces a refresh.
const TTL_MS = 60_000;
let cache = null; // { data, at }
let inFlight = null;

function fetchProducts(force) {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.data);
  inFlight ??= api("/products")
    .then((data) => {
      cache = { data, at: Date.now() };
      return data;
    })
    .finally(() => (inFlight = null));
  return inFlight;
}

// For tests
export function resetProductsCache() {
  cache = null;
  inFlight = null;
}

export default function useProducts() {
  const [state, setState] = useState(() => ({
    products: cache?.data ?? [],
    loading: !cache,
    error: null,
  }));
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProducts(version > 0)
      .then((products) => active && setState({ products, loading: false, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, loading: false, error })));
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
