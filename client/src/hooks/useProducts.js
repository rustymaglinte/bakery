import { useProductsQuery } from "./queries";

// Products currently on sale: { id, category, name, description, priceCents, imageUrl, ... }
export default function useProducts() {
  const { data, loading, error, reload } = useProductsQuery();
  return { products: data ?? [], loading, error, reload };
}
