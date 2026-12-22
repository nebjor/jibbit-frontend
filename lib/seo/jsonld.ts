/**
 * JSON-LD (schema.org) für den Shop: reine Funktionen, kein React, kein Netz. Format,
 * Begründungen und Quellen: docs/seo/jsonld-format.md.
 * Das Markup muss sagen, was an der Kasse wirklich passiert (Preis, Verfügbarkeit, keine
 * Rückgabe bei Sinneswandel). Abweichungen kosten die Shopping-Eignung.
 */

import {
  BUSINESS,
  DELIVERY,
  PICKUP,
  RETURNS,
  SHIPPING,
  STORE,
} from "../config";
import { openingHoursSpecification } from "../checkout/pickup";
import { gtinProperty, normalizeGtin } from "../gtin";
import { toMediaSrc } from "../media";
import { knownBrand } from "../placeholder";
import { VARIANT_PARAM, unitPriceFor } from "../pricing";
import type { ProductVariantView, ProductView } from "../types";

export type JsonLdObject = Record<string, unknown>;

/** UN/CEFACT-Code für «Stück». Steht an jeder Mengenangabe. */
const PIECE = "H87";
/** UN/CEFACT-Code für «Tag». Steht an Bearbeitungs- und Transportzeit. */
const DAY = "DAY";

const SCHEMA = "https://schema.org";

/**
 * Lässt leere Felder rekursiv weg: `"brand": null` wäre in JSON-LD eine Aussage, ein
 * fehlendes Feld nicht.
 */
export function prune<T>(value: T): T {
  if (Array.isArray(value)) {
    const arr = value
      .map((v) => prune(v))
      .filter((v) => v !== undefined && v !== null);
    return arr as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: JsonLdObject = {};
    for (const [k, v] of Object.entries(value as JsonLdObject)) {
      const cleaned = prune(v);
      if (cleaned === undefined || cleaned === null) continue;
      if (Array.isArray(cleaned) && cleaned.length === 0) continue;
      out[k] = cleaned;
    }
    return out as unknown as T;
  }
  return value;
}

/**
 * Als Zeichenkette mit zwei Stellen: gerechnete Staffelpreise landeten sonst als
 * `1.2000000000000002` bei Google.
 */
export function money(value: number): string {
  return value.toFixed(2);
}

const availability = (inStock: boolean) =>
  inStock ? `${SCHEMA}/InStock` : `${SCHEMA}/OutOfStock`;

const quantity = (
  min: number,
  max: number | null | undefined,
  unitCode: string,
) =>
  prune({
    "@type": "QuantitativeValue",
    minValue: min,
    maxValue: max ?? undefined,
    unitCode,
  });

const origin = (domain: string) => `https://${domain}`;

export const organizationId = (domain: string) =>
  `${origin(domain)}/#organization`;
export const websiteId = (domain: string) => `${origin(domain)}/#website`;
export const returnPolicyId = (domain: string) =>
  `${origin(domain)}/#returnpolicy`;
export const shippingServiceId = (domain: string) =>
  `${origin(domain)}/#shipping`;
export const productUrl = (domain: string, handle: string) =>
  `${origin(domain)}/products/${handle}`;
/**
 * Adresse, die eine Variante vorwählt. Google verlangt je Variante eine eigene;
 * kanonisch bleibt die ohne Parameter.
 */
export const variantUrl = (domain: string, handle: string, variantId: string) =>
  `${productUrl(domain, handle)}?${VARIANT_PARAM}=${encodeURIComponent(variantId)}`;

/**
 * Eine Rückgaberegel für den ganzen Shop, überall per `@id` referenziert.
 * `MerchantReturnNotPermitted` meint die freiwillige Rückgabe. Die gesetzliche
 * Gewährleistung (Art. 197 ff. OR) ist kein Rückgabefenster; schema.org kennt dafür kein
 * Feld.
 */
