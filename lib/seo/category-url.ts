export const CATEGORY_PREFIX = "/kategorie/";

/** Kodiert: Handles können `&` oder Umlaute enthalten. */
export function categoryPath(handle: string): string {
  return `${CATEGORY_PREFIX}${encodeURIComponent(handle)}`;
}

/** `null` bei anderen oder kaputt kodierten Pfaden. */
export function categoryHandleFromPath(pathname: string): string | null {
  if (!pathname.startsWith(CATEGORY_PREFIX)) return null;
  const raw = pathname.slice(CATEGORY_PREFIX.length).replace(/\/$/, "");
  if (!raw || raw.includes("/")) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}
