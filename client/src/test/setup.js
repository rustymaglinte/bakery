import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { resetProductsCache } from "../hooks/useProducts";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
  resetProductsCache();
  localStorage.clear();
  vi.unstubAllGlobals();
});

// Image previews use object URLs, which jsdom can't create from its File objects.
URL.createObjectURL = () => "blob:preview";
URL.revokeObjectURL = () => {};
