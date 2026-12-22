"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useFormStatus } from "react-dom"
import { SHOP } from "@/shop.config"
import { produktwunschSenden } from "@/lib/produktwunsch/actions"
import { WUNSCH_LEER, type WunschState } from "@/lib/produktwunsch/types"
import { EMAIL_MAX, MELDUNG_ERFOLG, MELDUNG_ZU_OFT, WUNSCH_MAX, darfSenden } from "@/lib/produktwunsch/validate"
import styles from "./ProduktWunsch.module.css"

/**
 * Schutz vor Missbrauch: ein für Menschen unsichtbares Feld (`website`) und ein Versand
 * pro Minute im Browser. Der Zähler dort ist nur Komfort, verbindlich ist das Limit im
 * Backend.
 */

const TITEL = "Fehlt etwas, was du suchst?"

const SPEICHER_KEY = `${SHOP.id}-produktwunsch-zeit`

function letzterVersand(): number | null {
  try {
    const v = window.localStorage.getItem(SPEICHER_KEY)
    return v ? Number(v) : null
  } catch {
    return null
  }
}

function versandMerken() {
  try {
    window.localStorage.setItem(SPEICHER_KEY, String(Date.now()))
  } catch {
  }
}

function Absenden() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" className={styles.submit} disabled={pending}>
      {pending ? "Einen Moment …" : "Absenden"}
    </button>
  )
}

interface Props {
  /** Falls die Liste eine Kategorie ist. */
  kategorie?: string
  /** Falls die Liste ein Suchergebnis ist. */
  suche?: string
}

export function ProduktWunsch({ kategorie, suche }: Props) {
  const [wunsch, setWunsch] = useState("")
  const [email, setEmail] = useState("")
  // Zeitpunkt für die Minutenbremse merken. Bei einem Fehler bleibt der Text stehen.
  const [state, formAction] = useActionState(async (prev: WunschState, formData: FormData) => {
    const ergebnis = await produktwunschSenden(prev, formData)
    if (ergebnis.ok === true) versandMerken()
    return ergebnis
  }, WUNSCH_LEER)
  const [zuOft, setZuOft] = useState(false)
  const [offen, setOffen] = useState(false)
  const urlRef = useRef<HTMLInputElement>(null)
  const emailFeld = useRef<HTMLInputElement>(null)
  const dank = useRef<HTMLParagraphElement>(null)

  const fertig = state.ok === true
  const fehler = state.fieldErrors ?? {}
  const meldung = zuOft ? MELDUNG_ZU_OFT : state.message

  // Fertig: Formular und Knopf sind weg, der Fokus geht auf den Dank statt ins Leere.
  useEffect(() => {
    if (!offen) return
    emailFeld.current?.focus()
    emailFeld.current?.form?.scrollIntoView({ block: "nearest" })
  }, [offen])
  useEffect(() => {
    if (fertig) dank.current?.focus()
  }, [fertig])

  return (
    <section className={styles.wunsch} aria-label={TITEL}>
      {!fertig && (
        <>
          <div className={styles.zeile}>
            <h2 className={styles.title}>{TITEL}</h2>
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={offen}
              aria-controls="produktwunsch-formular"
              onClick={() => setOffen(!offen)}
            >
              {offen ? "Schliessen" : "Schreib uns"}
            </button>
          </div>

          <div id="produktwunsch-formular" hidden={!offen}>
            <form
              className={styles.form}
              action={formAction}
              noValidate
              onSubmit={(e) => {
                if (!darfSenden(letzterVersand(), Date.now())) {
                  e.preventDefault()
                  setZuOft(true)
                  return
                }
                setZuOft(false)
                if (urlRef.current) urlRef.current.value = window.location.href
              }}
            >
              <p className={styles.text}>
                Sag uns, welches Produkt dir fehlt – wir schauen, ob wir es ins Sortiment nehmen.
              </p>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="produktwunsch-email">
                  E-Mail (optional, für eine Antwort)
                </label>
                <input
                  id="produktwunsch-email"
                  name="email"
                  type="email"
                  ref={emailFeld}
                  className={styles.input}
                  autoComplete="email"
                  inputMode="email"
                  maxLength={EMAIL_MAX}
                  aria-invalid={fehler.email ? true : undefined}
                  aria-describedby={fehler.email ? "produktwunsch-email-fehler" : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {fehler.email ? (
                  <p className={styles.fieldError} id="produktwunsch-email-fehler">
                    {fehler.email}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="produktwunsch-wunsch">
                  Nachricht
                </label>
                <textarea
                  id="produktwunsch-wunsch"
                  name="wunsch"
                  className={styles.input}
                  rows={3}
                  maxLength={WUNSCH_MAX}
                  required
                  aria-required="true"
                  aria-invalid={fehler.wunsch ? true : undefined}
                  aria-describedby={fehler.wunsch ? "produktwunsch-wunsch-fehler" : undefined}
                  value={wunsch}
                  onChange={(e) => setWunsch(e.target.value)}
                />
                {fehler.wunsch ? (
                  <p className={styles.fieldError} id="produktwunsch-wunsch-fehler">
                    {fehler.wunsch}
                  </p>
                ) : null}
              </div>

              <div className={styles.honig} aria-hidden="true">
                <label htmlFor="produktwunsch-website">Website</label>
                <input id="produktwunsch-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>

              <input type="hidden" name="kategorie" value={kategorie ?? ""} />
              <input type="hidden" name="suche" value={suche ?? ""} />
              <input type="hidden" name="url" defaultValue="" ref={urlRef} />

              <div className={styles.actions}>
                <Absenden />
              </div>
            </form>
          </div>
        </>
      )}

      <div role="status" aria-live="polite" className={styles.status}>
        {fertig ? (
          <p ref={dank} tabIndex={-1} className={`${styles.message} ${styles.messageOk}`}>
            {MELDUNG_ERFOLG}
          </p>
        ) : offen && meldung ? (
          <p className={`${styles.message} ${styles.messageError}`}>{meldung}</p>
        ) : null}
      </div>
    </section>
  )
}
