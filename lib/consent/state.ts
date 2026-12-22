import { SHOP } from "@/shop.config";

/**
 * Altersabfrage und Cookie-Einwilligung, je ein Cookie. Namen kommen aus shop.config.ts.
 * ⚠️ Die Altersabfrage nicht entfernen: gesetzlich verlangt ist sie für dieses Sortiment
 * nicht, aber die eigenen AGB (Ziffer 3) verkaufen nur an Erwachsene.
 * Analyse lädt ohne Einwilligung gar nicht erst (Besucher aus der EU: DSGVO). Warenkorb
 * und Anmeldung brauchen keine.
 * Beide Cookies ohne `Domain`, damit sie beim jeweiligen Mandanten bleiben.
 */

export const AGE_COOKIE = SHOP.cookies.age;
export const CONSENT_COOKIE = SHOP.cookies.consent;

/** Ist die Altersabfrage aus (`features.ageGate`), gilt jede Antwort als «adult». */
export function effectiveAge(
  age: AgeAnswer,
  ageGate: boolean = SHOP.features.ageGate,
): AgeAnswer {
  return ageGate ? age : "adult";
}

/**
 * Erhöhen, sobald die Einwilligung mehr umfasst: alte Cookies werden ungültig und es
 * wird neu gefragt.
 * 1: Analyse (PostHog). 2: zusätzlich Google Kundenrezensionen (Google-Skript,
 * E-Mail-Adresse an Google).
 */
export const CONSENT_VERSION = 2;

export const AGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Sechs Monate: an eine ältere Einwilligung erinnert sich niemand. */
export const CONSENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 180;

/** `null` = noch nie geantwortet. */
export type AgeAnswer = "adult" | "minor" | null;

export interface ConsentDecision {
  v: number;
  analytics: boolean;
  /** ISO, für die Nachvollziehbarkeit. */
  ts: string;
}

const AGE_ADULT = "18plus";
const AGE_MINOR = "u18";

export function parseAgeAnswer(raw: string | undefined | null): AgeAnswer {
  if (raw === AGE_ADULT) return "adult";
  if (raw === AGE_MINOR) return "minor";
  // Unbekannter Wert: wie unbeantwortet.
  return null;
}

export function serializeAgeAnswer(answer: "adult" | "minor"): string {
  return answer === "adult" ? AGE_ADULT : AGE_MINOR;
}

export function parseConsent(
  raw: string | undefined | null,
): ConsentDecision | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeURIComponent(raw));
  } catch {
    // Kaputtes Cookie: nie in Richtung «erlaubt» raten.
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const c = parsed as Record<string, unknown>;
  if (c.v !== CONSENT_VERSION) return null;
  if (typeof c.analytics !== "boolean") return null;
  return {
    v: CONSENT_VERSION,
    analytics: c.analytics,
    ts: typeof c.ts === "string" ? c.ts : "",
  };
}

export function serializeConsent(analytics: boolean, now: Date): string {
  return encodeURIComponent(
    JSON.stringify({
      v: CONSENT_VERSION,
      analytics,
      ts: now.toISOString(),
    } satisfies ConsentDecision),
  );
}

/** `null` heisst NEIN, Analyse ist opt-in. */
export function isAnalyticsAllowed(
  consent: ConsentDecision | null,
): boolean {
  return consent !== null && consent.analytics === true;
}

export type OverlayStep = "age-gate" | "consent-banner" | "none";

/**
 * Nur eine Einblendung aufs Mal: zuerst die Altersabfrage, nach «ja» der Cookie-Hinweis.
 * Wer «nein» sagt, bleibt auf der Sperrseite.
 */
export function overlayStep(
  age: AgeAnswer,
  consent: ConsentDecision | null,
  ageGate: boolean = SHOP.features.ageGate,
): OverlayStep {
  age = effectiveAge(age, ageGate);
  if (age === null || age === "minor") return "age-gate";
  if (consent === null) return "consent-banner";
  return "none";
}
