/**
 * Was die PostHog-Sitzungsaufzeichnung NICHT sehen darf.
 *
 * `maskAllInputs` maskiert nur Eingabefelder. Text, den eine Seite ANZEIGT,
 * nimmt die Aufzeichnung dagegen mit — und Kasse, Bestellbestätigung und
 * Kundenkonto zeigen Name, E-Mail, Telefon und Adresse als normalen Text an.
 * Diese Bereiche werden deshalb ganz aus der Aufzeichnung genommen: ein
 * Element mit dieser Klasse ersetzt rrweb durch einen leeren Platzhalter und
 * zeichnet nichts darunter auf. Dieselbe Klasse schliesst den Bereich auch
 * von Autocapture aus, das sonst den Text eines angeklickten Elements
 * (z. B. einer Adresskarte) mitschicken würde.
 *
 * Gesetzt wird sie in app/checkout/layout.tsx und app/konto/layout.tsx über
 * <NoReplay> — damit gilt sie für jede heutige und künftige Seite dort.
 * Die Zusage dazu steht in der Datenschutzerklärung (Ziffer 7).
 */
export const REPLAY_BLOCK_CLASS = "ph-no-capture";

/**
 * Die Datenschutz-Einstellungen der Aufzeichnung für `posthog.init`.
 * Ausdrücklich gesetzt statt auf PostHogs Voreinstellung verlassen: Eine
 * Option in `init` hat Vorrang vor der Projekteinstellung «Privacy and
 * masking», die Zusagen hängen so nicht an einem Schalter im PostHog-Projekt.
 */
export const SESSION_RECORDING_PRIVACY = {
  /**
   * DIE STRENGSTE STUFE: SÄMTLICHE Eingabefelder werden maskiert, nicht nur
   * die als sensibel erkannten. Die Aufzeichnung zeigt Sternchen statt
   * Tastatureingaben. (Die Zahlung selbst passiert auf der Bezahlseite von
   * zahls.ch und wird gar nicht erst aufgezeichnet.)
   */
  maskAllInputs: true,
  /** Kasse, Bestellbestätigung und Konto: gar nicht aufzeichnen. */
  blockClass: REPLAY_BLOCK_CLASS,
} as const;
