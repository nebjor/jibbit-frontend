/**
 * Die einzige Datei, die den Aufbau eines Medusa-Produkts kennt; Komponenten lesen
 * `ProductView`.
 * Medusa v2 speichert Dezimalbeträge: CHF 27.00 ist `27`, nie durch 100 teilen.
 */

import type {
  StoreProduct,
  StoreProductVariant,
  StoreProductCategory,
} from "@medusajs/types";
import type {
  CategoryHandle,
  CategoryView,
  PackType,
  PriceTier,
  ProductVariantView,
  ProductView,
} from "./types";
import { normalizeGtin } from "./gtin";
import { availableQuantityOf } from "./stock";
import { MOCK_CATEGORIES } from "./mock-catalog";

/** Varianten-ID -> Preisstufen aus /store/price-tiers. */
export type TiersByVariant = Record<string, PriceTier[]>;

const PACK_TYPES: PackType[] = ["single", "display", "box"];

/**
 * Metadaten kann im Admin jeder ändern, darum geprüft: `units_per_pack: 0` ergäbe eine
 * Division durch null.
 */
function toPackaging(metadata: Record<string, unknown> | null | undefined): {
  unitsPerPack: number;
  packType: PackType;
} {
  const rawUnits = Number(metadata?.units_per_pack);
  const rawType = String(metadata?.pack_type ?? "");

  return {
    unitsPerPack:
      Number.isFinite(rawUnits) && rawUnits >= 1 ? Math.floor(rawUnits) : 1,
    packType: PACK_TYPES.includes(rawType as PackType)
      ? (rawType as PackType)
      : "single",
  };
}

/**
 * Unbekannte Handles unverändert durchlassen: auf eines zusammengelegt, wären in der
 * Navigation mehrere Kategorien zugleich aktiv. Nur Produkte ganz ohne Kategorie landen
 * bei «zubehoer».
 */
function toCategoryHandle(raw: string | null | undefined): CategoryHandle {
  const h = (raw ?? "").trim().toLowerCase().replace("zubehör", "zubehoer");
  return h || "zubehoer";
}

/**
 * Der erste Wert mit gültiger Prüfziffer, nicht der erste vorhandene: `barcode` darf
 * auch ein hauseigener Lagercode sein.
 */
function toGtin(
  v: Pick<StoreProductVariant, "ean" | "upc" | "barcode">,
): string | undefined {
  for (const raw of [v.ean, v.upc, v.barcode]) {
    const gtin = normalizeGtin(raw);
    if (gtin) return gtin;
  }
  return undefined;
}

function nonEmpty(raw: unknown): string | undefined {
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined;
}

const COLOR_OPTION = /^(farbe|colou?r)$/i;

/**
 * `variant.options` kennt nur `option_id` und Wert, den Namen der Option hat
 * `product.options`. Nur eine Option namens «Farbe» oder «Color» zählt.
 */
function toColor(
  v: Pick<StoreProductVariant, "options">,
  productOptions: StoreProduct["options"],
): string | undefined {
  const colorIds = new Set(
    (productOptions ?? [])
      .filter((o) => COLOR_OPTION.test(o.title ?? ""))
      .map((o) => o.id),
  );
  const hit = (v.options ?? []).find(
    (ov) =>
      (ov.option_id && colorIds.has(ov.option_id)) ||
      COLOR_OPTION.test(ov.option?.title ?? ""),
  );
  return nonEmpty(hit?.value);
}

/** Für die Tests exportiert. */
export function toVariantView(
  v: StoreProductVariant,
  tiers: PriceTier[] = [],
  productOptions: StoreProduct["options"] = null,
): ProductVariantView {
  const calc = v.calculated_price;
  return {
    id: v.id,
    title: v.title ?? "Standard",
    price: calc?.calculated_amount ?? 0,
    compareAt:
      calc?.original_amount != null &&
      calc.calculated_amount != null &&
      calc.original_amount > calc.calculated_amount
        ? calc.original_amount
        : undefined,
    inStock:
      v.manage_inventory === false ||
      v.allow_backorder === true ||
      (v.inventory_quantity ?? 0) > 0,
    availableQuantity: availableQuantityOf(v),
    // Ein leerer Text gilt als nicht gepflegt.
    image:
      typeof v.thumbnail === "string" && v.thumbnail.trim() !== ""
        ? v.thumbnail
        : undefined,
    gtin: toGtin(v),
    sku: nonEmpty(v.sku),
    color: toColor(v, productOptions),
    material: nonEmpty(v.material),
    // Eine einzelne Stufe ist kein Mengenrabatt.
    tiers: tiers.length > 1 ? tiers : [],
    ...toPackaging(v.metadata as Record<string, unknown> | null | undefined),
  };
}

