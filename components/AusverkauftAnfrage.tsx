"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useFormStatus } from "react-dom"
import { ausverkauftAnfrageSenden } from "@/lib/ausverkauft-anfrage/actions"
import { ANFRAGE_LEER, type AnfrageState } from "@/lib/ausverkauft-anfrage/types"
import {
  EMAIL_MAX,
  HINWEIS_UNVERBINDLICH,
  MELDUNG_DANKE,
  MENGE_MAX,
  MENGE_MIN,
  emailGueltig,
  mengeAusEingabe,
  mengeEingabe,
} from "@/lib/ausverkauft-anfrage/validate"
import { defaultVariant } from "@/lib/pricing"
import type { ProductView } from "@/lib/types"
import { variantLabel } from "@/lib/variant-control"
import { useVariantSelection } from "./VariantSelection"
import styles from "./AusverkauftAnfrage.module.css"

/**
 * Statt der Kaufbox, wenn ALLE Varianten ausverkauft sind (`alleAusverkauft`
 * in lib/stock.ts entscheidet, die Produktseite tauscht den Baustein aus).
 *
 * «Nachbestellung anfragen» klappt ein kleines Formular auf: Variante (nur
 * bei mehreren), Menge und — nur für Gäste — die E-Mail-Adresse. Abgeschickt
 * wird per Server Action (lib/ausverkauft-anfrage/actions.ts); angemeldet
 * nimmt das Backend die Adresse aus dem Konto. Nach dem Versand verschwinden
 * Formular und Knöpfe, es bleibt nur der Dank.
 *
 * Schutz: ein Honigtopf-Feld (`website`, für Menschen unsichtbar); die
 * eigentlichen Grenzen (pro Adresse, pro Artikel, pro E-Mail, insgesamt)
 * setzt das Backend.
 */

function Absenden({ bereit }: { bereit: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" className={styles.submit} disabled={!bereit || pending} aria-busy={pending || undefined}>
      Unverbindlich bestellen
    </button>
  )
}

interface Props {
  product: Pick<ProductView, "id" | "variants" | "optionTitle">
  /** Angemeldet: kein E-Mail-Feld, das Backend nimmt die Adresse aus dem Konto. */
  angemeldet: boolean
}

