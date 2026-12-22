/**
 * Der eine Schalter, ob dieses Deployment in Suchmaschinen erscheinen darf (README,
 * «SITE_INDEXABLE»). Voreinstellung ist NOINDEX: eine versehentlich gesperrte Produktion
 * fällt sofort auf, ein indexiertes Staging nicht.
 * Absichtlich ohne NEXT_PUBLIC_ und nicht in `headers()` der next.config.ts: beides
 * friert der Build ein. Gelesen wird bei jeder Anfrage, ein Neustart genügt.
 * Ohne `server-only` und ohne Abhängigkeiten, weil proxy.ts das Modul benutzt.
 */

type Env = Record<string, string | undefined>;
type RobotsFlags = { index: boolean; follow: boolean };

const ON = new Set(["1", "true", "on", "ja", "yes"]);

export const NOINDEX_DIRECTIVE = "noindex, nofollow";

export const X_ROBOTS_TAG = "X-Robots-Tag";

export function isSiteIndexable(env: Env = process.env): boolean {
  const raw = env.SITE_INDEXABLE?.trim().toLowerCase();
  return raw !== undefined && ON.has(raw);
}

/**
 * Meta-Tag als Absicherung, falls ein vorgeschalteter Proxy den Header verschluckt.
 * ⚠️ `robots` einer Seite ersetzt das des Layouts ganz. Seiten, die indexiert werden
 * wollen, geben ihren Wunsch deshalb als `whenIndexable` hier durch
 * (app/impressum/page.tsx).
 */
export function robotsMetadata(
  whenIndexable: RobotsFlags = { index: true, follow: true },
  env: Env = process.env,
): RobotsFlags {
  return isSiteIndexable(env) ? whenIndexable : { index: false, follow: false };
}

/** Ohne Sperre bleibt die Antwort unverändert. */
export function applyIndexingHeader(
  headers: Headers,
  env: Env = process.env,
): Headers {
  if (!isSiteIndexable(env)) headers.set(X_ROBOTS_TAG, NOINDEX_DIRECTIVE);
  return headers;
}

/**
 * Pfade, die proxy.ts nur für den Noindex-Header sieht und die ohne Mandant auskommen.
 * Mit Schrägstrich am Präfix, damit `/mediathek` nicht darunterfällt.
 */
export function isTenantlessAssetPath(pathname: string): boolean {
  return (
    pathname === "/_next/image" ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/loader/")
  );
}

/** Eigene Funktion, damit der Wortlaut getestet ist. */
export function indexingStartupMessage(env: Env = process.env): {
  level: "warn" | "info";
  text: string;
} {
  if (isSiteIndexable(env)) {
    return {
      level: "info",
      text: "[seo] SITE_INDEXABLE ist gesetzt — dieses Deployment ist für Suchmaschinen INDEXIERBAR.",
    };
  }
  const raw = env.SITE_INDEXABLE;
  const grund =
    raw === undefined || raw.trim() === ""
      ? "SITE_INDEXABLE ist nicht gesetzt"
      : `SITE_INDEXABLE="${raw}" ist kein gültiger Ein-Wert (true/1/on/ja/yes)`;
  return {
    level: "warn",
    text:
      `[seo] ⚠️  NOINDEX AKTIV: ${grund}. Dieses Deployment sendet ` +
      `"${X_ROBOTS_TAG}: ${NOINDEX_DIRECTIVE}", liefert keine Sitemap und ` +
      "verschwindet damit aus Suchmaschinen. Für Staging ist das richtig. " +
      "Für die PRODUKTION muss SITE_INDEXABLE=true gesetzt sein " +
      "(docker-compose.yml, Dienst storefront, Block environment:).",
  };
}
