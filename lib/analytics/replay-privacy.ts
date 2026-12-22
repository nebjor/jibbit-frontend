/**
 * `maskAllInputs` deckt nur Eingabefelder ab, Kasse und Konto zeigen Name und Adresse
 * aber als Text. Elemente mit dieser Klasse werden weder aufgezeichnet noch von
 * Autocapture gelesen.
 * Gesetzt über <NoReplay> in app/checkout/layout.tsx und app/konto/layout.tsx. Zugesagt
 * in der Datenschutzerklärung (Ziffer 7).
 */
export const REPLAY_BLOCK_CLASS = "ph-no-capture";

/** Ausdrücklich gesetzt: das hat Vorrang vor den Einstellungen im PostHog-Projekt. */
export const SESSION_RECORDING_PRIVACY = {
  /** Alle Felder, nicht nur die als sensibel erkannten. */
  maskAllInputs: true,
  blockClass: REPLAY_BLOCK_CLASS,
} as const;
