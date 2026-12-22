import "server-only";

import { fetchTenantConfigFromControlPlane } from "./control-plane-client";
import { normalizeHost } from "./resolve-host";
import type { TenantConfig } from "./types";

/**
 * Ein Ausfall der Control Plane darf keinen Shop lahmlegen, dessen Host je aufgelöst
 * wurde. Scheitert das Auffrischen, bleibt der alte Eintrag unbegrenzt gültig. Nur die
 * erste Anfrage für einen neuen Host wartet wirklich auf sie.
 * Immer nach Host ablegen, nie in einer einzelnen Variable: ein Prozess bedient viele
 * Mandanten.
 */

const FRESH_TTL_MS = 60_000;
/** Für «unbekannter Host». */
const NEGATIVE_TTL_MS = 30_000;
/** Mindestabstand zwischen zwei Versuchen je Host. */
const MIN_REFRESH_INTERVAL_MS = 5_000;

interface FoundEntry {
  kind: "found";
  config: TenantConfig;
  fetchedAt: number;
  lastAttemptAt: number;
}
interface NotFoundEntry {
  kind: "not-found";
  fetchedAt: number;
}
type CacheEntry = FoundEntry | NotFoundEntry;

export type TenantFetcher = (host: string) => Promise<TenantConfig | null>;

export interface ResolveOptions {
  /**
   * `event.waitUntil` aus dem Proxy. In kurzlebigen Laufzeiten würde das Auffrischen
   * sonst abgebrochen.
   */
  waitUntil?: (promise: Promise<unknown>) => void;
}

/** Fabrik, damit Tests eigene Instanzen haben. */
export function createTenantConfigCache(fetcher: TenantFetcher, now: () => number = Date.now) {
  const store = new Map<string, CacheEntry>();
  const inFlight = new Map<string, Promise<TenantConfig | null>>();

  function fetchAndStore(key: string, host: string): Promise<TenantConfig | null> {
    const existing = inFlight.get(key);
    if (existing) return existing; // Gleichzeitige erste Anfragen für denselben Host teilen sich einen Abruf.

    const attempt = (async () => {
      try {
        const config = await fetcher(host);
        const t = now();
        if (config) {
          store.set(key, { kind: "found", config, fetchedAt: t, lastAttemptAt: t });
          return config;
        }
        store.set(key, { kind: "not-found", fetchedAt: t });
        return null;
      } catch {
        // Control Plane nicht erreichbar: `store` absichtlich NICHT anfassen, der letzte
        // gute Stand gilt weiter.
        return null;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, attempt);
    return attempt;
  }

  async function resolve(rawHost: string, opts: ResolveOptions = {}): Promise<TenantConfig | null> {
    const key = normalizeHost(rawHost);
    const entry = store.get(key);
    const t = now();

    if (!entry) {
      // Noch nie gesehen: nur hier wird gewartet.
      return fetchAndStore(key, key);
    }

    if (entry.kind === "not-found") {
      if (t - entry.fetchedAt < NEGATIVE_TTL_MS) return null;
      // Sofort aus dem Cache antworten und im Hintergrund nachsehen, ob es den Mandanten
      // inzwischen gibt.
      const refresh = fetchAndStore(key, key);
      opts.waitUntil?.(refresh);
      return null;
    }

    if (t - entry.fetchedAt < FRESH_TTL_MS) return entry.config;

    // Alten Stand ausliefern und gedrosselt im Hintergrund auffrischen.
    if (t - entry.lastAttemptAt >= MIN_REFRESH_INTERVAL_MS) {
      entry.lastAttemptAt = t;
      const refresh = fetchAndStore(key, key);
      opts.waitUntil?.(refresh);
    }
    return entry.config;
  }

  return {
    resolve,
    /** Nur für Tests: liest, ohne abzurufen. */
    _peek: (rawHost: string): CacheEntry | undefined => store.get(normalizeHost(rawHost)),
    _size: (): number => store.size,
  };
}

/** Von proxy.ts und lib/tenant/context.ts benutzt. */
const sharedCache = createTenantConfigCache(fetchTenantConfigFromControlPlane);

export function resolveTenantConfig(
  host: string,
  opts?: ResolveOptions,
): Promise<TenantConfig | null> {
  return sharedCache.resolve(host, opts);
}
