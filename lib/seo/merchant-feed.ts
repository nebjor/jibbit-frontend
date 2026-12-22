/**
 * Produktdatei fürs Google Merchant Center (docs/seo/merchant-feed.md).
 * Google gleicht jede Zeile mit der Produktseite ab. Darum rechnet dieses Modul nichts
 * selbst, was lib/seo/jsonld.ts schon rechnet, sondern ruft dieselben Helfer.
 * Kategorien wahrheitsgemäss angeben, auch wenn Google Tabakzubehör ablehnt: eine
 * Tarnkategorie wäre «Misrepresentation» und kostet das ganze Konto.
 */

import { DELIVERY, SHIPPING, STORE } from "../config";
import { normalizeGtin } from "../gtin";
import { unitPriceFor } from "../pricing";
import type { CategoryView, ProductView, ProductVariantView } from "../types";
import {
  absoluteImages,
  brandOf,
  imagesForVariant,
  money,
  offerId,
  productUrl,
  variantUrl,
} from "./jsonld";

/**
 * Der Wert in `shipping` schlägt die Einstellungen des Kontos, darum stehen auch
 * Lieferzeiten und Gratisgrenze hier. Welche Spalten absichtlich fehlen:
 * docs/seo/merchant-feed.md.
 */
export const MERCHANT_FEED_COLUMNS = [
  "id",
  "title",
  "description",
  "link",
  "canonical_link",
  "image_link",
  "availability",
  "price",
  "brand",
  "gtin",
  "identifier_exists",
  "condition",
  "item_group_id",
  "size",
  "shipping",
  "free_shipping_threshold",
  "google_product_category",
  "product_type",
  "color",
  "material",
  "custom_label_0",
  "custom_label_1",
] as const;

export type MerchantFeedColumn = (typeof MERCHANT_FEED_COLUMNS)[number];
export type MerchantFeedRow = Record<MerchantFeedColumn, string>;

/**
 * Reihenfolge der Werte. Ohne diese Angabe in der Kopfzeile läse Google sie als
 * `country:region:service:price`.
 */
const SHIPPING_FIELDS = [
  "country",
  "price",
  "min_handling_time",
  "max_handling_time",
  "min_transit_time",
  "max_transit_time",
] as const;

export function feedHeader(column: MerchantFeedColumn): string {
  return column === "shipping"
    ? `shipping(${SHIPPING_FIELDS.join(":")})`
    : column;
}

/** Das einzige Lieferland. */
const SHIP_TO = "CH";

/** Dieselbe Regel wie `shippingDetailsJsonLd` im JSON-LD. */
export function feedShipping(unitPrice: number, currency: string): string {
  const rate = unitPrice >= SHIPPING.freeThreshold ? 0 : SHIPPING.rate;
  return [
    SHIP_TO,
    feedPrice(rate, currency),
    DELIVERY.handlingDaysMin,
    DELIVERY.handlingDaysMax,
    DELIVERY.transitDaysMin,
    DELIVERY.transitDaysMax,
  ].join(":");
}

/**
 * Google-Kategorie und erwartete Einordnung je Kategorie-Handle. 600 ist Rauchzubehör,
 * 4082 Aschenbecher. «Zubehör» ist ein Sammelkorb und bekommt keine; Google ordnet dann
 * selbst zu.
 */
const CATEGORY_RULES: Record<
  string,
  { googleCategory: string; policyLabel: string }
> = {
  papers: { googleCategory: "600", policyLabel: "tabakzubehoer-papers" },
  filter: { googleCategory: "600", policyLabel: "tabakzubehoer-filter" },
  "filter-tips": { googleCategory: "600", policyLabel: "tabakzubehoer-filter" },
  aschenbecher: { googleCategory: "4082", policyLabel: "zubehoer-unkritisch" },
};

/** Auch wenn er im Admin unter «Zubehör» liegt. */
const ASHTRAY = /aschenbecher|ashtray/i;

function categoryRule(product: ProductView) {
  return (
    CATEGORY_RULES[product.categoryHandle] ??
    (ASHTRAY.test(product.title) ? CATEGORY_RULES.aschenbecher : undefined)
  );
}

