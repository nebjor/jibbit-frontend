import "server-only";

import { headers } from "next/headers";
import { TENANT_CONFIG_HEADER } from "./constants";
import { decodeTenantHeader } from "./header-codec";
import { resolveTenantConfig } from "./config-cache";
import type { TenantConfig } from "./types";

/**
 * Der Mandant dieser Anfrage, aus dem Header von proxy.ts. Kein gemeinsamer Cache: laut
 * Next teilen Proxy und Rendering keine Module.
 */
export async function getTenantContext(): Promise<TenantConfig> {
  const h = await headers();
  const encoded = h.get(TENANT_CONFIG_HEADER);
  if (encoded) {
    const decoded = decodeTenantHeader(encoded);
    if (decoded) return decoded;
  }

  // Sollte nie eintreten: dann deckt der Matcher in proxy.ts die Route nicht ab, oder
  // jemand entfernt den Header. Nochmals auflösen ist besser als ein Fehler 500.
  const host = h.get("host");
  if (!host) {
    throw new Error("[tenant] request has no Host header — cannot resolve a tenant");
  }
  console.warn(
    `[tenant] "${TENANT_CONFIG_HEADER}" header missing for host "${host}" — falling back to a ` +
      "direct tenant lookup. proxy.ts should have set this header for every request; check its matcher.",
  );
  const config = await resolveTenantConfig(host);
  if (!config) {
    throw new Error(
      `[tenant] host "${host}" resolved to no tenant while rendering — proxy.ts should have returned 404 before this ran`,
    );
  }
  return config;
}
