/**
 * Verbindet Kasse und Kundenkonto. Beide Funktionen sind Komfort und dürfen die Kasse
 * NIE anhalten: Fehler werden geloggt (ohne Personendaten) und geschluckt.
 */

import "server-only"

import type Medusa from "@medusajs/js-sdk"
import type { HttpTypes } from "@medusajs/types"
import { toAddressView } from "@/lib/auth/adapters"
import { decodeJwtClaims } from "@/lib/auth/jwt"
import { bearer } from "@/lib/auth/session"
import type { CheckoutAddress } from "@/lib/cart/types"
import { findMatchingAddress } from "./prefill"

function warn(where: string, err: unknown) {
  console.warn(
    `[checkout:konto] ${where} fehlgeschlagen: ${
      err instanceof Error ? err.message : "unbekannter Fehler"
    }`,
  )
}

/**
 * Erst mit `customer_id` erscheint die Bestellung unter /konto/bestellungen. Gehört der
 * Warenkorb einem anderen Konto (geteilter Browser), entscheidet Medusa.
 */
export async function attachCartToCustomer(
  sdk: Medusa,
  // Der Typ sagt `undefined`, die API liefert auch `null`.
  cart: Pick<HttpTypes.StoreCart, "id"> & { customer_id?: string | null },
  token: string,
): Promise<void> {
  const actorId = decodeJwtClaims(token)?.actor_id
  if (actorId && cart.customer_id === actorId) return

  try {
    await sdk.store.cart.transferCart(cart.id, {}, bearer(token))
  } catch (err) {
    warn("cart.transfer", err)
  }
}

/** Ohne Doppelte. Die erste Adresse wird Standard, damit das Vorausfüllen sie findet. */
export async function saveAddressToAccount(
  sdk: Medusa,
  token: string,
  address: CheckoutAddress,
): Promise<void> {
  try {
    const { addresses } = await sdk.store.customer.listAddress(
      { limit: 50 },
      bearer(token),
    )
    const existing = (addresses ?? []).map(toAddressView)

    if (findMatchingAddress(existing, address)) return

    await sdk.store.customer.createAddress(
      {
        first_name: address.firstName,
        last_name: address.lastName,
        company: address.company || undefined,
        address_1: address.address1,
        address_2: address.address2 || undefined,
        postal_code: address.postalCode,
        city: address.city,
        country_code: address.countryCode,
        phone: address.phone || undefined,
        is_default_shipping: existing.length === 0,
        is_default_billing: existing.length === 0,
      },
      {},
      bearer(token),
    )
  } catch (err) {
    warn("adresse.sichern", err)
  }
}
