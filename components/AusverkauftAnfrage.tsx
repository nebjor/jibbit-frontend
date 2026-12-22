"use client"

import { useActionState } from "react"
import { interesseMelden } from "@/lib/ausverkauft-anfrage/actions"
import { ANFRAGE_LEER, MELDUNG_DANKE } from "@/lib/ausverkauft-anfrage/meldungen"
import styles from "./AusverkauftAnfrage.module.css"

/** Statt der Kaufbox, wenn alle Varianten ausverkauft sind: ein Klick meldet dem Laden das Interesse. */
export function AusverkauftAnfrage({ produktId }: { produktId: string }) {
  const [state, formAction, pending] = useActionState(interesseMelden.bind(null, produktId), ANFRAGE_LEER)
  const fertig = state.ok === true

  return (
    <form action={formAction} className={styles.box}>
      <button type="submit" className={styles.cta} disabled={fertig || pending} aria-busy={pending || undefined}>
        {fertig ? MELDUNG_DANKE : "Ich will das wieder"}
      </button>
      {/* Der gesperrte Knopf verliert den Fokus; Screenreader hören das Ergebnis hier. */}
      <p role="status" className={fertig ? "srOnly" : styles.fehler}>
        {fertig ? MELDUNG_DANKE : state.message}
      </p>
    </form>
  )
}
