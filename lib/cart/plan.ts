/**
 * Welche Anfrage eine Änderung am Warenkorb braucht.
 * Legt man eine schon vorhandene Variante erneut hinein, führt Medusa die Zeilen
 * zusammen, behält aber den Staffelpreis der TEILMENGE. Gemessen (Medusa 2.13.6, Stufen
 * 1/10/24): 20 und dann 4 ergeben 24 × 2.50 = CHF 60.00 statt CHF 33.60.
 * Darum wird eine vorhandene Zeile immer auf die absolute Menge gesetzt.
 */

import type { CartLineView } from "./types";

export type CartMutation =
  | { kind: "create"; variantId: string; quantity: number }
  | { kind: "update"; itemId: string; quantity: number }
  | { kind: "delete"; itemId: string }
  | { kind: "noop" };

/** Gleich wie auf der Produktseite. */
export const MAX_LINE_QUANTITY = 9999;

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  return Math.min(MAX_LINE_QUANTITY, Math.max(0, Math.floor(quantity)));
}

function findLine(
  lines: readonly CartLineView[],
  variantId: string,
): CartLineView | undefined {
  return lines.find((l) => l.variantId === variantId);
}

/** Vorhandene Zeile: absolute Menge, nie ein zweites Anlegen. */
export function planAdd(
  lines: readonly CartLineView[],
  variantId: string,
  quantity: number,
): CartMutation {
  const qty = clampQuantity(quantity);
  if (qty <= 0) return { kind: "noop" };

  const existing = findLine(lines, variantId);
  if (!existing) return { kind: "create", variantId, quantity: qty };

  const merged = clampQuantity(existing.quantity + qty);
  if (merged === existing.quantity) return { kind: "noop" };
  return { kind: "update", itemId: existing.id, quantity: merged };
}

/** 0 oder weniger entfernt die Zeile. */
export function planSetQuantity(
  lines: readonly CartLineView[],
  variantId: string,
  quantity: number,
): CartMutation {
  const existing = findLine(lines, variantId);
  if (!existing) return { kind: "noop" };

  const qty = clampQuantity(quantity);
  if (qty <= 0) return { kind: "delete", itemId: existing.id };
  if (qty === existing.quantity) return { kind: "noop" };
  return { kind: "update", itemId: existing.id, quantity: qty };
}

/** Immer Einerschritte. Bei 1 bleibt «−» bei 1, entfernt wird nur über «Entfernen». */
export function stepQuantity(quantity: number, direction: 1 | -1): number {
  return Math.max(1, clampQuantity(quantity + direction));
}

export function planRemove(
  lines: readonly CartLineView[],
  variantId: string,
): CartMutation {
  const existing = findLine(lines, variantId);
  return existing ? { kind: "delete", itemId: existing.id } : { kind: "noop" };
}

/**
 * Absicherung nach dem Anlegen: gab es die Zeile inzwischen doch (zweiter Tab), hat
 * Medusa zusammengeführt und falsch gerechnet. Erkennbar an einer anderen Menge als der
 * verlangten; ein absolutes Update berichtigt es.
 */
export function planCorrectionAfterCreate(
  line: CartLineView | undefined,
  requestedQuantity: number,
): CartMutation {
  if (!line) return { kind: "noop" };
  const requested = clampQuantity(requestedQuantity);
  if (line.quantity === requested) return { kind: "noop" };
  return { kind: "update", itemId: line.id, quantity: line.quantity };
}
