import { unstable_cache } from "next/cache";
import {
  CatalogUnavailableError,
  getCategoriesForTenant,
  getProductsForTenant,
} from "@/lib/data";
import { FEATURES } from "@/lib/config";
import { buildMerchantFeed } from "@/lib/seo/merchant-feed";
import { getTenantContext } from "@/lib/tenant/context";
import type { TenantConfig } from "@/lib/tenant/types";

/**
 * Produktdatei fürs Google Merchant Center (docs/seo/merchant-feed.md).
 * Eine Stunde Cache über `unstable_cache`, weil die Route dynamisch ist und `revalidate`
 * nicht griffe. Der Mandant ist Argument und damit Teil des Schlüssels.
 * Ist das Backend weg: 503, NIE ein leerer Feed. Den läse Google als «alle Artikel
 * gelöscht»; bei 503 behält es den letzten Stand.
 */

const REVALIDATE_SECONDS = 3600;

async function renderFeed(tenant: TenantConfig): Promise<string> {
  const [products, categories] = await Promise.all([
    getProductsForTenant(tenant),
    getCategoriesForTenant(tenant),
  ]);
  return buildMerchantFeed({
    products,
    categories,
    domain: tenant.theme.domain,
    host: tenant.host,
  });
}

export async function GET(): Promise<Response> {
  if (!FEATURES.merchantFeed) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const tenant = await getTenantContext();

  const cached = unstable_cache(
    () => renderFeed(tenant),
    ["merchant-feed", tenant.id],
    { revalidate: REVALIDATE_SECONDS, tags: ["merchant-feed"] },
  );
  let body: string;
  try {
    body = await cached();
  } catch (err) {
    if (!(err instanceof CatalogUnavailableError)) throw err;
    return new Response("Katalog nicht verfügbar", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "600",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(body, {
    headers: {
      "Content-Type": "text/tab-separated-values; charset=utf-8",
      "Cache-Control": `public, max-age=0, s-maxage=${REVALIDATE_SECONDS}`,
    },
  });
}
