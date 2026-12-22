import { SHOP } from "@/shop.config";

/* Alle Zeiten des Intros, gelesen von der Phasen-Maschine und als CSS-Variablen vom
   Overlay.
   white: weisse Fläche. jointIn: der Joint fliegt zur Mitte. jointBurn: er brennt.
   smokeGrow: die Wolke füllt den Bildschirm. logoReveal: sie gibt das Logo frei.
   logoHold: es steht. logoFlight: es fliegt an seinen Platz im Header, die Seite blendet
   ein. */

export const INTRO_PHASE_ORDER = [
  "white",
  "jointIn",
  "jointBurn",
  "smokeGrow",
  "logoReveal",
  "logoHold",
  "logoFlight",
] as const;

export type IntroPhase = (typeof INTRO_PHASE_ORDER)[number];

/** In Millisekunden. */
export const INTRO_TIMINGS: Readonly<Record<IntroPhase, number>> = {
  white: 350,
  jointIn: 900,
  jointBurn: 500,
  smokeGrow: 800,
  logoReveal: 500,
  logoHold: 700,
  logoFlight: 600,
};

export const INTRO_TOTAL_MS = INTRO_PHASE_ORDER.reduce(
  (sum, phase) => sum + INTRO_TIMINGS[phase],
  0,
);

export const INTRO_SESSION_KEY = `${SHOP.id}-intro-seen`;

/**
 * Übernimmt React nie, räumt dieser Timer den weissen Deckel weg (HomeIntro.tsx). Sonst
 * löscht ihn IntroOverlay.tsx vorher.
 */
export const INTRO_FAILSAFE_MS = 5000;
