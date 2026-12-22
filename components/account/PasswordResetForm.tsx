"use client"

import { useActionState } from "react"
import { passwortNeuSetzen } from "@/lib/auth/actions"
import { IDLE_FORM_STATE } from "@/lib/auth/types"
import { PASSWORT_MIN_LAENGE } from "@/lib/auth/messages"
import { Field, FormMessage, SubmitButton } from "./FormParts"
import styles from "./account.module.css"

/**
 * Das Token steht im Formular statt in einer `bind`-Closure. Dass es in der Adresse
 * landet, gibt Medusa vor; es gilt 15 Minuten.
 */
export function PasswordResetForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(passwortNeuSetzen, IDLE_FORM_STATE)

  return (
    <form className={styles.form} action={formAction}>
      <FormMessage state={state} />

      <input type="hidden" name="token" value={token} />

      <Field
        name="password"
        label="Neues Passwort"
        type="password"
        required
        autoComplete="new-password"
        minLength={PASSWORT_MIN_LAENGE}
        hint={`Mindestens ${PASSWORT_MIN_LAENGE} Zeichen.`}
        error={state.fieldErrors?.password}
      />
      <Field
        name="password_repeat"
        label="Neues Passwort wiederholen"
        type="password"
        required
        autoComplete="new-password"
        minLength={PASSWORT_MIN_LAENGE}
        error={state.fieldErrors?.password_repeat}
      />

      <div className={styles.actions}>
        <SubmitButton>Passwort speichern</SubmitButton>
      </div>
    </form>
  )
}
