import "server-only";

import type { TenantConfig } from "./types";

/**
 * Einziger Aufruf der Control Plane. Nie direkt benutzen, sondern über
 * lib/tenant/config-cache.ts.
 * `GET /api/tenants/resolve?host=<host>` mit Bearer-Token. 200: TenantConfig. 404: Host
 * bestätigt unbekannt. Alles andere wirft und heisst «nicht erreichbar», NICHT
 * «unbekannt»: sonst nähme ein Ausfall die Shops vom Netz.
 */

const REQUEST_TIMEOUT_MS = 3000;

export async function fetchTenantConfigFromControlPlane(
  host: string,
): Promise<TenantConfig | null> {
  const base = process.env.CONTROL_PLANE_URL;
  if (!base) {
    throw new Error(
      "[tenant] CONTROL_PLANE_URL is not set — cannot resolve tenants beyond the local dev fallback",
    );
  }

  const url = new URL("/api/tenants/resolve", base);
  url.searchParams.set("host", host);

  const token = process.env.CONTROL_PLANE_TOKEN;

  const res = await fetch(url, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    // Wie frisch die Antwort sein muss, entscheidet nur config-cache.ts.
    cache: "no-store",
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`[tenant] control plane returned ${res.status} for host "${host}"`);
  }

  const body: unknown = await res.json();
  return parseTenantConfig(body, host);
}

function parseTenantConfig(body: unknown, host: string): TenantConfig {
  if (typeof body !== "object" || body === null) {
    throw new Error(`[tenant] control plane response for "${host}" was not an object`);
  }
  const b = body as Record<string, unknown>;
  const theme = b.theme;

  if (
    typeof b.id !== "string" ||
    typeof b.backendUrl !== "string" ||
    typeof b.publishableKey !== "string" ||
    typeof theme !== "object" ||
    theme === null
  ) {
    throw new Error(`[tenant] control plane response for "${host}" is missing required fields`);
  }
  const t = theme as Record<string, unknown>;
  if (
    typeof t.storeName !== "string" ||
    typeof t.domain !== "string" ||
    typeof t.themeColor !== "string"
  ) {
    throw new Error(`[tenant] control plane response for "${host}" has an incomplete theme`);
  }

  return {
    id: b.id,
    host,
    backendUrl: b.backendUrl,
    publishableKey: b.publishableKey,
    theme: { storeName: t.storeName, domain: t.domain, themeColor: t.themeColor },
  };
}
