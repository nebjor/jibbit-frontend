import { permanentRedirect } from "next/navigation";
import { categoryPath } from "@/lib/seo/category-url";

/**
 * Frühere Adresse des Katalogs, aussen noch verlinkt: dauerhafte Umleitung (308) auf die
 * Startseite, mit Query.
 */
export default async function ShopRedirect({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;

  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const values = Array.isArray(value)
      ? value
      : value === undefined
        ? []
        : [value];
    for (const v of values) qs.append(key, v);
  }

  const query = qs.toString();
  // Gleich auf die Kategorieseite, das spart einen Sprung.
  const kategorie = qs.get("kategorie");
  if (kategorie) {
    qs.delete("kategorie");
    const rest = qs.toString();
    permanentRedirect(categoryPath(kategorie) + (rest ? `?${rest}` : ""));
  }
  permanentRedirect(query ? `/?${query}` : "/");
}
