import { categoryHandleFromPath } from "./seo/category-url";

/**
 * EXAKTER Vergleich mit den geladenen Handles, kein Präfix: `filter` darf `filter-tips`
 * nicht mitmarkieren.
 */

/**
 * `""` steht für «Alles», `null` für keinen aktiven Eintrag (ausserhalb des Katalogs
 * oder unbekannte Kategorie).
 */
export function activeCategory(
  pathname: string,
  kategorie: string | null,
  handles: readonly string[],
): string | null {
  const fromPath = categoryHandleFromPath(pathname);
  if (fromPath !== null) return handles.includes(fromPath) ? fromPath : null;
  if (pathname !== "/") return null;
  if (!kategorie) return "";
  return handles.includes(kategorie) ? kategorie : null;
}
