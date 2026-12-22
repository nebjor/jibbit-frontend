import type { AddressView, CustomerView } from "@/lib/auth/types"
import type { CheckoutAddress } from "@/lib/cart/types"
import { SUPPORTED_COUNTRIES } from "./address"

interface NameFallback {
  firstName?: string
  lastName?: string
  phone?: string
}

export function toCheckoutAddress(
  view: AddressView,
  fallback: NameFallback = {},
): CheckoutAddress {
  return {
    firstName: view.firstName || fallback.firstName || "",
    lastName: view.lastName || fallback.lastName || "",
    company: view.company || undefined,
    address1: view.address1,
    address2: view.address2 || undefined,
    postalCode: view.postalCode,
    city: view.city,
    countryCode: view.countryCode,
    phone: view.phone || fallback.phone || undefined,
  }
}

function deliverable(view: AddressView): boolean {
  return SUPPORTED_COUNTRIES.some((c) => c.code === view.countryCode)
}

/**
 * Standard-Lieferadresse, sonst die erste im Liefergebiet. Andere (z. B. «de» aus dem
 * Odoo-Import) würden ein Formular füllen, das sich nicht abschicken lässt.
 */
export function pickPrefillAddress(
  addresses: readonly AddressView[],
  customer?: CustomerView | null,
): CheckoutAddress | null {
  const candidates = addresses.filter(deliverable)
  const chosen = candidates.find((a) => a.isDefaultShipping) ?? candidates[0]
  if (!chosen) return null
  return toCheckoutAddress(chosen, {
    firstName: customer?.firstName,
    lastName: customer?.lastName,
    phone: customer?.phone,
  })
}

const fold = (value: string | undefined) => (value ?? "").trim().toLowerCase()

/** Telefon und Firma zählen nicht, sonst entstünden Doppelte im Adressbuch. */
export function findMatchingAddress(
  addresses: readonly AddressView[],
  address: CheckoutAddress,
): AddressView | undefined {
  return addresses.find(
    (a) =>
      fold(a.firstName) === fold(address.firstName) &&
      fold(a.lastName) === fold(address.lastName) &&
      fold(a.address1) === fold(address.address1) &&
      fold(a.address2) === fold(address.address2) &&
      fold(a.postalCode) === fold(address.postalCode) &&
      fold(a.city) === fold(address.city) &&
      fold(a.countryCode) === fold(address.countryCode),
  )
}
