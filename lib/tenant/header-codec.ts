import "server-only";

import type { TenantConfig } from "./types";

/** Base64url, weil Header nur Latin-1 können und Shopnamen Umlaute haben. */

export function encodeTenantHeader(config: TenantConfig): string {
  return Buffer.from(JSON.stringify(config), "utf-8").toString("base64url");
}

/** `null` statt Exception: ein kaputter Header gilt als fehlend. */
export function decodeTenantHeader(value: string): TenantConfig | null {
  try {
    const json = Buffer.from(value, "base64url").toString("utf-8");
    const parsed = JSON.parse(json) as Partial<TenantConfig> | null;
    if (
      parsed &&
      typeof parsed.id === "string" &&
      typeof parsed.host === "string" &&
      typeof parsed.backendUrl === "string" &&
      typeof parsed.publishableKey === "string" &&
      parsed.theme &&
      typeof parsed.theme.storeName === "string" &&
      typeof parsed.theme.domain === "string" &&
      typeof parsed.theme.themeColor === "string"
    ) {
      return parsed as TenantConfig;
    }
    return null;
  } catch {
    return null;
  }
}
