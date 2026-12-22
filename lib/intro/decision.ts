import { INTRO_SESSION_KEY } from "./timings";

export type IntroDecision = "play" | "skip";

export type IntroStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * Je Seitenaufruf gemerkt: im Strict Mode läse der zweite Mount sonst den Marker des
 * ersten, und nach einer Navigation zurück liefe das Intro erneut.
 * Wirft der Speicher beim Lesen, gibt es KEIN Intro. Beim Schreiben darf er scheitern,
 * dann ist es sicher der erste Besuch.
 * ⚠️ `decideIntro` setzt beim ersten «play» den Marker. Nie aufrufen, solange die
 * Altersabfrage offen ist (lib/intro/starter.ts).
 */
let cached: IntroDecision | null = null;

export function decideIntro(env: {
  prefersReducedMotion: boolean;
  storage: IntroStorage | null;
}): IntroDecision {
  if (cached !== null) return cached;

  // Bei prefers-reduced-motion gar kein Intro, auch kein abgeschwächtes.
  if (env.prefersReducedMotion) return (cached = "skip");
  if (env.storage === null) return (cached = "skip");

  let seen: string | null;
  try {
    seen = env.storage.getItem(INTRO_SESSION_KEY);
  } catch {
    return (cached = "skip");
  }
  if (seen !== null) return (cached = "skip");

  try {
    env.storage.setItem(INTRO_SESSION_KEY, "1");
  } catch {
    // Merken geht nicht, aber es ist sicher der erste Besuch.
  }
  return (cached = "play");
}

/** Auch nach einem Abbruch. */
export function markIntroDone() {
  cached = "skip";
}

export function resetIntroDecisionForTests() {
  cached = null;
}
