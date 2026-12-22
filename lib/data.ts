/**
 * Einzige Stelle, die Komponenten Katalogdaten liefert.
 * In Dev und Test ersetzt der Beispielkatalog ein fehlendes Backend. In Produktion nie:
 * Produkte werfen `CatalogUnavailableError`, Kategorien werden zur leeren Liste.
 * Die Zwischenspeicher sind nach Mandant getrennt. Ein gemeinsamer Wert gäbe einem
 * Mandanten die Region eines anderen.
 */

import "server-only";

import { unstable_cache } from "next/cache";

import { getSdkForTenant, isBackendConfigured } from "./medusa";
import { getTenantContext } from "./tenant/context";
import type { TenantConfig } from "./tenant/types";
import { toProductView, toCategoryView, type TiersByVariant } from "./adapters";
import { MOCK_CATEGORIES, MOCK_PRODUCTS } from "./mock-catalog";
import type { CategoryHandle, CategoryView, ProductView } from "./types";
import { parseAktionen, type Aktion } from "./aktionen";
import type Medusa from "@medusajs/js-sdk";

/**
 * Die Seiten sind wegen `headers()` und Cookies immer dynamisch, darum liegen die
 * Katalogabfragen im Datencache von Next (je Mandant, Tag `catalog`). Fehler werden
 * nicht gecacht. Nur in Produktion: `unstable_cache` braucht die Next-Laufzeit.
 */
export const CATALOG_REVALIDATE_SECONDS = 60;

function catalogCache<T>(fn: () => Promise<T>, keyParts: string[]): Promise<T> {
  if (process.env.NODE_ENV !== "production") return fn();
  return unstable_cache(fn, ["catalog", ...keyParts], {
    revalidate: CATALOG_REVALIDATE_SECONDS,
    tags: ["catalog"],
  })();
}

export class CatalogUnavailableError extends Error {
  constructor(where: string) {
    super(`Katalog nicht verfügbar (${where})`);
    this.name = "CatalogUnavailableError";
  }
}

function mockAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}

function mockOrThrow<T>(mock: T, where: string): T {
  if (mockAllowed()) return mock;
  throw new CatalogUnavailableError(where);
}

const warnedFor = new Set<string>();
function warnFallback(tenant: TenantConfig, where: string, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  const key = `${tenant.id}:${where}`;
  if (!warnedFor.has(key)) {
    const effect = mockAllowed() ? "serving MOCK catalog" : "no mock in production";
    console.warn(
      `[jibbit:${tenant.id}] Medusa backend unavailable — ${effect}. (${where}: ${msg})`,
    );
    warnedFor.add(key);
  }
}

/** Nur Treffer bleiben im Cache, ein Fehlschlag wird bei der nächsten Anfrage wiederholt. */
const regionIdPromises = new Map<string, Promise<string | undefined>>();

async function getRegionId(tenant: TenantConfig, sdk: Medusa): Promise<string | undefined> {
  if (!isBackendConfigured(tenant)) return undefined;
  let promise = regionIdPromises.get(tenant.id);
  if (!promise) {
    promise = (async () => {
      try {
        const { regions } = await sdk.store.region.list();
        const ch = regions?.find((r) =>
          r.countries?.some((c) => c.iso_2 === "ch"),
        );
        return (ch ?? regions?.[0])?.id;
      } catch (err) {
        warnFallback(tenant, "regions", err);
        return undefined;
      }
    })();
    regionIdPromises.set(tenant.id, promise);
    const pending = promise;
    void pending.then((id) => {
      if (!id && regionIdPromises.get(tenant.id) === pending) {
        regionIdPromises.delete(tenant.id);
      }
    });
  }
  return promise;
}

/**
 * Auch für den Warenkorb: eine zweite Regionsabfrage mit eigenem Cache soll es nicht
 * geben.
 */
