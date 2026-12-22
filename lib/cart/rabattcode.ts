/**
 * Rabattcode in der Kasse: reine Helfer, kein Server-Zugriff.
 *
 * Ob ein Code gilt und wer ihn schon benutzt hat, entscheidet allein Medusa
 * (Kampagnenbudget pro Konto, docs/rabattcodes.md). Hier wird nur
 * die Eingabe normalisiert und gelesen, welche Codes auf dem Warenkorb liegen.
 */

/** Länger ist kein Code im Admin — der Rest ist Unfug oder ein Einfügefehler. */
export const CODE_MAX = 40;

const CODE_RE = /^[A-Z0-9][A-Z0-9_-]*$/;

export const MELDUNG_CODE_FEHLT = "Bitte gib deinen Rabattcode ein.";
export const MELDUNG_CODE_UNBEKANNT = "Diesen Rabattcode gibt es nicht. Bitte prüfe die Schreibweise.";
export const MELDUNG_CODE_NICHT_EINLOESBAR =
  "Dieser Code lässt sich nicht einlösen: Du hast ihn schon benutzt, oder er ist nicht mehr gültig.";
export const MELDUNG_CODE_ANMELDEN = "Bitte melde dich an, um einen Rabattcode einzulösen.";
export const MELDUNG_CODE_ENTFALLEN =
  "Dein Rabattcode gilt für diese Bestellung nicht mehr und wurde entfernt. Bitte prüfe das neue Total.";
export const MELDUNG_TOTAL_GEAENDERT =
  "Das Total hat sich geändert. Bitte prüfe es und klicke dann nochmals auf «Jetzt kaufen».";

/** «jibbit20 » -> «JIBBIT20»; null, wenn das kein Code sein kann. */
export function normalisiereCode(eingabe: unknown): string | null {
  if (typeof eingabe !== "string") return null;
  const code = eingabe.replace(/\s+/g, "").toUpperCase();
  return code.length <= CODE_MAX && CODE_RE.test(code) ? code : null;
}

/** Von Hand eingelöste Codes — automatische Aktionen (`is_automatic`) zählen nicht. */
export function eingeloesteCodes(cart: {
  promotions?: readonly { code?: string | null; is_automatic?: boolean | null }[] | null;
}): string[] {
  return (cart.promotions ?? [])
    .filter((p) => p?.is_automatic === false && p.code)
    .map((p) => p.code as string);
}

/** Beschriftung der Rabattzeile in Kasse und Warenkorb. */
export function rabattLabel(codes: readonly string[]): string {
  return codes.length
    ? `Rabatt mit Code ${codes.join(", ")} (bereits abgezogen)`
    : "Aktionsrabatt (bereits abgezogen)";
}
