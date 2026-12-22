/**
 * Staffelpreise, nur zur ANZEIGE. Den gültigen Preis rechnet Medusa beim Hinzufügen und
 * bei jeder Mengenänderung. Nie einen Preis ans Backend schicken: `unit_price` gälte
 * dort als Sonderpreis.
 * Stufen sind aufsteigend, lückenlos und beginnen bei 1.
 */

import type { CartLine, PriceTier, ProductVariantView } from "./types";

export function activeTier(
  tiers: PriceTier[],
  quantity: number,
): PriceTier | undefined {
  if (!tiers.length) return undefined;
  const found = tiers.find(
    (t) =>
      quantity >= t.minQuantity &&
      (t.maxQuantity === null || quantity <= t.maxQuantity),
  );
  // Sollte nicht vorkommen; ein fehlender Preis wäre schlimmer als ein zu
  // optimistischer.
  return found ?? tiers[0];
}

export function unitPriceFor(
  tiers: PriceTier[],
  quantity: number,
  fallback: number,
): number {
  return activeTier(tiers, quantity)?.price ?? fallback;
}

/**
 * Nächste Stufe, die wirklich günstiger ist: nach dem Runden auf 5 Rappen können zwei
 * Stufen gleich viel kosten.
 */
export function nextTier(
  tiers: PriceTier[],
  quantity: number,
): PriceTier | undefined {
  const current = activeTier(tiers, quantity)?.price ?? Infinity;
  return tiers.find((t) => t.minQuantity > quantity && t.price < current);
}

export interface UpgradeHint {
  missing: number;
  nextPrice: number;
  atQuantity: number;
  /** Verglichen am grösseren Warenkorb. */
  saves: number;
}

/**
 * «Noch 14 Stk. bis CHF 1.40, spare CHF 5.60». Die Ersparnis vergleicht dieselbe
 * grössere Menge zum heutigen und zum nächsten Preis; alles andere wäre geschönt.
 */
export function upgradeHint(
  tiers: PriceTier[],
  quantity: number,
): UpgradeHint | undefined {
  const next = nextTier(tiers, quantity);
  if (!next) return undefined;

  const current = activeTier(tiers, quantity);
  if (!current) return undefined;

  const atQuantity = next.minQuantity;
  const saves = atQuantity * current.price - atQuantity * next.price;

  return {
    missing: atQuantity - quantity,
    nextPrice: next.price,
    atQuantity,
    saves: round2(saves),
  };
}

export function lineTotal(line: CartLine): number {
  const unit = unitPriceFor(line.tiers ?? [], line.quantity, line.price);
  return round2(unit * line.quantity);
}

/**
 * Vorgewählt ist das Einzelstück. Ein Display als Vorauswahl hiesse für Unaufmerksame
 * CHF 33.60 statt CHF 1.95.
 */
export function defaultVariant(
  variants: ProductVariantView[],
): ProductVariantView | undefined {
  const inStock = variants.filter((v) => v.inStock);
  const pool = inStock.length ? inStock : variants;
  return pool.find((v) => v.packType === "single") ?? pool[0];
}

/**
 * Wählt eine Variante vor (`?variant=<id>`), wie Google es für `Offer.url` verlangt. ID
 * statt Titel, weil Titel im Admin umbenannt werden.
 */
export const VARIANT_PARAM = "variant";

/**
 * Eine bekannte ID gewinnt auch, wenn die Variante ausverkauft ist: der Link soll
 * zeigen, was er verspricht.
 */
export function preselectedVariant(
  variants: ProductVariantView[],
  requested: string | string[] | undefined,
): ProductVariantView | undefined {
  const id = Array.isArray(requested) ? requested[0] : requested;
  return (id && variants.find((v) => v.id === id)) || defaultVariant(variants);
}

/**
 * Ersparnis des Gebindes gegenüber gleich vielen Einzelstücken, `null` ohne echten
 * Vorteil. Die meisten Displays kosten genau die Staffel, dort wäre das Abzeichen
 * gelogen.
 */