/** Bei keiner oder mehreren Optionen undefined. */
function toOptionTitle(productOptions: StoreProduct["options"]): string | undefined {
  return productOptions?.length === 1 ? nonEmpty(productOptions[0].title) : undefined;
}

export function toProductView(
  p: StoreProduct,
  tiersByVariant: TiersByVariant = {},
): ProductView {
  const variants = (p.variants ?? []).map((v) =>
    toVariantView(v, tiersByVariant[v.id], p.options),
  );
  const cheapest = variants.reduce<ProductVariantView | undefined>(
    (min, v) => (!min || v.price < min.price ? v : min),
    undefined,
  );

  const category = p.categories?.[0]?.handle ?? p.collection?.handle;

  return {
    id: p.id,
    handle: p.handle ?? p.id,
    title: p.title ?? "",
    brand: String(p.metadata?.brand ?? ""),
    subtitle: p.subtitle ?? "",
    description: p.description ?? "",
    categoryHandle: toCategoryHandle(category),
    currency:
      p.variants?.[0]?.calculated_price?.currency_code?.toUpperCase() ?? "CHF",
    price: cheapest?.price ?? 0,
    compareAt: cheapest?.compareAt,
    variants,
    optionTitle: toOptionTitle(p.options),
    images: (p.images ?? []).map((i) => i.url).filter(Boolean),
    featured: p.tags?.some((t) => t.value === "featured") ?? false,
    material: nonEmpty(p.material),
    tierExtras: toTierExtras(p),
    updatedAt: toUpdatedAt(p),
  };
}

/**
 * Jüngster `updated_at` von Produkt und Varianten, für `<lastmod>`. Fehlt er, bleibt das
 * Feld leer: ein geratenes Datum entwertet die Angabe bei Google. Änderungen an Preis
 * und Bestand bewegen ihn nicht.
 */
function toUpdatedAt(
  p: Pick<StoreProduct, "updated_at" | "variants">,
): string | undefined {
  const stamps = [p.updated_at, ...(p.variants ?? []).map((v) => v.updated_at)]
    .map((raw) => (raw ? new Date(raw).getTime() : NaN))
    .filter((t) => Number.isFinite(t));
  return stamps.length
    ? new Date(Math.max(...stamps)).toISOString()
    : undefined;
}

/**
 * Aus dem Admin-Widget «Preistabelle» (`product.metadata.preistabelle`). Das Foto ist
 * die ID eines Produktbilds; Unbekanntes fällt still weg.
 */
function toTierExtras(
  p: Pick<StoreProduct, "metadata" | "images">,
): Record<number, { label?: string; image?: string }> {
  const raw = (p.metadata?.preistabelle as { stufen?: unknown } | undefined)
    ?.stufen;
  if (!Array.isArray(raw)) return {};
  const urlById = new Map(
    (p.images ?? [])
      .filter((i) => i?.id && i?.url)
      .map((i) => [i.id, i.url] as const),
  );
  const out: Record<number, { label?: string; image?: string }> = {};
  for (const e of raw as Record<string, unknown>[]) {
    const min = Number(e?.min_quantity);
    if (!Number.isInteger(min) || min < 1) continue;
    const label =
      typeof e.label === "string" && e.label.trim() ? e.label.trim() : undefined;
    const image =
      typeof e.image_id === "string" ? urlById.get(e.image_id) : undefined;
    if (label || image) out[min] = { label, image };
  }
  return out;
}

export function toCategoryView(c: StoreProductCategory): CategoryView {
  const handle = toCategoryHandle(c.handle);
  const fallback = MOCK_CATEGORIES.find((m) => m.handle === handle);
  return {
    id: c.id,
    handle,
    name: c.name ?? fallback?.name ?? handle,
    description: c.description ?? fallback?.description ?? "",
    ...(c.metadata && Object.keys(c.metadata).length ? { metadata: c.metadata } : {}),
  };
}
