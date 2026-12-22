import "server-only"

import type Medusa from "@medusajs/js-sdk"
import { getSdkForTenant, isBackendConfigured } from "@/lib/medusa"
import { getTenantContext } from "@/lib/tenant/context"
import type { TenantConfig } from "@/lib/tenant/types"
import { toAddressView, toCustomerView, toOrderView } from "./adapters"
import { bearer, readSessionToken } from "./session"
import type { AddressView, CustomerView, OrderView } from "./types"

/**
 * Einziger Weg, auf dem Seiten an Kundendaten kommen.
 * Kein Rückfall auf Beispieldaten: erfundene Bestellungen wären schlimmer als keine.
 * Das Token wird je Aufruf als Header übergeben. Der SDK-Client ist geteilt; ein dort
 * hinterlegtes Token bekäme die nächste fremde Anfrage mit.
 */

interface Session {
  tenant: TenantConfig
  sdk: Medusa
  token: string
}

async function resolveSession(): Promise<Session | null> {
  const token = await readSessionToken()
  if (!token) return null

  const tenant = await getTenantContext()
  if (!isBackendConfigured(tenant)) return null

  return { tenant, sdk: getSdkForTenant(tenant), token }
}

/** Nie Token, Header oder Personendaten loggen. */
function warn(tenantId: string, where: string, err: unknown) {
  console.warn(
    `[konto:${tenantId}] ${where} fehlgeschlagen: ${
      err instanceof Error ? err.message : "unbekannter Fehler"
    }`,
  )
}

export async function getCurrentCustomer(): Promise<CustomerView | null> {
  const session = await resolveSession()
  if (!session) return null

  try {
    const { customer } = await session.sdk.store.customer.retrieve(
      { fields: "id,email,first_name,last_name,phone,company_name,metadata" },
      bearer(session.token),
    )
    return customer ? toCustomerView(customer) : null
  } catch (err) {
    // Token abgelaufen oder Konto entfernt: gilt als abgemeldet.
    warn(session.tenant.id, "customer.retrieve", err)
    return null
  }
}

export async function getAddresses(): Promise<AddressView[]> {
  const session = await resolveSession()
  if (!session) return []

  try {
    const { addresses } = await session.sdk.store.customer.listAddress(
      { limit: 50 },
      bearer(session.token),
    )
    return (addresses ?? []).map(toAddressView)
  } catch (err) {
    warn(session.tenant.id, "customer.listAddress", err)
    return []
  }
}

/**
 * `/store/orders` liefert nur Bestellungen mit `customer_id`. Frühere Gastbestellungen
 * fehlen; Medusas Übertragung (`orders/:id/transfer/request`) ist nicht gebaut.
 */
export async function getOrders(limit = 20): Promise<OrderView[]> {
  const session = await resolveSession()
  if (!session) return []

  try {
    const { orders } = await session.sdk.store.order.list(
      {
        limit,
        order: "-created_at",
        // `metadata` und `*shipping_methods` für die Abhol-Erkennung (lib/checkout/pickup.ts).
        fields:
          "id,display_id,status,payment_status,fulfillment_status,currency_code,total,created_at,metadata,*items,*shipping_methods",
      },
      bearer(session.token),
    )
    return (orders ?? []).map(toOrderView)
  } catch (err) {
    warn(session.tenant.id, "order.list", err)
    return []
  }
}
