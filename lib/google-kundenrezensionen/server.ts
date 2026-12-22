import "server-only";

import { parseBadgeSwitch } from "./badge";
import { parseMerchantId } from "./payload";

/**
 * Zur Laufzeit gelesen, aus denselben Gründen wie in lib/analytics/server.ts. Ohne
 * gültige ID rendert die Komponente nichts.
 */

let hinted = false;

export function getKundenrezensionenMerchantId(): number | null {
  const id = parseMerchantId(process.env.GOOGLE_KUNDENREZENSIONEN_MERCHANT_ID);

  if (id === null && !hinted) {
    hinted = true;
    console.info(
      "[kundenrezensionen] GOOGLE_KUNDENREZENSIONEN_MERCHANT_ID ist nicht gesetzt — das Google-Opt-in wird nicht eingebunden.",
    );
  }

  return id;
}

/** Voreinstellung AUS (docs/google-kundenrezensionen.md, «Store Widget»). */
export function isKundenrezensionenBadgeEnabled(): boolean {
  return parseBadgeSwitch(process.env.GOOGLE_KUNDENREZENSIONEN_BADGE);
}
