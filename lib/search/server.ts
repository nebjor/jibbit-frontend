import "server-only";

import { getProducts, getCategories } from "../data";
import type { ProductView, CategoryView } from "../types";
import type { SearchDoc } from "./engine";

export function toSearchDoc(
  p: ProductView,
  categories: CategoryView[],
): SearchDoc {
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    brand: p.brand,
    subtitle: p.subtitle,
    category:
      categories.find((c) => c.handle === p.categoryHandle)?.name ?? "",
    description: p.description,
    price: p.price,
    currency: p.currency,
  };
}

export async function getSearchDocs(): Promise<SearchDoc[]> {
  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories(),
  ]);
  return products.map((p) => toSearchDoc(p, categories));
}
