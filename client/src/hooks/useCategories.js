import { useCategoriesQuery } from "./queries";

export default function useCategories() {
  const { data, loading, error, reload } = useCategoriesQuery();
  return { categories: data ?? [], loading, error, reload };
}
