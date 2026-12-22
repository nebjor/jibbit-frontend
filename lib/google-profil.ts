import { unstable_cache } from "next/cache";
import { GOOGLE_PROFIL, profilOhneZahl, type GoogleProfil } from "./trust";

/**
 * Bewertung des Google-Unternehmensprofils über die Places API, 6 Stunden gecacht.
 * Braucht GOOGLE_PLACES_API_KEY und GOOGLE_PLACE_ID (docs/google-kundenrezensionen.md);
 * GOOGLE_PLACES_ENDPOINT ist nur für Tests.
 * Nie eine Zahl von Hand eintragen. Ohne Schlüssel erscheint nur der Link. Fällt die API
 * aus, gilt der letzte abgerufene Wert: die gecachte Funktion WIRFT bei Fehlern, darum
 * behält Next den alten Eintrag; `lastGood` hilft, wenn auch der weg ist.
 * Der Cache-Schlüssel enthält nur die Place-ID, sonst läge der API-Schlüssel auf der
 * Platte.
 */

export const DEFAULT_PLACES_ENDPOINT = "https://places.googleapis.com/v1/places/";
export const REVALIDATE_SECONDS = 6 * 3600;

export interface PlacesRating {
  rating: number;
  count: number;
}

export function parsePlacesResponse(json: unknown): PlacesRating | null {
  if (typeof json !== "object" || json === null) return null;
  const { rating, userRatingCount } = json as Record<string, unknown>;
  if (typeof rating !== "number" || !Number.isFinite(rating)) return null;
  if (rating < 1 || rating > 5) return null;
  if (typeof userRatingCount !== "number" || !Number.isInteger(userRatingCount))
    return null;
  if (userRatingCount < 1) return null;
  return { rating, count: userRatingCount };
}

export interface FetchOptions {
  apiKey: string;
  placeId: string;
  endpoint?: string;
  fetchImpl?: typeof fetch;
}

/** `null` bei jedem Fehler, wirft nie. */
export async function fetchGoogleProfilRating({
  apiKey,
  placeId,
  endpoint = DEFAULT_PLACES_ENDPOINT,
  fetchImpl = fetch,
}: FetchOptions): Promise<PlacesRating | null> {
  const url = `${endpoint}${encodeURIComponent(placeId)}?fields=rating,userRatingCount`;
  try {
    const res = await fetchImpl(url, {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "rating,userRatingCount",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      console.warn(`[google-profil] Places API antwortet ${res.status}.`);
      return null;
    }
    const parsed = parsePlacesResponse(await res.json());
    if (!parsed) {
      console.warn(
        "[google-profil] Places-Antwort ohne brauchbare rating/userRatingCount — Place-ID prüfen.",
      );
    }
    return parsed;
  } catch (err) {
    console.warn(
      `[google-profil] Places API nicht erreichbar (${err instanceof Error ? err.message : String(err)}).`,
    );
    return null;
  }
}

export interface ProfilEnv {
  GOOGLE_PLACES_API_KEY?: string;
  GOOGLE_PLACE_ID?: string;
  GOOGLE_PLACES_ENDPOINT?: string;
}

/** WIRFT bei Fehlern, damit der Cache den alten Wert behält. */
export async function liveProfil(
  env: ProfilEnv,
  fetchImpl: typeof fetch = fetch,
  today: () => Date = () => new Date(),
): Promise<GoogleProfil> {
  const apiKey = env.GOOGLE_PLACES_API_KEY?.trim() ?? "";
  const placeId = env.GOOGLE_PLACE_ID?.trim() ?? "";
  const live = await fetchGoogleProfilRating({
    apiKey,
    placeId,
    endpoint: env.GOOGLE_PLACES_ENDPOINT?.trim() || DEFAULT_PLACES_ENDPOINT,
    fetchImpl,
  });
  if (!live) throw new Error("Places API lieferte keine Bewertung");
  return {
    url: GOOGLE_PROFIL.url,
    rating: live.rating,
    count: live.count,
    stand: today().toISOString().slice(0, 10),
    source: "places",
  };
}

export function isProfilConfigured(env: ProfilEnv): boolean {
  return Boolean(env.GOOGLE_PLACES_API_KEY?.trim() && env.GOOGLE_PLACE_ID?.trim());
}

export interface LoaderDeps {
  env: () => ProfilEnv;
  /** Wirft bei Fehlern. */
  live: (placeId: string) => Promise<GoogleProfil>;
  now?: () => number;
}

/** Fabrik, damit Tests ohne Next-Cache und Netz auskommen. */
export function createGoogleProfilLoader({ env, live, now = Date.now }: LoaderDeps) {
  let lastGood: { profil: GoogleProfil; at: number } | null = null;
  let hinted = false;

  return async function getGoogleProfil(): Promise<GoogleProfil> {
    const e = env();
    if (!isProfilConfigured(e)) {
      if (!hinted) {
        hinted = true;
        console.info(
          "[google-profil] GOOGLE_PLACES_API_KEY/GOOGLE_PLACE_ID nicht gesetzt — die Vertrauenszeile zeigt «Bewertungen auf Google» ohne Zahl.",
        );
      }
      return profilOhneZahl();
    }

    try {
      const profil = await live(e.GOOGLE_PLACE_ID!.trim());
      lastGood = { profil, at: now() };
      return profil;
    } catch (err) {
      if (lastGood) {
        const hours = Math.round((now() - lastGood.at) / 36e5);
        console.warn(
          `[google-profil] Abruf fehlgeschlagen (${err instanceof Error ? err.message : String(err)}) — zeige den letzten Wert (vor ${hours} h).`,
        );
        return { ...lastGood.profil, source: "letzter-wert" };
      }
      console.warn(
        `[google-profil] Abruf fehlgeschlagen (${err instanceof Error ? err.message : String(err)}) und kein früherer Wert — Zeile ohne Zahl.`,
      );
      return profilOhneZahl();
    }
  };
}

function readEnv(): ProfilEnv {
  return {
    GOOGLE_PLACES_API_KEY: process.env.GOOGLE_PLACES_API_KEY,
    GOOGLE_PLACE_ID: process.env.GOOGLE_PLACE_ID,
    GOOGLE_PLACES_ENDPOINT: process.env.GOOGLE_PLACES_ENDPOINT,
  };
}

/** Der API-Schlüssel wird innerhalb gelesen und steht so nicht im Cache-Schlüssel. */
const cachedLive = unstable_cache(
  (placeId: string) =>
    liveProfil({ ...readEnv(), GOOGLE_PLACE_ID: placeId }),
  ["google-profil"],
  { revalidate: REVALIDATE_SECONDS, tags: ["google-profil"] },
);

export const getGoogleProfil = createGoogleProfilLoader({
  env: readEnv,
  live: cachedLive,
});