export function returnPolicyJsonLd(domain: string): JsonLdObject {
  return {
    "@type": "MerchantReturnPolicy",
    "@id": returnPolicyId(domain),
    name: "Rückgaberecht & Reklamation",
    applicableCountry: BUSINESS.countryCode,
    returnPolicyCountry: BUSINESS.countryCode,
    returnPolicyCategory: `${SCHEMA}/${RETURNS.category}`,
    merchantReturnLink: `${origin(domain)}/service/rueckgabe`,
  };
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map(
  (d) => `${SCHEMA}/${d}`,
);

/**
 * Versand je Angebot: der eine Versandpreis oder 0, wenn die Packung allein die
 * Gratisversand-Grenze erreicht. Die Grenze für den Warenkorb steht an der Organisation
 * (`shippingServiceJsonLd`); das Angebot geht bei Google vor.
 */
export function shippingDetailsJsonLd(
  currency: string,
  unitPrice = 0,
): JsonLdObject {
  const rate = {
    value: money(unitPrice >= SHIPPING.freeThreshold ? 0 : SHIPPING.rate),
  };

  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", ...rate, currency },
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: BUSINESS.countryCode,
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: quantity(
        DELIVERY.handlingDaysMin,
        DELIVERY.handlingDaysMax,
        DAY,
      ),
      transitTime: quantity(
        DELIVERY.transitDaysMin,
        DELIVERY.transitDaysMax,
        DAY,
      ),
      // «Tage» heisst Werktage. Google liest das Feld nur noch am `ShippingService`,
      // schema.org kennt es weiterhin.
      businessDays: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: WEEKDAYS,
      },
    },
  };
}

/**
 * Versandregel des Shops an der Organisation, samt Gratisversand-Grenze. Treffen mehrere
 * Bedingungen zu, nimmt Google die günstigste; die zwei Fenster dürfen sich deshalb
 * nicht überlappen.
 */
export function shippingServiceJsonLd(
  domain: string,
  currency: string = STORE.currency,
): JsonLdObject {
  const destination = {
    "@type": "DefinedRegion",
    addressCountry: BUSINESS.countryCode,
  };
  const transitTime = {
    "@type": "ServicePeriod",
    duration: quantity(DELIVERY.transitDaysMin, DELIVERY.transitDaysMax, DAY),
    businessDays: WEEKDAYS,
  };
  // Beträge sind auf 5 Rappen gerundet, darum endet «unter 69.00» bei 68.99.
  const belowThreshold = SHIPPING.freeThreshold - 0.01;

  return {
    "@type": "ShippingService",
    "@id": shippingServiceId(domain),
    name: "Versand Schweiz",
    description:
      `CHF ${money(SHIPPING.rate)}, gratis ab CHF ${money(SHIPPING.freeThreshold)} Bestellwert. Versand nur in die Schweiz.`,
    fulfillmentType: `${SCHEMA}/FulfillmentTypeDelivery`,
    handlingTime: {
      "@type": "ServicePeriod",
      duration: quantity(
        DELIVERY.handlingDaysMin,
        DELIVERY.handlingDaysMax,
        DAY,
      ),
      businessDays: WEEKDAYS,
    },
    shippingConditions: [
      {
        "@type": "ShippingConditions",
        shippingDestination: destination,
        orderValue: {
          "@type": "MonetaryAmount",
          minValue: money(0),
          maxValue: money(belowThreshold),
          currency,
        },
        shippingRate: {
          "@type": "MonetaryAmount",
          value: money(SHIPPING.rate),
          currency,
        },
        transitTime,
      },
      {
        "@type": "ShippingConditions",
        shippingDestination: destination,
        orderValue: {
          "@type": "MonetaryAmount",
          minValue: money(SHIPPING.freeThreshold),
          currency,
        },
        shippingRate: { "@type": "MonetaryAmount", value: money(0), currency },
        transitTime,
      },
    ],
  };
}

export interface SiteIdentity {
  domain: string;
  storeName: string;
}

/**
 * Der Betrieb hinter dem Shop. Firma, Adresse, Telefon und Rückgaberegel nur auf jibbits
 * eigener Domain, sonst nennte ein fremder Shop maschinenlesbar den falschen Verkäufer.
 * `Store` (LocalBusiness) nur mit bekannten Öffnungszeiten; sie müssen dem
 * Google-Unternehmensprofil entsprechen.
 */
