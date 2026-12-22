/**
 * Rückkehr von der Bezahlseite von zahls.ch. Die Rückkehradresse ist fest und trägt
 * keine Referenz. Geprüft wird durch `cart.complete()`: das Plugin fragt dabei zahls.ch
 * frisch ab. Unbezahlt entsteht keine Bestellung; war der Webhook schneller, kommt die
 * bestehende zurück. `/checkout/success` von Hand aufzurufen bringt also nichts.
 */

import "server-only";

import {
  cartContext,
  clearCartId,
  currentCartId,
  logCartError,
} from "@/lib/cart/server";

export type PendingOrderResult =
  | { kind: "order"; orderId: string }
  /**
   * Noch nicht bestätigt oder Backend nicht erreichbar. Der Warenkorb bleibt, bis die
   * Bestellung da ist.
   */
  | { kind: "pending" }
  /** Kein Warenkorb in diesem Browser. */
  | { kind: "missing" };

/**
 * Absichtlich ohne `loadCart()`: das übergeht abgeschlossene Warenkörbe, hier wollen wir
 * genau deren Bestellung.
 */
export async function completePendingOrder(): Promise<PendingOrderResult> {
  const ctx = await cartContext();
  const cartId = await currentCartId();
  if (!ctx || !cartId) {
    return { kind: "missing" };
  }

  try {
    const result = await ctx.sdk.store.cart.complete(cartId);
    if (result.type === "order") {
      await clearCartId();
      return { kind: "order", orderId: result.order.id };
    }
    // Meist «payment not authorized».
    return { kind: "pending" };
  } catch (error) {
    logCartError("checkout:pending-order", error);
    return { kind: "pending" };
  }
}
