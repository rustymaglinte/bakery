import useApi from "./useApi";

// Products currently on sale: { id, category, name, description, priceCents, imageUrl }
export default function useProducts() {
  const { data, loading, error, reload } = useApi("/products");
  return { products: data ?? [], loading, error, reload };
}
