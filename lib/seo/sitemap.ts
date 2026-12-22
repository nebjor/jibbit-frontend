/**
 * Einträge der Sitemap: nur kanonische, indexierbare Adressen, keine Umleitungen und
 * keine `?variant=`-Adressen (docs/seo/url-structure.md).
 * `lastmod` nur an Produkten, weil es nur dort ein echtes Datum gibt. `priority`
 * ignoriert Google, andere Suchmaschinen lesen es.
 */

import type { MetadataRoute } from "next";
import type { CategoryView, ProductView } from "../types";
import handleData from "./handle-redirects.data.json";
import { absoluteImages, productUrl } from "./jsonld";
import { categoryPath } from "./category-url";

/**
 * Wer hier eine Seite ergänzt, prüft ihr `robots`: eine `noindex`-Seite in der Sitemap
 * meldet die Search Console als Fehler.
 */
export const SITEMAP_STATIC_PATHS = [
  "",
  "/impressum",
  "/agb",
  "/datenschutz",
  "/widerrufsrecht",
  "/service/kontakt",
  "/service/versand",
  "/service/zahlungsarten",
  "/service/rueckgabe",
  "/service/faq",
] as const;

/** Google: höchstens 1000 Bilder je `<url>`. */
const MAX_IMAGES_PER_URL = 1000;

/** Next setzt Adressen unmaskiert ins XML; ein `&` machte die Sitemap ungültig. */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastModified(raw: string | undefined, now: Date): Date | undefined {
  if (!raw) return undefined;
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return undefined;
  return date.getTime() > now.getTime() ? undefined : date;
}

export interface SitemapOptions {
  domain: string;
  /** Für die Bildproxy-Pfade. */
  host: string;
  products: ProductView[];
  categories: CategoryView[];
  /** Injizierbar, damit Tests nicht altern. */
  now?: Date;
}

export function sitemapEntries({
  domain,
  host,
  products,
  categories,
  now = new Date(),
}: SitemapOptions): MetadataRoute.Sitemap {
  const base = `https://${domain}`;

  // Das Backend kann ein Produkt zweimal liefern, wenn während des Blätterns eines
  // dazukommt.
  const seen = new Set<string>();
  const once = (entries: MetadataRoute.Sitemap) =>
    entries.filter((e) => (seen.has(e.url) ? false : (seen.add(e.url), true)));

  return once([
    ...SITEMAP_STATIC_PATHS.map((path) => ({
      url: `${base}${path}`,
      priority: path === "" ? 1 : 0.6,
    })),
    ...categories
      // Umbenannte Kategorien sind Umleitungen, auch wenn das Backend sie noch
      // ausliefert.
      .filter((c) => !Object.hasOwn(handleData.kategorien, c.handle))
      .map((c) => ({
        url: `${base}${categoryPath(c.handle)}`,
        priority: 0.8,
      })),
    ...products
      .filter((p) => p.handle)
      .map((p) => {
        const images = absoluteImages(p.images, domain, host)
          .slice(0, MAX_IMAGES_PER_URL)
          .map(xmlEscape);
        const modified = lastModified(p.updatedAt, now);
        return {
          url: xmlEscape(productUrl(domain, p.handle)),
          priority: 0.7,
          ...(modified ? { lastModified: modified } : {}),
          ...(images.length ? { images } : {}),
        };
      }),
  ]);
}