export function packAdvantagePercent(
  pack: ProductVariantView,
  single: ProductVariantView | undefined,
  { threshold = 5 }: { threshold?: number } = {},
): number | null {
  if (!single || pack.packType === "single" || pack.unitsPerPack < 2) {
    return null;
  }

  const packUnitPrice = unitPriceFor(pack.tiers, 1, pack.price) / pack.unitsPerPack;
  const singleAtSameCount = unitPriceFor(
    single.tiers,
    pack.unitsPerPack,
    single.price,
  );
  if (!singleAtSameCount) return null;

  const percent = Math.floor(
    ((singleAtSameCount - packUnitPrice) / singleAtSameCount) * 100,
  );
  return percent >= threshold ? percent : null;
}

export function pricePerUnit(
  variant: ProductVariantView,
  quantity: number,
): number | null {
  if (variant.unitsPerPack < 2) return null;
  return unitPriceFor(variant.tiers, quantity, variant.price) / variant.unitsPerPack;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface TierExtra {
  label?: string;
  image?: string;
}

export interface TierChip {
  minQuantity: number;
  price: number;
  label: string;
  /** Ersparnis gegenüber dem Einzelpreis in ganzen Prozent, 0 bei Stufe 1. */
  savePercent: number;
  /** Regulärer Stückpreis (durchgestrichen), wenn höher als `price`. */
  compareAt?: number;
  image?: string;
}

export function tierChips(
  tiers: PriceTier[],
  extras: Record<number, TierExtra> = {},
): TierChip[] {
  if (!tiers.length) return [];
  const base = tiers[0].price;
  return tiers.map((t) => ({
    minQuantity: t.minQuantity,
    price: t.price,
    label:
      extras[t.minQuantity]?.label ??
      (t.minQuantity === 1 ? "1 Stück" : `${t.minQuantity} Stück`),
    savePercent:
      base > 0 ? Math.max(0, Math.floor(((base - t.price) / base) * 100)) : 0,
    compareAt: t.compareAt,
    image: extras[t.minQuantity]?.image,
  }));
}

/** `percent` abgerundet, damit nie zu viel versprochen wird. */
export function savingAt(
  tiers: PriceTier[],
  quantity: number,
): { amount: number; percent: number } {
  if (!tiers.length) return { amount: 0, percent: 0 };
  const base = tiers[0].price;
  const unit = unitPriceFor(tiers, quantity, base);
  const amount = round2((base - unit) * quantity);
  const percent = base > 0 ? Math.floor(((base - unit) / base) * 100) : 0;
  return { amount: Math.max(0, amount), percent: Math.max(0, percent) };
}

/** Foto der gewählten Stufe nach vorn, der Rest behält seine Reihenfolge. */
export function orderImagesForTier(
  images: string[],
  tierImage: string | undefined,
): string[] {
  if (!tierImage || !images.includes(tierImage)) return images;
  return [tierImage, ...images.filter((src) => src !== tierImage)];
}

export const MAX_QUANTITY = 9999;

/**
 * Während des Tippens: leer und «0» bleiben stehen, sonst liesse sich «05» nicht tippen.
 * Mindestens 1 macht erst `normalizeQuantity` daraus.
 */
export function sanitizeQuantityInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (digits === "") return "";
  return Number(digits) > MAX_QUANTITY ? String(MAX_QUANTITY) : digits;
}

export function normalizeQuantity(raw: string | number): number {
  const n =
    typeof raw === "number"
      ? Math.floor(raw)
      : Number(raw.replace(/\D/g, "").slice(0, 6) || "0");
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(MAX_QUANTITY, n);
}

/** Die höchste Stufe, deren «ab»-Menge erreicht ist. */
export function tierForQuantity(
  chips: ReadonlyArray<{ minQuantity: number }>,
  quantity: number,
): number {
  let hit = chips[0]?.minQuantity ?? 1;
  for (const c of chips) if (quantity >= c.minQuantity) hit = c.minQuantity;
  return hit;
}
