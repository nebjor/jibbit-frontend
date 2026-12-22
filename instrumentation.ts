import { indexingStartupMessage } from "@/lib/seo/indexing";

/**
 * Schreibt beim Start ins Log, ob Suchmaschinen erlaubt sind. Eine Produktion ohne
 * SITE_INDEXABLE verschwindet sonst still aus Google (lib/seo/indexing.ts).
 */
export function register() {
  // Sonst stünde die Meldung je Runtime einmal im Log.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { level, text } = indexingStartupMessage();
  if (level === "warn") console.warn(text);
  else console.info(text);
}