const PACK_LABEL: Record<ProductVariantView["packType"], string> = {
  single: "einzeln",
  display: "display",
  box: "box",
};

/**
 * Entfernt, was eine TSV-Zeile zerlegt: Tabs, Zeilenumbrüche und gerade
 * Anführungszeichen.
 */
export function sanitize(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/[\t\r\n\v\f]+/g, " ")
    .replace(/"/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Grenzen von Google. */
const TITLE_MAX = 150;
const DESCRIPTION_MAX = 5000;

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max).trimEnd() : value;
}

export function feedPrice(amount: number, currency: string): string {
  return `${money(amount)} ${currency}`;
}

export interface MerchantFeedOptions {
  products: ProductView[];
  categories?: CategoryView[];
  domain: string;
  /** Für die Bildproxy-Pfade. */
  host: string;
}

/**
 * Eine Zeile je Variante. `link` wählt sie vor (gleich `Offer.url`), `canonical_link`
 * ist immer die Adresse ohne Parameter.
 */
export function merchantFeedRows({
  products,
  categories = [],
  domain,
  host,
}: MerchantFeedOptions): MerchantFeedRow[] {
  const categoryName = new Map(categories.map((c) => [c.handle, c.name]));
  const rows: MerchantFeedRow[] = [];

  for (const product of products) {
    const single = product.variants.length === 1;
    const rule = categoryRule(product);
    const currency = product.currency || STORE.currency;
    const baseDescription = product.description || product.subtitle;
    const brand = brandOf(product);

    for (const variant of product.variants) {
      const unit = unitPriceFor(variant.tiers, 1, variant.price);
      const gtin = normalizeGtin(variant.gtin) ?? "";
      const [image] = absoluteImages(
        imagesForVariant(product, variant),
        domain,
        host,
      );

      rows.push({
        // An der Kennung hängt die Artikelhistorie im Merchant Center.
        id: sanitize(offerId(variant)),
        title: clip(
          sanitize(single ? product.title : `${product.title} – ${variant.title}`),
          TITLE_MAX,
        ),
        // Pflichtfeld: ohne gepflegten Text der Titel.
        description: clip(
          sanitize(
            !baseDescription
              ? single
                ? product.title
                : `${product.title} – ${variant.title}`
              : single
                ? baseDescription
                : `${variant.title}: ${baseDescription}`,
          ),
          DESCRIPTION_MAX,
        ),
        link: single
          ? productUrl(domain, product.handle)
          : variantUrl(domain, product.handle, variant.id),
        canonical_link: productUrl(domain, product.handle),
        image_link: image ?? "",
        availability: variant.inStock ? "in_stock" : "out_of_stock",
        price: feedPrice(unit, currency),
        brand: sanitize(brand),
        gtin,
        // Nie `no`: Markenartikel haben eine GTIN, auch wenn sie hier fehlt.
        identifier_exists: brand || gtin ? "yes" : "",
        condition: "new",
        item_group_id: single ? "" : sanitize(product.handle),
        size: single ? "" : sanitize(variant.title),
        shipping: feedShipping(unit, currency),
        free_shipping_threshold: `${SHIP_TO}:${feedPrice(SHIPPING.freeThreshold, currency)}`,
        google_product_category: rule?.googleCategory ?? "",
        product_type: sanitize(categoryName.get(product.categoryHandle)),
        color: sanitize(variant.color),
        material: sanitize(variant.material ?? product.material),
        custom_label_0: rule?.policyLabel ?? "",
        custom_label_1: PACK_LABEL[variant.packType],
      });
    }
  }

  return rows;
}

export function renderMerchantFeed(rows: MerchantFeedRow[]): string {
  const lines = [
    MERCHANT_FEED_COLUMNS.map(feedHeader).join("\t"),
    ...rows.map((row) => MERCHANT_FEED_COLUMNS.map((c) => row[c]).join("\t")),
  ];
  return lines.join("\n") + "\n";
}

export function buildMerchantFeed(options: MerchantFeedOptions): string {
  return renderMerchantFeed(merchantFeedRows(options));
}
