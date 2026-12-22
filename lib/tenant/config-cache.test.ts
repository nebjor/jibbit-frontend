import { describe, expect, it, vi } from "vitest";
import { createTenantConfigCache } from "./config-cache";
import type { TenantConfig } from "./types";

function makeConfig(id: string, host: string): TenantConfig {
  return {
    id,
    host,
    backendUrl: `https://backend-${id}.internal`,
    publishableKey: `pk_${id}`,
    theme: { storeName: id, domain: host, themeColor: "#fff" },
  };
}

/** Eigene Uhr, damit Ablaufzeiten nicht von der echten abhängen. */
function makeClock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("createTenantConfigCache", () => {
  it("resolves the correct tenant for a subdomain host and a custom-domain host", async () => {
    const configs: Record<string, TenantConfig> = {
      "jibbit.jibbit.app": makeConfig("jibbit", "jibbit.jibbit.app"),
      "shop.example.ch": makeConfig("acme", "shop.example.ch"),
    };
    const fetcher = vi.fn(async (host: string) => configs[host] ?? null);
    const cache = createTenantConfigCache(fetcher);

    await expect(cache.resolve("jibbit.jibbit.app")).resolves.toEqual(
      configs["jibbit.jibbit.app"],
    );
    await expect(cache.resolve("shop.example.ch")).resolves.toEqual(
      configs["shop.example.ch"],
    );
  });

  it("returns null for a host the control plane has never heard of — never a default tenant", async () => {
    const fetcher = vi.fn(async () => null);
    const cache = createTenantConfigCache(fetcher);

    await expect(cache.resolve("nobody-owns-this.example.com")).resolves.toBeNull();
  });

  it("404s (returns null) on the very first request for a host when the control plane is down, with no last-known-good to fall back to", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    const cache = createTenantConfigCache(fetcher);

    await expect(cache.resolve("brand-new-tenant.jibbit.app")).resolves.toBeNull();
    // Nur hier kann ein Ausfall der Control Plane ein 404 ergeben. Der nächste Versuch
    // fragt wieder.
    expect(cache._peek("brand-new-tenant.jibbit.app")).toBeUndefined();
  });

  it("keeps serving last-known-good indefinitely once the control plane goes down after a successful resolve", async () => {
    const clock = makeClock();
    const config = makeConfig("jibbit", "jibbit.jibbit.app");
    let broken = false;
    const fetcher = vi.fn(async () => {
      if (broken) throw new Error("control plane unreachable");
      return config;
    });
    const cache = createTenantConfigCache(fetcher, clock.now);

    await expect(cache.resolve("jibbit.jibbit.app")).resolves.toEqual(config);

    broken = true;

    // Weit über beide Fristen hinaus.
    for (let i = 0; i < 20; i++) {
      clock.advance(120_000); // 2 Minuten je Anfrage
      await expect(cache.resolve("jibbit.jibbit.app")).resolves.toEqual(config);
    }

    // Aufgefrischt wurde wirklich versucht, der alte Eintrag blieb trotzdem.
    expect(fetcher.mock.calls.length).toBeGreaterThan(1);
  });

  it("does not fire a background refresh more than once per throttle window", async () => {
    const clock = makeClock();
    const config = makeConfig("jibbit", "jibbit.jibbit.app");
    const fetcher = vi.fn(async () => config);
    const cache = createTenantConfigCache(fetcher, clock.now);

    await cache.resolve("jibbit.jibbit.app");
    expect(fetcher).toHaveBeenCalledTimes(1);

    clock.advance(70_000); // Frist abgelaufen: alter Stand, Auffrischen im Hintergrund
    await Promise.all([
      cache.resolve("jibbit.jibbit.app"),
      cache.resolve("jibbit.jibbit.app"),
      cache.resolve("jibbit.jibbit.app"),
    ]);
    // Einmal aufgefrischt, nicht dreimal.
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("de-dupes concurrent cold-start lookups for the same never-seen host into a single control-plane call", async () => {
    const config = makeConfig("jibbit", "jibbit.jibbit.app");
    let calls = 0;
    const fetcher = vi.fn(async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 5));
      return config;
    });
    const cache = createTenantConfigCache(fetcher);

    const [a, b, c] = await Promise.all([
      cache.resolve("jibbit.jibbit.app"),
      cache.resolve("jibbit.jibbit.app"),
      cache.resolve("jibbit.jibbit.app"),
    ]);

    expect(calls).toBe(1);
    expect(a).toEqual(config);
    expect(b).toEqual(config);
    expect(c).toEqual(config);
  });
});
