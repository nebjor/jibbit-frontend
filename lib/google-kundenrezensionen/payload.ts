/**
 * Daten für Googles Umfrage-Modul (docs/google-kundenrezensionen.md; Felder:
 * support.google.com/merchants/answer/7106244).
 * Bestellnummer statt ULID: sie steht im Merchant Center neben jeder Rezension.
 * Lieferdatum am oberen Ende der eigenen Zusagen: eine Umfrage vor dem Paket bringt
 * schlechte Bewertungen. Feiertage zählen absichtlich als Werktage.
 */

import type { DELIVERY } from "@/lib/config";
import { normalizeGtin } from "@/lib/gtin";

export interface GcrOptInPayload {
  merchant_id: number;
  order_id: string;
  email: string;
  delivery_country: string;
  estimated_delivery_date: string;
  products?: { gtin: string }[];
}

export interface GcrOrderInput {
  /** Rückfall ohne `displayId`. */
  id: string;
  /** 0 = unbekannt. */
  displayId: number;
  email: string;
  /** Leer = CH. */
  countryCode: string | null | undefined;
  /** ISO-8601. */
  createdAt: string;
  /** Dann ohne Transportzeit. */
  pickup?: boolean;
  /** Ungeprüft; geprüft wird hier. */
  gtins: ReadonlyArray<string | null | undefined>;
}

/** In Werktagen. */
export type DeliveryWindow = {
  [K in keyof Pick<typeof DELIVERY, "handlingDaysMax" | "transitDaysMax">]: number;
};

export const DEFAULT_DELIVERY_COUNTRY = "CH";

export function parseMerchantId(raw: string | undefined | null): number | null {
  const trimmed = raw?.trim() ?? "";
  if (!/^\d{1,20}$/.test(trimmed)) return null;
  const id = Number(trimmed);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** In UTC, auf den Tag genau reicht Google. */
export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Montag bis Freitag. Vom Wochenende aus zählt der erste Werktag als Tag 1. */
export function addBusinessDays(start: Date, days: number): Date {
  const date = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  let remaining = Math.max(0, Math.floor(days));
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining -= 1;
  }
  return date;
}

/** Nie in der Vergangenheit: die Seite kann Wochen später aus der Mail geöffnet werden. */
export function geschaetztesLieferdatum(
  orderDate: Date,
  delivery: DeliveryWindow,
  now: Date = new Date(),
  pickup = false,
): string {
  const estimated = addBusinessDays(
    orderDate,
    delivery.handlingDaysMax + (pickup ? 0 : delivery.transitDaysMax),
  );
  const today = formatIsoDate(now);
  const estimatedIso = formatIsoDate(estimated);
  return estimatedIso < today ? today : estimatedIso;
}

/** Sonst Schweiz. «ZZ» verbietet Google. */
export function deliveryCountry(raw: string | null | undefined): string {
  const code = raw?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(code) || code === "ZZ") return DEFAULT_DELIVERY_COUNTRY;
  return code;
}

/**
 * `null` ohne E-Mail oder Bestelldatum. Ohne gültige GTIN fehlt `products` ganz, dann
 * fragt Google nur nach dem Shop.
 */
export function kundenrezensionenPayload(
  order: GcrOrderInput,
  options: { merchantId: number; delivery: DeliveryWindow; now?: Date },
): GcrOptInPayload | null {
  const email = order.email.trim();
  if (!email.includes("@")) return null;

  const createdAt = new Date(order.createdAt);
  if (Number.isNaN(createdAt.getTime())) return null;

  const orderId =
    order.displayId > 0 ? String(order.displayId) : order.id.trim();
  if (!orderId) return null;

  const gtins = [
    ...new Set(
      order.gtins
        .map((raw) => normalizeGtin(raw))
        .filter((g): g is string => g !== undefined),
    ),
  ];

  const payload: GcrOptInPayload = {
    merchant_id: options.merchantId,
    order_id: orderId,
    email,
    delivery_country: deliveryCountry(order.countryCode),
    estimated_delivery_date: geschaetztesLieferdatum(
      createdAt,
      options.delivery,
      options.now,
      order.pickup === true,
    ),
  };
  if (gtins.length > 0) payload.products = gtins.map((gtin) => ({ gtin }));
  return payload;
}
