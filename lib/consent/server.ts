import "server-only";

import { cookies } from "next/headers";
import {
  AGE_COOKIE,
  CONSENT_COOKIE,
  parseAgeAnswer,
  parseConsent,
  effectiveAge,
  type AgeAnswer,
  type ConsentDecision,
} from "./state";

/**
 * Schon das HTML vom Server entscheidet über Altersabfrage und Cookie-Hinweis, damit
 * nichts aufblitzt. Nur lesend; geschrieben wird im Browser (./client.ts).
 */
export async function readConsentCookies(): Promise<{
  age: AgeAnswer;
  consent: ConsentDecision | null;
}> {
  const store = await cookies();
  return {
    age: effectiveAge(parseAgeAnswer(store.get(AGE_COOKIE)?.value)),
    consent: parseConsent(store.get(CONSENT_COOKIE)?.value),
  };
}
