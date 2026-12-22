/**
 * `availableQuantity`: `null` = unbegrenzt (keine Bestandsführung oder Nachbestellung
 * erlaubt), `0` = ausverkauft, sonst die Höchstmenge.
 * Ohne `manage_inventory` darf ein Bestand von 0 NIE als «ausverkauft» gelesen werden.
 * Nur Anzeige, verbindlich prüft Medusa.
 */

export interface StockFields {
  manage_inventory?: boolean | null;
  allow_backorder?: boolean | null;
  inventory_quantity?: number | null;
}

export function availableQuantityOf(v: StockFields): number | null {
  if (v.manage_inventory === false || v.allow_backorder === true) return null;
  const q = v.inventory_quantity;
  return typeof q === "number" && Number.isFinite(q) ? Math.max(0, Math.floor(q)) : 0;
}

export function clampToStock(
  quantity: number,
  available: number | null | undefined,
): number {
  return typeof available === "number" ? Math.min(quantity, Math.max(1, available)) : quantity;
}

export function isTierDisabled(
  minQuantity: number,
  available: number | null | undefined,
): boolean {
  return typeof available === "number" && minQuantity > available;
}

/** Tooltip und aria-label. */
export function tierDisabledLabel(available: number): string {
  return `Nur noch ${available} Stück verfügbar`;
}

/**
 * Sichtbar unter 10 Stück oder unter der «ab»-Menge der grössten Stufe (`largestTier`, 0
 * ohne Stufen).
 */
export function stockNote(
  available: number | null | undefined,
  largestTier: number,
): string | null {
  if (typeof available !== "number" || available <= 0) return null;
  return available < 10 || available < largestTier ? `Nur noch ${available} verfügbar` : null;
}

export function exceedsStock(
  quantity: number,
  available: number | null | undefined,
): boolean {
  return typeof available === "number" && quantity > available;
}

export function lineStockHint(available: number): string {
  return available <= 0
    ? "Nicht mehr verfügbar – bitte entfernen"
    : `Nur noch ${available} verfügbar – Menge anpassen`;
}

/**
 * Sind ALLE Varianten ausverkauft? Dann zeigt die Produktseite statt der
 * ausgegrauten Auswahl «Nachbestellung anfragen» (components/AusverkauftAnfrage.tsx).
 * Ist nur ein Teil ausverkauft, bleibt die normale Kaufbox. Ohne Varianten
 * gibt es nichts anzufragen.
 */
export function alleAusverkauft(variants: ReadonlyArray<{ inStock: boolean }>): boolean {
  return variants.length > 0 && variants.every((v) => !v.inStock);
}

const AUSVERKAUFT_TEXT: Record<string, string> = {
  de: "Ausverkauft",
  en: "Sold Out",
  fr: "Épuisé",
  it: "Esaurito",
};

/** Schriftzug auf ausverkauften Kacheln, nach der Sprache des Shops («de-CH»). */
export function ausverkauftText(locale: string): string {
  return AUSVERKAUFT_TEXT[locale.slice(0, 2).toLowerCase()] ?? AUSVERKAUFT_TEXT.de;
}
