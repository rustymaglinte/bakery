import { useEffect } from "react";
import { useLocation } from "react-router";

// Client-side navigation to "/#products" doesn't scroll by itself.
export default function useScrollToHash() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    el?.scrollIntoView();
  }, [hash]);
}
