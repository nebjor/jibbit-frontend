/**
 * Zieht die Aktion nach (Entscheidung: ./aktion.ts), mit einem Update, das nur
 * `metadata` ändert: Medusa rechnet dabei die automatischen Rabatte neu.
 * Fällt nie aus: ein Fehler ergibt den unveränderten Warenkorb.
 */

import "server-only";

import type Medusa from "@medusajs/js-sdk";
import type { HttpTypes } from "@medusajs/types";
import { getAktionen } from "@/lib/data";
import { AKTION_MARKER, AKTION_MARKER_ZEIT, pruefeAktion } from "./aktion";

/** `fields` ist dieselbe Feldliste wie beim Lesen. */
export async function refreshAktionIfNeeded(
  sdk: Medusa,
  cart: HttpTypes.StoreCart,
  fields: string,
): Promise<HttpTypes.StoreCart> {
  if (!cart.items?.length || cart.completed_at) return cart;

  try {
    const jetzt = Date.now();
    const entscheid = pruefeAktion(cart, await getAktionen(), jetzt);
    if (!entscheid.nachziehen) return cart;

    const { cart: neu } = await sdk.store.cart.update(
      cart.id,
      {
        metadata: {
          ...(cart.metadata ?? {}),
          [AKTION_MARKER]: entscheid.stand,
          [AKTION_MARKER_ZEIT]: new Date(jetzt).toISOString(),
        },
      },
      { fields },
    );
    return neu;
  } catch (error) {
    console.error(
      `[cart] aktion-refresh: ${error instanceof Error ? error.message : String(error)}`,
    );
    return cart;
  }
}
