"use client";

import { useState, useTransition } from "react";
import { useCart } from "@/components/CartProvider";
import { codeEinloesenAction, codeEntfernenAction } from "@/app/actions/checkout";
import { CODE_MAX } from "@/lib/cart/rabattcode";
import { NETWORK_ERROR } from "@/lib/cart/recover";
import type { CartActionResult } from "@/lib/cart/types";
import styles from "./checkout.module.css";

/**
 * Rabattcode in der Bestellübersicht: Feld zum Einlösen, danach der Code mit
 * «Entfernen». Den Rabatt rechnet Medusa; die Antwort ist der ganze Warenkorb.
 */
export function RabattCode({ gesperrt = false }: { gesperrt?: boolean }) {
  const cart = useCart();
  const [eingabe, setEingabe] = useState("");
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const blockiert = busy || gesperrt || cart.isPending;

  function ausfuehren(aktion: () => Promise<CartActionResult>) {
    if (blockiert) return;
    setFehler(null);
    startTransition(async () => {
      try {
        const result = await aktion();
        // Bei «Warenkorb nicht gefunden» kommt ein leerer zurück — den alten stehen lassen.
        if (result.cart.id) cart.applyCart(result.cart);
        if (result.ok) setEingabe("");
        else setFehler(result.message);
      } catch {
        setFehler(NETWORK_ERROR);
      }
    });
  }

  return (
    <div className={styles.code}>
      {cart.codes.length > 0 ? (
        cart.codes.map((code) => (
          <p key={code} className={styles.codeAktiv}>
            <span>
              Rabattcode <strong>{code}</strong> eingelöst
            </span>
            <button
              type="button"
              className={styles.codeEntfernen}
              onClick={() => ausfuehren(() => codeEntfernenAction(code))}
              disabled={blockiert}
              aria-label={`Rabattcode ${code} entfernen`}
            >
              Entfernen
            </button>
          </p>
        ))
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            ausfuehren(() => codeEinloesenAction(eingabe));
          }}
        >
          <label htmlFor="rabattcode" className={styles.codeLabel}>
            Rabattcode
          </label>
          <div className={styles.codeZeile}>
            <input
              id="rabattcode"
              className={styles.input}
              value={eingabe}
              onChange={(event) => {
                setEingabe(event.target.value);
                setFehler(null);
              }}
              maxLength={CODE_MAX}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={fehler ? true : undefined}
              aria-describedby="rabattcode-meldung"
            />
            <button
              type="submit"
              className={styles.codeKnopf}
              disabled={blockiert || !eingabe.trim()}
            >
              {busy ? "Prüfe …" : "Einlösen"}
            </button>
          </div>
        </form>
      )}
      <p id="rabattcode-meldung" role="status" className={styles.fieldError}>
        {fehler}
      </p>
    </div>
  );
}
