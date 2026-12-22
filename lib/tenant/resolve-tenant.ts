import "server-only";

import { resolveTenantConfig, type ResolveOptions } from "./config-cache";
import { resolveLocalFallbackTenant } from "./local-fallback";
import { resolveStaticTenant } from "./static-tenants";
import type { TenantConfig } from "./types";

/**
 * Dev-Rückfall, dann STATIC_TENANTS, dann Control Plane. Unbekannter Host: `null`, nie
 * ein Ersatz-Mandant.
 * Seitenanfragen (proxy.ts) und Bildproxy (app/media) benutzen beide diese Kette.
 */
export async function resolveTenantForHost(
  rawHost: string,
  opts?: ResolveOptions,
): Promise<TenantConfig | null> {
  return (
    resolveLocalFallbackTenant() ??
    resolveStaticTenant(rawHost) ??
    (await resolveTenantConfig(rawHost, opts))
  );
}
