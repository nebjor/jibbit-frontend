import "server-only";

/**
 * Schlüssel und Host werden zur LAUFZEIT aus der Umgebung gelesen. NEXT_PUBLIC_* fröre
 * der Build im gemeinsamen Docker-Image ein. Der Schlüssel darf öffentlich im Browser
 * stehen.
 * Alle Mandanten teilen sich ein Projekt. Mit fremden Mandanten braucht es einen
 * Schlüssel je Mandant in der TenantConfig.
 */

/** PostHog Cloud EU. */
const DEFAULT_HOST = "https://eu.i.posthog.com";

let hinted = false;

export function getAnalyticsRuntimeConfig(): {
  key: string | null;
  host: string;
} {
  const key = process.env.POSTHOG_KEY?.trim() || null;
  const host = process.env.POSTHOG_HOST?.trim() || DEFAULT_HOST;

  if (!key && !hinted) {
    hinted = true;
    // Erlaubter Zustand, darum nur ein einziger Hinweis im Log.
    console.info(
      "[analytics] POSTHOG_KEY ist nicht gesetzt — es wird keine Analyse geladen.",
    );
  }

  return { key, host };
}