export async function getCurrentRegionId(): Promise<string | undefined> {
  const tenant = await getTenantContext();
  return getRegionId(tenant, getSdkForTenant(tenant));
}

/**
 * `null`, wenn das Backend fehlt. Getrennt von `getCategories`, weil die IDs des
 * Beispielkatalogs keine Medusa-IDs sind und als Filter still nichts fänden.
 */
async function fetchBackendCategories(
  tenant: TenantConfig,
  sdk: Medusa,
): Promise<CategoryView[] | null> {
  if (!isBackendConfigured(tenant)) return null;
  try {
    const { product_categories } = await sdk.store.category.list({
      fields: "id,name,handle,description,is_active,+metadata",
      // Ohne Angabe liefert die Store-API nur die ersten 50.
      limit: 200,
    });
    if (!product_categories?.length) return null;
    // Die Store-API filtert inaktive Kategorien schon selbst; das hier ist die
    // Absicherung.
    const aktiv = product_categories.filter(
      (c) => (c as { is_active?: boolean }).is_active !== false,
    );
    return aktiv.length ? aktiv.map(toCategoryView) : null;
  } catch (err) {
    warnFallback(tenant, "categories", err);
    return null;
  }
}

export async function getCategories(): Promise<CategoryView[]> {
  return getCategoriesForTenant(await getTenantContext());
}

/**
 * Für einen bereits aufgelösten Mandanten: in `unstable_cache` ist `headers()` nicht
 * erlaubt.
 */
export async function getCategoriesForTenant(
  tenant: TenantConfig,
): Promise<CategoryView[]> {
  return catalogCache(
    async () =>
      (await fetchBackendCategories(tenant, getSdkForTenant(tenant))) ??
      (mockAllowed() ? MOCK_CATEGORIES : []),
    ["categories", tenant.id],
  );
}

export async function getCategory(
  handle: string,
): Promise<CategoryView | undefined> {
  const all = await getCategories();
  return all.find((c) => c.handle === handle);
}

/**
 * ⚠️ `inventory_quantity`, `manage_inventory` und `allow_backorder` müssen hier stehen.
 * Medusa liefert sie sonst nicht mit, und der Shop zeigt still JEDEN Artikel als
 * ausverkauft (`toVariantView` in lib/adapters.ts).
 * `+` ergänzt ein Feld, `*` lädt eine Relation mit.
 */
export const PRODUCT_FIELDS =
  "*variants.calculated_price,*images,*categories,*tags,+metadata," +
  "*options,*variants.options," +
  "+variants.inventory_quantity,+variants.manage_inventory," +
  // Bild je Variante; fehlt das Feld, zeigt still jede Variante das erste Produktbild.
  "+variants.allow_backorder,+variants.thumbnail," +
  // Steckt schon in `*variants`, steht aber hier, damit die GTINs bei einer engeren
  // Auswahl nicht still verschwinden.
  "+variants.ean,+variants.upc,+variants.barcode";

export async function getProducts(opts?: {
  category?: CategoryHandle;
  limit?: number;
}): Promise<ProductView[]> {
  return getProductsForTenant(await getTenantContext(), opts);
}

/**
 * Für einen bereits aufgelösten Mandanten: in `unstable_cache` ist `headers()` nicht
 * erlaubt.
 */
export function getProductsForTenant(
  tenant: TenantConfig,
  opts?: {
    category?: CategoryHandle;
    limit?: number;
  },
): Promise<ProductView[]> {
  return catalogCache(
    () => fetchProductsForTenant(tenant, opts),
    ["products", tenant.id, opts?.category ?? "", String(opts?.limit ?? "")],
  );
}

