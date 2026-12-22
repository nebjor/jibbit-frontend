"use client";

import { useRef } from "react";
import { MIN_AGE } from "@/lib/config";
import { useDialogFocus } from "./useDialogFocus";
import styles from "./AgeGate.module.css";

/**
 * ⚠️ Nicht entfernen: setzt AGB Ziffer 3 durch (lib/consent/state.ts).
 * Steht schon im HTML vom Server und deckt alles ab. Absichtlich ein Overlay und keine
 * Weiterleitung: Crawler ohne Cookie sehen weiterhin den Shop. Escape schliesst sie
 * nicht.
 */
export function AgeGate({
  declined,
  onConfirm,
  onDecline,
  onReset,
}: {
  /** «nein» gewählt, es erscheint die Sperrseite. */
  declined: boolean;
  onConfirm: () => void;
  onDecline: () => void;
  onReset: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(true, dialogRef);

  return (
    <div className={styles.overlay}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="age-gate-title"
        aria-describedby="age-gate-text"
        tabIndex={-1}
        className={styles.card}
      >
        <p className="eyebrow">Kurz vorab</p>

        {declined ? (
          <>
            <h2 id="age-gate-title" className={styles.title}>
              Bis später
            </h2>
            <p id="age-gate-text" className={styles.text}>
              Unser Sortiment richtet sich gemäss unseren AGB an Personen ab{" "}
              {MIN_AGE} Jahren. Danke für die ehrliche Antwort — der Shop
              bleibt darum an dieser Stelle zu. Schau gern wieder vorbei,
              sobald du {MIN_AGE} bist.
            </p>
            <button type="button" className={styles.reset} onClick={onReset}>
              Falsch geklickt? Antwort ändern
            </button>
          </>
        ) : (
          <>
            <h2 id="age-gate-title" className={styles.title}>
              Bist du {MIN_AGE} oder älter?
            </h2>
            <p id="age-gate-text" className={styles.text}>
              Wir verkaufen Raucherzubehör — und gemäss unseren AGB nur an
              Personen ab {MIN_AGE} Jahren. Bitte bestätige kurz dein Alter.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.confirm}
                onClick={onConfirm}
              >
                Ja, ich bin {MIN_AGE} oder älter
              </button>
              <button
                type="button"
                className={styles.decline}
                onClick={onDecline}
              >
                Nein, noch nicht
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