export function organizationJsonLd({
  domain,
  storeName,
}: SiteIdentity): JsonLdObject {
  const base = origin(domain);
  const own = domain === STORE.domain;
  const hours = own && PICKUP.enabled ? openingHoursSpecification(PICKUP.hours) : undefined;

  return prune({
    "@type": hours ? ["Organization", "OnlineStore", "Store"] : ["Organization", "OnlineStore"],
    "@id": organizationId(domain),
    name: storeName,
    url: base,
    description: STORE.tagline,
    areaServed: { "@type": "Country", name: BUSINESS.countryCode },
    // `logo` fehlt, weil es noch keine Logodatei gibt (Google will mindestens 112 × 112
    // px).
    openingHoursSpecification: hours,
    legalName: own ? BUSINESS.legalName : undefined,
    founder: own ? { "@type": "Person", name: BUSINESS.owner } : undefined,
    email: own ? BUSINESS.email : undefined,
    telephone: own ? BUSINESS.telephone : undefined,
    address: own
      ? {
          "@type": "PostalAddress",
          streetAddress: BUSINESS.street,
          postalCode: BUSINESS.postalCode,
          addressLocality: BUSINESS.city,
          addressCountry: BUSINESS.countryCode,
        }
      : undefined,
    hasMerchantReturnPolicy: own ? returnPolicyJsonLd(domain) : undefined,
    hasShippingService: own ? shippingServiceJsonLd(domain) : undefined,
  });
}

/**
 * Die Sitelinks-Suchbox hat Google 2024 eingestellt; die `SearchAction` sagt anderen
 * Lesern weiterhin, wie man den Katalog abfragt.
 */
