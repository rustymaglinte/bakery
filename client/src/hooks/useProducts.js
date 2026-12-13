import { products } from "../data/products";

// Single source of product data for the UI. It returns the local seed data
// for now. When the backend exists, it will fetch from GET /api/products and
// use the same return shape, so components don't need to change.
export default function useProducts() {
  return { products, loading: false, error: null };
}
