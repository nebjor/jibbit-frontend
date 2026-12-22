import "server-only";

import type { TenantConfig } from "./types";
import { normalizeHost } from "./resolve-host";
import { THEME_COLOR } from "@/lib/config";

/**
 * Mandanten aus der Variable `STATIC_TENANTS` (Format: .env.example). jibbit.ch läuft
 * darüber, ohne Control Plane.
 * KEIN Ersatz-Mandant: die Tabelle kann bekannte Hosts nur ergänzen, alles andere bleibt
 * 404.
 * Ohne `NEXT_PUBLIC_`, damit kein Schlüssel eines Mandanten im gemeinsamen Bundle
 * landet.
 */

export interface StaticTenantEntry extends TenantConfig {
  /** Weitere Hosts mit derselben Konfiguration, z. B. www. */
  aliases?: string[];
}

type TenantIndex = Map<string, TenantConfig>;

let cached: TenantIndex | null = null;
let cachedFrom: string | undefined;

export function parseStaticTenants(raw: string | undefined): TenantIndex {
  const index: TenantIndex = new Map();
  if (!raw?.trim()) return index;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    // Laut, aber nicht tödlich: eine kaputte Tabelle ergibt 404, nie einen fremden Shop.
    console.error(
      `[tenant] STATIC_TENANTS is not valid JSON — ignoring it. ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
    return index;
  }

  if (!Array.isArray(parsed)) {
    console.error("[tenant] STATIC_TENANTS must be a JSON array — ignoring it.");
    return index;
  }

  for (const candidate of parsed) {
    const entry = candidate as Partial<StaticTenantEntry>;
    const missing = (["id", "host", "backendUrl", "publishableKey"] as const).filter(
      (k) => typeof entry[k] !== "string" || !entry[k],
    );
    if (missing.length || !entry.theme?.storeName) {
      console.error(
        `[tenant] STATIC_TENANTS entry skipped, incomplete: ${
          missing.join(", ") || "theme.storeName"
        }`,
      );
      continue;
    }

    const config: TenantConfig = {
      id: entry.id!,
      host: normalizeHost(entry.host!),
      backendUrl: entry.backendUrl!,
      publishableKey: entry.publishableKey!,
      theme: {
        storeName: entry.theme.storeName,
        domain: entry.theme.domain ?? normalizeHost(entry.host!),
        themeColor: entry.theme.themeColor ?? THEME_COLOR,
      },
    };

    for (const host of [entry.host!, ...(entry.aliases ?? [])]) {
      const key = normalizeHost(host);
      if (!key) continue;
      // Behält den eigenen `host`, damit Logs den angefragten Host zeigen.
      index.set(key, { ...config, host: key });
    }
  }

  return index;
}

export function resolveStaticTenant(rawHost: string): TenantConfig | null {
  const raw = process.env.STATIC_TENANTS;
  if (cached === null || cachedFrom !== raw) {
    cached = parseStaticTenants(raw);
    cachedFrom = raw;
  }
  return cached.get(normalizeHost(rawHost)) ?? null;
}
