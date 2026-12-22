import { afterEach, describe, expect, it, vi } from "vitest";
import { getSdkForTenant, isBackendConfigured } from "./medusa";
import type { TenantConfig } from "./tenant/types";

function makeConfig(id: string): TenantConfig {
  return {
    id,
    host: `${id}.jibbit.app`,
    backendUrl: `https://backend-${id}.internal`,
    publishableKey: `pk_${id}`,
    theme: { storeName: id, domain: `${id}.jibbit.app`, themeColor: "#fff" },
  };
}

describe("getSdkForTenant", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("memoizes one client per tenant id and never returns the same client for two different tenants", () => {
    const a = makeConfig("mem-tenant-a");
    const b = makeConfig("mem-tenant-b");

    const sdkA1 = getSdkForTenant(a);
    const sdkA2 = getSdkForTenant(a);
    const sdkB = getSdkForTenant(b);

    expect(sdkA1).toBe(sdkA2);
    expect(sdkA1).not.toBe(sdkB);
  });

  it("tenant A's hostname cannot obtain tenant B's publishable key, even under interleaved concurrent requests", async () => {
    // Zwei Mandanten im selben Prozess, durch die echte HTTP-Schicht des SDK: kein
    // Schlüssel darf zum anderen gelangen.
    const a = makeConfig("leak-tenant-a");
    const b = makeConfig("leak-tenant-b");

    const calls: Array<{ url: string; publishableKey: string | null }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: URL | string, init?: RequestInit) => {
        const url = input.toString();
        const headers = new Headers(init?.headers);
        // B antwortet absichtlich später: ein gemeinsam benutzter Zustand fiele so auf.
        await new Promise((r) => setTimeout(r, url.includes(b.id) ? 20 : 0));
        calls.push({ url, publishableKey: headers.get("x-publishable-api-key") });
        return new Response(JSON.stringify({ regions: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const sdkA = getSdkForTenant(a);
    const sdkB = getSdkForTenant(b);

    await Promise.all([
      sdkB.client.fetch("/store/regions"),
      sdkA.client.fetch("/store/regions"),
    ]);

    const forTenantA = calls.find((c) => c.url.startsWith(a.backendUrl));
    const forTenantB = calls.find((c) => c.url.startsWith(b.backendUrl));

    expect(forTenantA?.publishableKey).toBe(a.publishableKey);
    expect(forTenantB?.publishableKey).toBe(b.publishableKey);
    expect(forTenantA?.publishableKey).not.toBe(b.publishableKey);
    expect(forTenantB?.publishableKey).not.toBe(a.publishableKey);
  });
});

describe("isBackendConfigured", () => {
  it("is false when a tenant has no publishable key", () => {
    expect(isBackendConfigured({ ...makeConfig("cfg-x"), publishableKey: "" })).toBe(false);
  });

  it("is true once a tenant has a publishable key", () => {
    expect(isBackendConfigured(makeConfig("cfg-y"))).toBe(true);
  });
});
