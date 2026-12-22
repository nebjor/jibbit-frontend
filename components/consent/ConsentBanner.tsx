"use client";

import { useRef } from "react";
import Link from "next/link";
import { useDialogFocus } from "./useDialogFocus";
import styles from "./ConsentBanner.module.css";

/**
 * Ablehnen muss so leicht sein wie Annehmen: gleiche Grösse, gleiche Gestaltung,
 * nebeneinander.
 * Escape und Klick daneben schliessen OHNE Entscheidung: kein Cookie, keine Analyse, und
 * der Hinweis kommt wieder.
 * Im Modus «settings» steht zusätzlich die gespeicherte Wahl; das ist der Weg zum
 * Widerruf.
 */
export function ConsentBanner({
  mode,
  currentAnalytics,
  onAcceptAll,
  onNecessaryOnly,
  onClose,
}: {
  mode: "initial" | "settings";
  /** Nur im Modus «settings»; `null` = keine Wahl. */
  currentAnalytics: boolean | null;
  onAcceptAll: () => void;
  onNecessaryOnly: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(true, dialogRef, onClose);

  return (
    <div className={styles.overlay}>
      <button
        type="button"
        className={styles.scrim}
        onClick={onClose}
        aria-label="Ohne Entscheidung schliessen"
        tabIndex={-1}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-title"
        aria-describedby="consent-text"
        tabIndex={-1}
        className={styles.sheet}
      >
        <div className={styles.head}>
          <h2 id="consent-title" className={styles.title}>
            {mode === "settings" ? "Cookie-Einstellungen" : "Cookies"}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Ohne Entscheidung schliessen"
          >
            &times;
          </button>
        </div>

        <p id="consent-text" className={styles.text}>
          Zwingend notwendige Cookies (Warenkorb, Anmeldung) laufen immer.
          Analyse-Cookies helfen uns zu verstehen, wie der Shop genutzt wird,
          und erlauben nach einer Bestellung die Einladung zur Google-Bewertung
          — sie laufen nur, wenn du zustimmst. Deine Wahl kannst du jederzeit
          über «Cookie-Einstellungen» im Footer ändern.{" "}
          <Link
            href="/datenschutz"
            className={styles.more}
            /* Erst lesen, dann entscheiden: schliesst, ohne zu speichern. */
            onClick={onClose}
          >
            Details in der Datenschutzerklärung
          </Link>
        </p>

        {mode === "settings" && (
          <p className={styles.current} aria-live="polite">
            {currentAnalytics === null
              ? "Du hast noch keine Wahl getroffen — Analyse ist aus."
              : currentAnalytics
                ? "Aktuell erlaubt: Analyse läuft."
                : "Aktuell gespeichert: nur notwendige — Analyse ist aus."}
          </p>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.choice}
            onClick={onNecessaryOnly}
          >
            Nur notwendige
          </button>
          <button type="button" className={styles.choice} onClick={onAcceptAll}>
            Alle akzeptieren
          </button>
        </div>
      </div>
    </div>
  );
}