async function fetchProductsForTenant(
  tenant: TenantConfig,
  opts?: {
    category?: CategoryHandle;
    limit?: number;
  },
): Promise<ProductView[]> {
  const filterMock = (list: ProductView[]) => {
    const scoped = opts?.category
      ? list.filter((p) => p.categoryHandle === opts.category)
      : list;
    return opts?.limit ? scoped.slice(0, opts.limit) : scoped;
  };

  const sdk = getSdkForTenant(tenant);

  const regionId = await getRegionId(tenant, sdk);
  if (!regionId) return mockOrThrow(filterMock(MOCK_PRODUCTS), "regions");

  try {
    // Zuerst die echte Kategorie-ID: `limit` griffe sonst vor dem Kategoriefilter und
    // verschluckte Produkte.
    let categoryId: string | undefined;
    if (opts?.category) {
      const backendCategories = await fetchBackendCategories(tenant, sdk);
      categoryId = backendCategories?.find(
        (c) => c.handle === opts.category,
      )?.id;
    }

    const query = {
      region_id: regionId,
      fields: PRODUCT_FIELDS,
      ...(categoryId ? { category_id: [categoryId] } : {}),
    };
    const products = opts?.limit
      ? ((await sdk.store.product.list({ ...query, limit: opts.limit }))
          .products ?? [])
      : await listAllProducts(tenant, sdk, query);
    if (!products.length) return mockAllowed() ? filterMock(MOCK_PRODUCTS) : [];

    // Die Kacheln zeigen den besten Staffelpreis.
    const tiers = await fetchPriceTiers(
      tenant,
      sdk,
      products.flatMap((p) => (p.variants ?? []).map((v) => v.id)),
      regionId,
    );
    const views = products.map((p) => toProductView(p, tiers));
    // Absicherung, falls die Kategorie-ID nicht zu finden war.
    return opts?.category && !categoryId
      ? views.filter((p) => p.categoryHandle === opts.category)
      : views;
  } catch (err) {
    warnFallback(tenant, "products", err);
    return mockOrThrow(filterMock(MOCK_PRODUCTS), "products");
  }
}

/**
 * Alle Produkte, seitenweise, damit Sitemap und Feed vollständig sind.
 * `PRODUCT_MAX_PAGES` ist die Notbremse gegen ein Backend, das endlos volle Seiten
 * liefert.
 */
const PRODUCT_PAGE_SIZE = 100;
const PRODUCT_MAX_PAGES = 100;

type ProductListQuery = NonNullable<
  Parameters<Medusa["store"]["product"]["list"]>[0]
>;
type ProductListPage = Awaited<ReturnType<Medusa["store"]["product"]["list"]>>;

async function listAllProducts(
  tenant: TenantConfig,
  sdk: Medusa,
  query: Omit<ProductListQuery, "limit" | "offset">,
): Promise<ProductListPage["products"]> {
  const all: ProductListPage["products"] = [];

  for (let page = 0; page < PRODUCT_MAX_PAGES; page++) {
    const { products, count } = await sdk.store.product.list({
      ...query,
      limit: PRODUCT_PAGE_SIZE,
      offset: page * PRODUCT_PAGE_SIZE,
    });
    all.push(...(products ?? []));
    const complete =
      !products?.length ||
      products.length < PRODUCT_PAGE_SIZE ||
      (typeof count === "number" && all.length >= count);
    if (complete) return all;
  }

  console.error(
    `[jibbit:${tenant.id}] Produktliste nach ${PRODUCT_MAX_PAGES} Seiten ` +
      `(${all.length} Produkte) abgebrochen — Sitemap und Feed sind unvollständig.`,
  );
  return all;
}

/**
 * Staffelpreise. Eigene Anfrage, weil `/store/products` immer für Menge 1 rechnet; die
 * Route liegt im Backend unter `api/store/price-tiers` und nimmt höchstens 50 Varianten.
 * Ohne die Route gibt es keine Preistabelle, aber keinen Fehler.
 */
const PRICE_TIERS_MAX_VARIANTS = 50;

