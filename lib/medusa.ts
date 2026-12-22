/**
 * Ein SDK-Client je Mandant, nie ein gemeinsamer: sonst landeten Anfragen mit fremdem
 * Schlüssel beim falschen Backend.
 * Alle Aufrufe ans Backend laufen hierüber, nie über fetch(): das SDK setzt den
 * Pflicht-Header `x-publishable-api-key`.
 */

import "server-only";
import Medusa from "@medusajs/js-sdk";
import type { TenantConfig } from "./tenant/types";

const clients = new Map<string, Medusa>();

export function getSdkForTenant(tenant: TenantConfig): Medusa {
  const cached = clients.get(tenant.id);
  if (cached) return cached;

  const client = new Medusa({
    baseUrl: tenant.backendUrl,
    debug: process.env.NODE_ENV === "development",
    publishableKey: tenant.publishableKey,
  });
  clients.set(tenant.id, client);
  return client;
}

export function isBackendConfigured(tenant: TenantConfig): boolean {
  return Boolean(tenant.publishableKey);
}
