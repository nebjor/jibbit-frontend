/** Rückgabe der Server Action «Nachbestellung anfragen». */
export interface AnfrageState {
  /** `null` = noch nichts abgeschickt. */
  ok: boolean | null
  message?: string
  /** Feldname -> Meldung. */
  fieldErrors?: Record<string, string>
}

export const ANFRAGE_LEER: AnfrageState = { ok: null }