async function fetchPriceTiers(
  tenant: TenantConfig,
  sdk: Medusa,
  variantIds: string[],
  regionId: string,
): Promise<TiersByVariant> {
  if (!variantIds.length) return {};

  const chunks: string[][] = [];
  for (let i = 0; i < variantIds.length; i += PRICE_TIERS_MAX_VARIANTS) {
    chunks.push(variantIds.slice(i, i + PRICE_TIERS_MAX_VARIANTS));
  }

  try {
    const responses = await Promise.all(
      chunks.map((ids) =>
        sdk.client.fetch<{
          tiers: Record<
            string,
            {
              min_quantity: number;
              max_quantity: number | null;
              amount: number;
              original_amount?: number;
            }[]
          >;
        }>("/store/price-tiers", {
          query: { variant_id: ids, region_id: regionId },
        }),
      ),
    );

    return Object.fromEntries(
      responses.flatMap((res) => Object.entries(res?.tiers ?? {})).map(([variantId, rows]) => [
        variantId,
        rows.map((r) => ({
          minQuantity: r.min_quantity,
          maxQuantity: r.max_quantity,
          price: r.amount,
          ...(r.original_amount != null && r.original_amount > r.amount
            ? { compareAt: r.original_amount }
            : {}),
        })),
      ]),
    );
  } catch (err) {
    warnFallback(tenant, "price-tiers", err);
    return {};
  }
}

export async function getProduct(
  handle: string,
): Promise<ProductView | undefined> {
  const tenant = await getTenantContext();
  // `null` statt `undefined`: der Datencache serialisiert als JSON.
  const view = await catalogCache(
    async () => (await fetchProduct(tenant, handle)) ?? null,
    ["product", tenant.id, handle],
  );
  return view ?? undefined;
}

async function fetchProduct(
  tenant: TenantConfig,
  handle: string,
): Promise<ProductView | undefined> {
  const sdk = getSdkForTenant(tenant);

  const findMock = () => MOCK_PRODUCTS.find((p) => p.handle === handle);

  const regionId = await getRegionId(tenant, sdk);
  if (!regionId) return mockOrThrow(findMock(), "regions");

  let products;
  try {
    ({ products } = await sdk.store.product.list({
      handle,
      region_id: regionId,
      limit: 1,
      fields: PRODUCT_FIELDS,
    }));
  } catch (err) {
    warnFallback(tenant, "product", err);
    return mockOrThrow(findMock(), "product");
  }

  const found = products?.[0];
  if (!found) return mockAllowed() ? findMock() : undefined;

  const tiers = await fetchPriceTiers(
    tenant,
    sdk,
    (found.variants ?? []).map((v) => v.id),
    regionId,
  );
  return toProductView(found, tiers);
}

/** Holt eines mehr, weil das Produkt selbst herausfällt. */
export async function getRelatedProducts(
  product: ProductView,
  limit = 4,
): Promise<ProductView[]> {
  const all = await getProducts({
    category: product.categoryHandle,
    limit: limit + 1,
  });
  return all.filter((p) => p.handle !== product.handle).slice(0, limit);
}

const AKTIONEN_REVALIDATE_SECONDS = 60;

/**
 * Laufende Aktionen für den Banner, aus der eigenen Backend-Route `/store/aktionen`.
 * Fällt nie aus: jeder Fehler ergibt eine leere Liste, auch der Beispielkatalog erfindet
 * keine Aktion.
 */
export async function getAktionen(): Promise<Aktion[]> {
  try {
    const tenant = await getTenantContext();
    if (!isBackendConfigured(tenant)) return [];
    const sdk = getSdkForTenant(tenant);
    const res = await sdk.client.fetch<unknown>("/store/aktionen", {
      next: { revalidate: AKTIONEN_REVALIDATE_SECONDS },
    });
    return parseAktionen(res, Date.now());
  } catch (err) {
    try {
      warnFallback(await getTenantContext(), "aktionen", err);
    } catch {
      // Selbst die Warnung darf den Seitenaufbau nicht kippen.
    }
    return [];
  }
}
