import { useEffect, useState } from "react";
import { api } from "../api/client";

// Categories rarely change, so one request is shared by every component
// on the page (product tabs, footer, admin form).
let cached = null;
let inFlight = null;

function loadCategories() {
  inFlight ??= api("/categories")
    .then((data) => (cached = data))
    .finally(() => (inFlight = null));
  return inFlight;
}

export default function useCategories() {
  const [state, setState] = useState(() => ({
    categories: cached ?? [],
    loading: !cached,
    error: null,
  }));

  useEffect(() => {
    if (cached) return;
    let active = true;
    loadCategories()
      .then((categories) => active && setState({ categories, loading: false, error: null }))
      .catch((error) => active && setState({ categories: [], loading: false, error }));
    return () => {
      active = false;
    };
  }, []);

  return state;
}
