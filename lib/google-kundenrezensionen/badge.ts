import { FEATURES, STORE } from "@/lib/config";

/**
 * Wann das Store Widget von Google geladen wird (docs/google-kundenrezensionen.md). Es
 * braucht `merchantwidget.js`, nicht das ältere `platform.js` des Opt-in-Moduls.
 * Das Widget erkennt den Shop an der Domain. Die Merchant-ID dient hier nur als Zeichen,
 * dass das Programm eingerichtet ist.
 */

export const MERCHANT_WIDGET_SRC =
  "https://www.gstatic.com/shopping/merchant/merchantwidget.js";

/**
 * Links statt Googles Vorgabe rechts: dort liegen Warenkorb und mobil die Kaufleiste.
 * Die 88 px heben es über diese Leiste (AddToCart.module.css `.bar`); Google verlangt,
 * dass nichts das Widget verdeckt.
 */
export const MERCHANT_WIDGET_OPTIONS = {
  position: "LEFT_BOTTOM",
  sideMargin: 24,
  bottomMargin: 24,
  mobileSideMargin: 16,
  mobileBottomMargin: 88,
} as const;

/**
 * Nur "1" oder "true" schalten ein. Ohne genügend Rezensionen zeigt das Widget
 * «Bewertung nicht verfügbar».
 */
export function parseBadgeSwitch(value: string | undefined | null): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === "1" || v === "true";
}

export interface BadgeConfigInput {
  enabled: boolean;
  /** `null` = Programm nicht eingerichtet. */
  merchantId: number | null;
  domain: string;
}

export interface BadgeGateInput extends BadgeConfigInput {
  consent: boolean;
}

/** Alles ausser der Einwilligung, also schon auf dem Server entscheidbar. */
export function badgeConfigured(
  input: BadgeConfigInput,
  googleReviews: boolean = FEATURES.googleReviews,
): boolean {
  return (
    googleReviews &&
    input.enabled &&
    input.merchantId !== null &&
    input.domain === STORE.domain
  );
}

/** Fällt eine Bedingung weg, wird das Skript gar nicht geladen. */
export function badgeAllowed(input: BadgeGateInput): boolean {
  return badgeConfigured(input) && input.consent;
}
