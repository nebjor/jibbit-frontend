import type { MetadataRoute } from "next";
import { getProducts, getCategories } from "@/lib/data";
import { getTenantContext } from "@/lib/tenant/context";
import { isSiteIndexable } from "@/lib/seo/indexing";
import { sitemapEntries } from "@/lib/seo/sitemap";

/**
 * Inhalt: lib/seo/sitemap.ts. Leer ist die Sitemap nur auf einem gesperrten Deployment.
 * Ist das Backend weg, wirft `getProducts()` und die Route antwortet mit 5xx: Google
 * behält dann den letzten Stand. Eine Sitemap ohne Produkte mit Status 200 hiesse «diese
 * Seiten gibt es nicht mehr».
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Zuerst der Mandant, das hält die Route dynamisch (app/robots.ts).
  const tenant = await getTenantContext();

  if (!isSiteIndexable()) return [];

  let products, categories;
  try {
    [products, categories] = await Promise.all([
      getProducts(),
      getCategories(),
    ]);
  } catch (err) {
    console.error(
      `[seo:${tenant.id}] sitemap.xml: Katalog nicht abrufbar — die Route ` +
        "antwortet mit einem Fehler statt mit einer Sitemap ohne Produkte.",
      err,
    );
    throw err;
  }

  if (products.length === 0 || categories.length === 0) {
    console.error(
      `[seo:${tenant.id}] sitemap.xml: ${products.length} Produkte, ` +
        `${categories.length} Kategorien — die Sitemap ist unvollständig. ` +
        "Backend und Publishable Key prüfen.",
    );
  }

  return sitemapEntries({
    domain: tenant.theme.domain,
    host: tenant.host,
    products,
    categories,
  });
}
