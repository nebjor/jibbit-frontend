import "server-only";

import { STORE, THEME_COLOR } from "@/lib/config";
import type { TenantConfig } from "./types";

/**
 * Für `npm run dev` ohne Control Plane: ein Mandant aus NEXT_PUBLIC_MEDUSA_*, der Host
 * zählt nicht.
 * Absichtlich doppelt gesichert: braucht `LOCAL_TENANT_ENABLED=true` und ist in
 * Produktion immer aus. Sonst zeigte jeder Host denselben Shop.
 */
export function resolveLocalFallbackTenant(): TenantConfig | null {
  if (process.env.NODE_ENV === "production") return null;
  if (process.env.LOCAL_TENANT_ENABLED !== "true") return null;

  return {
    id: "local-dev",
    host: "local",
    backendUrl: process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://localhost:9000",
    publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "",
    theme: {
      storeName: STORE.name,
      domain: STORE.domain,
      themeColor: THEME_COLOR,
    },
  };
}
