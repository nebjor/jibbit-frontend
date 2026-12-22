/**
 * Was von Shop zu Shop verschieden ist; Werte in shop.config.ts, gelesen über
 * lib/config.ts. Abgrenzung zum Mandanten: docs/shop-config.md.
 * Nur öffentliche Angaben, denn auch Client-Komponenten lesen sie.
 */

export interface ShopBrand {
  name: string;
  /** Eigene öffentliche Domain. Nur auf ihr erscheinen Anbieterangaben, Pickup, Google. */
  domain: string;
  tagline: string;
  /** Titelzusatz: «<name> — <titleSuffix>». */
  titleSuffix: string;
  locale: string;
  currency: string;
}

export interface ShopBusiness {
  legalName: string;
  owner: string;
  street: string;
  postalCode: string;
  city: string;
  /** ISO-3166-1 alpha-2. */
  countryCode: string;
  email: string;
  /** E.164. */
  telephone: string;
}

export interface ShopShipping {
  /** Versandpreis je Bestellung, CHF. */
  rate: number;
  /** Was das Paketporto den Shop kostet (Anzeige «Wir teilen das Paketporto»). */
  postage: number;
  /** Bestellwert (CHF), ab dem der Versand gratis ist. */
  freeThreshold: number;
}

export interface ShopOpeningBlock {
  days: readonly string[];
  opens: string;
  closes: string;
}

export interface ShopPickup {
  enabled: boolean;
  label: string;
  address: {
    name: string;
    street: string;
    postalCode: string;
    city: string;
    countryCode: string;
  };
  /** `null` = Zeiten unbekannt («nach Vereinbarung»). */
  hours: readonly ShopOpeningBlock[] | null;
  note: string;
}

export interface ShopDelivery {
  handlingDaysMin: number;
  handlingDaysMax: number;
  transitDaysMin: number;
  transitDaysMax: number;
}

export interface ShopReturns {
  /** schema.org MerchantReturnEnumeration, z. B. "MerchantReturnNotPermitted". */
  category: string;
  warrantyYears: number;
}

export interface ShopCookies {
  /** Altersabfrage. Bestehende Werte NIE umbenennen — sonst gelten alte Antworten nicht mehr. */
  age: string;
  consent: string;
  cart: string;
}

export interface ShopFeatures {
  /** Altersabfrage vor dem Shop. Aus = nie Overlay, Altersantwort gilt als «adult». */
  ageGate: boolean;
  /** Erstbesuchs-Intro der Startseite. */
  intro: boolean;
  /** 301/410-Antworten für alte Odoo-Adressen und umbenannte Handles. */
  legacyOdooRedirects: boolean;
  /** Google Kundenrezensionen (Opt-in, Store Widget) und Bewertungszeile. */
  googleReviews: boolean;
  /** /merchant-feed.tsv. Aus = 404. */
  merchantFeed: boolean;
}

/** CSS-Variable -> Wert. */
export type ShopThemeTokens = Readonly<Record<string, string>>;

export interface ShopTheme {
  /** Fehlt sie, gilt `tokens["--c-ground"]`, sonst der Wert aus app/tokens.css. */
  themeColor?: string;
  tokens?: ShopThemeTokens;
}

export interface ShopGoogleProfile {
  name: string;
  /** Maps-URL des Unternehmensprofils. */
  url: string;
  /** Suchtext für scripts/google-place-id.mjs. */
  textQuery: string;
}

export interface ShopConfig {
  /** Kurzname ohne Leerzeichen; Präfix für Events, Storage-Schlüssel, Log. */
  id: string;
  brand: ShopBrand;
  priceClaim: { short: string; full: string };
  business: ShopBusiness;
  shipping: ShopShipping;
  paymentMethods: readonly { id: string; label: string }[];
  pickup: ShopPickup;
  delivery: ShopDelivery;
  returns: ShopReturns;
  minAge: number;
  cookies: ShopCookies;
  /** `null` = kein Unternehmensprofil. */
  googleProfile: ShopGoogleProfile | null;
  features: ShopFeatures;
  theme: ShopTheme;
}

export function defineShopConfig<T extends ShopConfig>(config: T): T {
  return config;
}
