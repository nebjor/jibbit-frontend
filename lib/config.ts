import { SHOP } from "@/shop.config";
import { themeColorOf } from "@/lib/theme";

/**
 * Reicht die Werte aus shop.config.ts weiter (docs/shop-config.md) und trägt die
 * Begründungen dazu.
 */
export { SHOP };

export const STORE = {
  name: SHOP.brand.name,
  domain: SHOP.brand.domain,
  tagline: SHOP.brand.tagline,
  titleSuffix: SHOP.brand.titleSuffix,
  locale: SHOP.brand.locale,
  currency: SHOP.brand.currency,
} as const;

export const FEATURES = SHOP.features;

/** Keine Superlative ohne Beleg («günstigste der Schweiz»): UWG Art. 3 Abs. 1 lit. e. */
export const PRICE_CLAIM = SHOP.priceClaim;

/**
 * Nur zur Anzeige, gerechnet wird im Backend. Muss mit swiss-shipping in dessen
 * medusa-config.ts übereinstimmen.
 */
export const SHIPPING = SHOP.shipping;

/** Nur nennen, was bei zahls.ch aktiv ist. */
export const PAYMENT_METHODS = SHOP.paymentMethods;

export const MIN_AGE = SHOP.minAge;

/**
 * ⚠️ Dieselben Angaben stehen als Rechtstext in app/impressum/page.tsx: immer beide
 * ändern.
 */
export const BUSINESS = SHOP.business;

/**
 * Adresse und Zeiten müssen dem Google-Unternehmensprofil entsprechen, Google gleicht
 * sie ab. Dieselben Angaben stehen für die Mails im Backend (`src/lib/pickup.ts`).
 * Erkannt wird Abholung an Markern der Lieferart, nie am Namen (lib/checkout/pickup.ts).
 */
export const PICKUP = SHOP.pickup;

/**
 * Werktage. Transport 1–3 deckt A-Post (1–2) und B-Post (2–3) ab. Muss mit
 * /service/versand übereinstimmen, Google vergleicht.
 */
export const DELIVERY = SHOP.delivery;

/**
 * `MerchantReturnNotPermitted`: kein gesetzliches Widerrufsrecht im Schweizer
 * Onlinehandel und kein freiwilliges. Die Gewährleistung ist kein Rückgabefenster.
 */
export const RETURNS = SHOP.returns;

/** Voreinstellung; die Farbe des Mandanten geht vor. */
export const THEME_COLOR = themeColorOf(SHOP.theme);