export function webSiteJsonLd({
  domain,
  storeName,
}: SiteIdentity): JsonLdObject {
  const base = origin(domain);
  return {
    "@type": "WebSite",
    "@id": websiteId(domain),
    url: base,
    name: storeName,
    inLanguage: STORE.locale,
    publisher: { "@id": organizationId(domain) },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/suche?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export interface ProductJsonLdOptions {
  product: ProductView;
  domain: string;
  /** Normalisierter Host des Mandanten — für die Bildproxy-Pfade. */
  host: string;
  categoryName?: string;
  /** Injizierbar, damit Tests nicht altern. */
  now?: Date;
}

/**
 * Ein Jahr voraus: ein Datum in der Vergangenheit liesse das Angebot als veraltet
 * gelten.
 */
export function priceValidUntil(now: Date): string {
  const d = new Date(
    Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth(), now.getUTCDate()),
  );
  return d.toISOString().slice(0, 10);
}

/**
 * Absolute Bildadressen über die eigene Domain, weil die Backend-Adresse aus Medusa von
 * aussen meist nicht erreichbar ist (lib/media.ts). Auch der Merchant-Feed nutzt sie:
 * Google gleicht `image_link` mit `image` ab.
 */
export function absoluteImages(
  urls: string[],
  domain: string,
  host: string,
): string[] {
  return urls
    .map((url) => toMediaSrc(url, host).src)
    .map((src) => (src.startsWith("/") ? `${origin(domain)}${src}` : src));
}

/**
 * Bilder einer Packung: ihr eigenes, sonst die Produktbilder ohne die Bilder anderer
 * Packungen, zur Not alle (`image` ist Pflicht). Gemeinsam für JSON-LD und Feed.
 */
export function imagesForVariant(
  product: ProductView,
  variant: ProductVariantView,
): string[] {
  const foreign = new Set(
    product.variants.filter((v) => v.id !== variant.id).map((v) => v.image),
  );
  const neutral = product.images.filter((src) => !foreign.has(src));
  return variant.image
    ? [variant.image]
    : neutral.length
      ? neutral
      : product.images;
}

interface ProductContext {
  product: ProductView;
  /** Ohne Variantenparameter. */
  url: string;
  currency: string;
  domain: string;
  host: string;
  validUntil: string;
}

/**
 * Mengenrabatte. Google liest nur `Offer.price`; andere Leser verstehen
 * `eligibleQuantity`.
 * Die erste Stufe (ab 1 Stück) fehlt hier absichtlich, sonst gäbe es einen zweiten Preis
 * ohne Mengenbedingung. Kein `referenceQuantity`: das liest Google als Grundpreis und
 * kennt «Stück» dort nicht.
 * `valueAddedTaxIncluded` heisst hier «es kommt nichts dazu», der Betrieb ist nicht
 * mehrwertsteuerpflichtig.
 */
function tierSpecs(
  variant: ProductVariantView,
  currency: string,
): JsonLdObject[] {
  return variant.tiers
    .filter((t) => t.minQuantity > 1)
    .map((t) =>
      prune({
        "@type": "UnitPriceSpecification",
        price: money(t.price),
        priceCurrency: currency,
        valueAddedTaxIncluded: true,
        unitCode: PIECE,
        eligibleQuantity: quantity(t.minQuantity, t.maxQuantity, PIECE),
      }),
    );
}

/** «Statt»-Preis. `StrikethroughPrice` ist der einzige `priceType`, den Google liest. */
function strikethroughSpec(
  variant: ProductVariantView,
  currency: string,
): JsonLdObject | undefined {
  if (!variant.compareAt || variant.compareAt <= variant.price) return undefined;
  return {
    "@type": "UnitPriceSpecification",
    priceType: `${SCHEMA}/StrikethroughPrice`,
    price: money(variant.compareAt),
    priceCurrency: currency,
  };
}

/**
 * GTIN in der genauesten Form. Ungültig oder leer ergibt `{}`: lieber keine Kennung als
 * eine fremde. Gehört ans `Product` der Packung, am `Offer` liest Google sie nicht.
 */
function gtinNode(raw: string | undefined): JsonLdObject {
  const gtin = normalizeGtin(raw);
  return gtin ? { [gtinProperty(gtin)]: gtin } : {};
}

/**
 * Kennung einer Packung: Artikelnummer, sonst Varianten-ID, ohne Leerraum. Muss als
 * `sku` im JSON-LD und als `id` im Merchant-Feed gleich lauten, sonst ordnet Google die
 * Zeile nicht zu.
 */
export function offerId(variant: Pick<ProductVariantView, "id" | "sku">): string {
  return (variant.sku ?? "").replace(/\s+/g, "") || variant.id;
}

/**
 * Marke für JSON-LD und Feed: `metadata.brand`, sonst ein Hersteller aus
 * lib/placeholder.ts, mit dem der Titel BEGINNT. Nie raten; Google: «When in doubt don't
 * provide a brand».
 */
export function brandOf(product: Pick<ProductView, "brand" | "title">): string {
  return product.brand.trim() || knownBrand(product.title) || "";
}

const variantNodeId = (ctx: ProductContext, variant: ProductVariantView) =>
  `${ctx.url}#variant-${variant.id}`;

/**
 * `price` ist der Preis für ein Stück dieser Packung, so wie ihn die Seite unter `url`
 * zeigt.
 */
function offerFor(
  variant: ProductVariantView,
  ctx: ProductContext,
  url: string,
): JsonLdObject {
  const unit = unitPriceFor(variant.tiers, 1, variant.price);
  // Das Einzelstück desselben Produkts, sonst nur der Name; nie ein Verweis auf sich
  // selbst.
  const single = ctx.product.variants.find(
    (v) => v.unitsPerPack === 1 && v.id !== variant.id,
  );

  return prune({
    "@type": "Offer",
    "@id": `${ctx.url}#offer-${variant.id}`,
    url,
    price: money(unit),
    priceCurrency: ctx.currency,
    priceValidUntil: ctx.validUntil,
    availability: availability(variant.inStock),
    itemCondition: `${SCHEMA}/NewCondition`,
    seller: { "@id": organizationId(ctx.domain) },
    priceSpecification: [
      ...tierSpecs(variant, ctx.currency),
      strikethroughSpec(variant, ctx.currency),
    ],
    includesObject:
      variant.unitsPerPack > 1
        ? {
            "@type": "TypeAndQuantityNode",
            amountOfThisGood: variant.unitsPerPack,
            unitCode: PIECE,
            typeOfGood: single
              ? { "@id": variantNodeId(ctx, single) }
              : { "@type": "Product", name: ctx.product.title },
          }
        : undefined,
    shippingDetails: shippingDetailsJsonLd(ctx.currency, unit),
    // Google liest das Feld nicht und kennt kein Markup für Abholung; andere Leser
    // schon.
    availableDeliveryMethod: deliveryMethods(ctx.domain),
    hasMerchantReturnPolicy: { "@id": returnPolicyId(ctx.domain) },
  });
}

/** Abholung nur auf jibbits Domain. */
export function deliveryMethods(domain: string): string[] {
  const methods = [`${SCHEMA}/ParcelService`];
  if (domain === STORE.domain && PICKUP.enabled) methods.push(`${SCHEMA}/OnSitePickup`);
  return methods;
}

function sharedProperties(
  ctx: ProductContext,
  categoryName: string | undefined,
): JsonLdObject {
  const { product } = ctx;
  return {
    brand: brandOf(product)
      ? { "@type": "Brand", name: brandOf(product) }
      : undefined,
    category: categoryName,
    // Absichtlich nicht `TobaccoNicotineConsideration`: jibbit führt weder Tabak noch
    // Nikotin. Google wertet den Wert nicht aus, andere Leser schon.
    hasAdultConsideration: `${SCHEMA}/ReducedRelevanceForChildrenConsideration`,
    additionalProperty: product.subtitle
      ? {
          "@type": "PropertyValue",
          name: "Ausführung",
          value: product.subtitle,
        }
      : undefined,
  };
}

/**
 * Google verlangt je Variante eine eindeutige Kennung, einen genaueren Namen als den der
 * Gruppe und eine eigene Adresse.
 */
function variantNode(
  variant: ProductVariantView,
  ctx: ProductContext,
): JsonLdObject {
  const { product } = ctx;
  const base = product.description || product.subtitle;
  const images = imagesForVariant(product, variant);
  return prune({
    "@type": "Product",
    "@id": variantNodeId(ctx, variant),
    name: `${product.title} – ${variant.title}`,
    description: base ? `${variant.title}: ${base}` : undefined,
    sku: offerId(variant),
    ...gtinNode(variant.gtin),
    // Gleich `productGroupID` und `item_group_id` im Feed.
    inProductGroupWithID: product.handle,
    image: absoluteImages(images, ctx.domain, ctx.host),
    size: variant.title,
    offers: offerFor(
      variant,
      ctx,
      variantUrl(ctx.domain, product.handle, variant.id),
    ),
  });
}

/**
 * Mehrere Packungen ergeben eine `ProductGroup`, eine einzelne ein `Product`. `variesBy:
 * size`, weil Googles Liste geschlossen ist und nur das passt.
 * Kein `aggregateRating`/`review`: Googles eigene Bewertungen darf ein Shop nicht als
 * strukturierte Daten ausgeben (geprüft in lib/trust.test.ts).
 */
export function productJsonLd({
  product,
  domain,
  host,
  categoryName,
  now = new Date(),
}: ProductJsonLdOptions): JsonLdObject {
  const url = productUrl(domain, product.handle);
  const ctx: ProductContext = {
    product,
    url,
    currency: product.currency || STORE.currency,
    domain,
    host,
    validUntil: priceValidUntil(now),
  };

  const common = {
    "@id": `${url}#product`,
    name: product.title,
    description: product.description || product.subtitle || undefined,
    url,
    image: absoluteImages(product.images, domain, host),
    ...sharedProperties(ctx, categoryName),
  };

  if (product.variants.length > 1) {
    return prune({
      "@type": "ProductGroup",
      ...common,
      productGroupID: product.handle,
      variesBy: [`${SCHEMA}/size`],
      hasVariant: product.variants.map((v) => variantNode(v, ctx)),
    });
  }

  const [only] = product.variants;
  return prune({
    "@type": "Product",
    ...common,
    sku: only ? offerId(only) : product.handle,
    ...gtinNode(only?.gtin),
    offers: only ? offerFor(only, ctx, url) : undefined,
  });
}

export interface Crumb {
  name: string;
  /** Absolut. Der letzte Eintrag (die aktuelle Seite) darf fehlen. */
  url?: string;
}

export function breadcrumbJsonLd(items: Crumb[]): JsonLdObject {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) =>
      prune({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: c.url,
      }),
    ),
  };
}

export function itemListJsonLd({
  products,
  domain,
  name,
}: {
  products: ProductView[];
  domain: string;
  name: string;
}): JsonLdObject {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.title,
      url: productUrl(domain, p.handle),
    })),
  };
}

export function graph(...nodes: (JsonLdObject | undefined)[]): JsonLdObject {
  return {
    "@context": SCHEMA,
    "@graph": nodes.filter((n): n is JsonLdObject => Boolean(n)),
  };
}

/**
 * `<` wird escaped: ein `</script>` in einem Produkttext aus dem Admin beendete sonst
 * das Skript-Element (XSS).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