export function AusverkauftAnfrage({ product, angemeldet }: Props) {
  const mehrere = product.variants.length > 1

  // Die gewählte Variante teilt sich der Baustein — wie AddToCart — mit der
  // Galerie, wenn ein Provider da ist; sonst lokaler State.
  const selection = useVariantSelection()
  const [lokaleVariante, setLokaleVariante] = useState<string>(
    () => defaultVariant(product.variants)?.id ?? "",
  )
  const varianteId = (selection ? selection.selectedId : null) ?? lokaleVariante
  const waehle = (id: string) => {
    setLokaleVariante(id)
    selection?.select(id)
  }

  const [offen, setOffen] = useState(false)
  const [mengeText, setMengeText] = useState("1")
  const [email, setEmail] = useState("")
  const [state, formAction] = useActionState<AnfrageState, FormData>(ausverkauftAnfrageSenden, ANFRAGE_LEER)
  const fertig = state.ok === true

  const varianteFeld = useRef<HTMLSelectElement>(null)
  const mengeFeld = useRef<HTMLInputElement>(null)
  const dank = useRef<HTMLParagraphElement>(null)

  // Aufgeklappt: Fokus ins erste Feld. Fertig: Formular und Knopf sind weg,
  // der Fokus geht auf den Dank statt ins Leere.
  useEffect(() => {
    if (offen && !fertig) (varianteFeld.current ?? mengeFeld.current)?.focus()
  }, [offen, fertig])
  useEffect(() => {
    if (fertig) dank.current?.focus()
  }, [fertig])

  const menge = mengeAusEingabe(mengeText)
  const emailOk = angemeldet || emailGueltig(email)
  const bereit = menge !== null && emailOk && Boolean(varianteId)

  const fehler = state.fieldErrors ?? {}
  const zeigeEmailHinweis = !angemeldet && email.trim() !== "" && !emailGueltig(email)

  return (
    <section className={styles.box} aria-label="Nachbestellung anfragen">
      {!fertig && !offen && (
        <>
          <p className={styles.text}>Sag uns, wie viel du möchtest – wir melden uns, sobald wir nachbestellen.</p>
          <button
            type="button"
            className={styles.cta}
            aria-expanded={false}
            aria-controls="anfrage-form"
            onClick={() => setOffen(true)}
          >
            Nachbestellung anfragen
          </button>
        </>
      )}

      {!fertig && offen && (
        <form id="anfrage-form" className={styles.form} action={formAction} noValidate>
          <p className={styles.hinweis} id="anfrage-hinweis">
            {HINWEIS_UNVERBINDLICH}
          </p>

          <input type="hidden" name="produktId" value={product.id} />

          {mehrere ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="anfrage-variante">
                {variantLabel(product.optionTitle)}
              </label>
              <select
                id="anfrage-variante"
                name="varianteId"
                ref={varianteFeld}
                className={styles.input}
                value={varianteId}
                aria-invalid={fehler.variante ? true : undefined}
                aria-describedby={fehler.variante ? "anfrage-variante-fehler" : undefined}
                onChange={(e) => waehle(e.target.value)}
              >
                {product.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
              {fehler.variante ? (
                <p className={styles.fieldError} id="anfrage-variante-fehler">
                  {fehler.variante}
                </p>
              ) : null}
            </div>
          ) : (
            <input type="hidden" name="varianteId" value={varianteId} />
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="anfrage-menge">
              {mehrere ? "Menge" : "Menge (Stück)"}
            </label>
            <input
              id="anfrage-menge"
              name="menge"
              ref={mengeFeld}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              required
              aria-required="true"
              className={`${styles.input} ${styles.menge} tnum`}
              value={mengeText}
              aria-invalid={fehler.menge || (mengeText !== "" && menge === null) ? true : undefined}
              aria-describedby="anfrage-menge-hinweis"
              onChange={(e) => setMengeText(mengeEingabe(e.target.value))}
              onFocus={(e) => e.target.select()}
            />
            <p className={fehler.menge ? styles.fieldError : styles.fieldHint} id="anfrage-menge-hinweis">
              {fehler.menge ?? `${MENGE_MIN} bis ${MENGE_MAX}`}
            </p>
          </div>

          {angemeldet ? (
            <p className={styles.fieldHint}>Wir antworten an die E-Mail-Adresse deines Kontos.</p>
          ) : (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="anfrage-email">
                E-Mail (für unsere Antwort)
              </label>
              <input
                id="anfrage-email"
                name="email"
                type="email"
                className={styles.input}
                autoComplete="email"
                inputMode="email"
                maxLength={EMAIL_MAX}
                required
                aria-required="true"
                aria-invalid={fehler.email || zeigeEmailHinweis ? true : undefined}
                aria-describedby="anfrage-email-hinweis"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <p
                className={fehler.email || zeigeEmailHinweis ? styles.fieldError : styles.fieldHint}
                id="anfrage-email-hinweis"
              >
                {fehler.email ??
                  (zeigeEmailHinweis
                    ? "Diese E-Mail-Adresse sieht noch nicht vollständig aus."
                    : "Pflichtfeld – ohne Konto brauchen wir deine Adresse, um dir zu antworten.")}
              </p>
            </div>
          )}

          {/* Honigtopf: für Menschen unsichtbar und nicht erreichbar. */}
          <div className={styles.honig} aria-hidden="true">
            <label htmlFor="anfrage-website">Website</label>
            <input id="anfrage-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <div className={styles.actions}>
            <Absenden bereit={bereit} />
          </div>
        </form>
      )}

      <div role="status" aria-live="polite" className={styles.status}>
        {fertig ? (
          <p ref={dank} tabIndex={-1} className={`${styles.message} ${styles.messageOk}`}>
            {MELDUNG_DANKE}
          </p>
        ) : state.message ? (
          <p className={`${styles.message} ${styles.messageError}`}>{state.message}</p>
        ) : null}
      </div>
    </section>
  )
}
