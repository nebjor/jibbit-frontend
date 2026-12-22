import { BUSINESS, FEATURES, PAYMENT_METHODS, SHIPPING, SHOP } from "./config";
import { formatPrice } from "./format";

/**
 * Texte der Vertrauenszeile. Jede Zeile ist eine Zusage und muss wahr bleiben (UWG Art.
 * 3 Abs. 1 lit. b): zuerst die Tatsache ändern, dann den Text. lib/trust.test.ts prüft,
 * dass Text und Quelle zusammenpassen.
 * Die Google-Bewertung gehört zum Unternehmensprofil des Ladens und kommt nur live von
 * der Places API. Sie ist NICHT «Google Kundenrezensionen»; das darf auch nicht
 * angedeutet werden.
 * «Versand aus der Schweiz»: BUSINESS.countryCode. «Gratisversand»:
 * SHIPPING.freeThreshold. «Sichere Zahlung»: gezahlt wird bei zahls.ch, Kartendaten
 * berühren den Shop nie.
 * KEIN `aggregateRating` im JSON-LD: Google verbietet, selbst erhobene
 * Google-Bewertungen als eigene Daten auszuzeichnen.
 */

/** Absichtlich ohne Zahlen, die kommen live. */
export const GOOGLE_PROFIL = SHOP.googleProfile ?? {
  name: SHOP.brand.name,
  textQuery: `${SHOP.brand.name} ${BUSINESS.street} ${BUSINESS.city}`,
  url: "",
};

export const GOOGLE_PROFIL_ACTIVE: boolean =
  FEATURES.googleReviews && SHOP.googleProfile !== null;

export interface GoogleProfil {
  /** Google Maps. */
  url: string;
  /** 1.0 bis 5.0; `null` = keine Zahl anzeigen. */
  rating: number | null;
  count: number | null;
  /** ISO-Datum des Abrufs. */
  stand: string | null;
  /** Für Log und Tests. */
  source: "places" | "letzter-wert" | "ohne";
}

export function profilOhneZahl(): GoogleProfil {
  return {
    url: GOOGLE_PROFIL.url,
    rating: null,
    count: null,
    stand: null,
    source: "ohne",
  };
}

export type TrustIcon = "truck" | "check" | "lock";

export interface TrustFact {
  /** Für React und die E2E-Tests (`data-trust`). */
  id: string;
  icon: TrustIcon;
  text: string;
  /** Seite, die die Aussage belegt. */
  href: string;
}

export const TRUST_FACTS: readonly TrustFact[] = [
  {
    id: "schweiz",
    icon: "truck",
    text: "Versand aus der Schweiz",
    href: "/service/versand",
  },
  {
    id: "gratisversand",
    icon: "check",
    text: `Gratisversand ab ${formatPrice(SHIPPING.freeThreshold)}`,
    href: "/service/versand",
  },
  {
    id: "zahlung",
    icon: "lock",
    text: "Sichere Zahlung",
    href: "/service/zahlungsarten",
  },
];

/** «5.0» */
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

export function formatReviewCount(count: number): string {
  return `${count} ${count === 1 ? "Bewertung" : "Bewertungen"}`;
}

/** Sichttext und vorlesbare Langform. */
export interface GoogleTrustItem {
  text: string;
  ariaLabel: string;
  href: string;
  /** 0 bis 5; `null` = keine Sterne. */
  rating: number | null;
}

export function googleTrustItem(profil: GoogleProfil): GoogleTrustItem {
  if (profil.rating === null || profil.count === null) {
    return {
      text: "Bewertungen auf Google",
      ariaLabel: `Bewertungen von ${GOOGLE_PROFIL.name} auf Google Maps öffnen`,
      href: profil.url,
      rating: null,
    };
  }
  const r = formatRating(profil.rating);
  const c = formatReviewCount(profil.count);
  return {
    text: `${r} bei Google · ${c}`,
    ariaLabel: `${r} von 5 Sternen bei Google, ${c} — Unternehmensprofil auf Google Maps öffnen`,
    href: profil.url,
    rating: profil.rating,
  };
}

/** Für den Test: «Sichere Zahlung» setzt Zahlungsarten voraus. */
export function paymentMethodsOffered(): boolean {
  return PAYMENT_METHODS.length > 0;
}

/** Für den Test: «aus der Schweiz» setzt den Sitz in CH voraus. */
export const SHIPS_FROM_COUNTRY: string = BUSINESS.countryCode;
