/**
 * Schätzung, solange keine Lieferart auf dem Warenkorb liegt. Verbindlich ist
 * `cart.shipping_total`; das Backend vergleicht den Bruttobetrag mit seiner Grenze.
 */

import { SHIPPING } from "@/lib/config";

export function estimateShipping(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= SHIPPING.freeThreshold ? 0 : SHIPPING.rate;
}

export function remainingForFreeShipping(subtotal: number): number {
  const missing = SHIPPING.freeThreshold - subtotal;
  return missing > 0 ? Math.round(missing * 100) / 100 : 0;
}

/** Fortschritt von 0 bis 1. */
export function freeShippingProgress(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return Math.min(subtotal / SHIPPING.freeThreshold, 1);
}
