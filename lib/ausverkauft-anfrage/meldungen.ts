export interface AnfrageState {
  /** `null` = noch nicht geklickt. */
  ok: boolean | null
  message?: string
}

export const ANFRAGE_LEER: AnfrageState = { ok: null }

export const MELDUNG_DANKE = "Danke, wir sind informiert und kümmern uns um Nachschub"
export const MELDUNG_ZU_VIELE = "Gerade sind zu viele Anfragen eingegangen. Bitte versuche es später noch einmal."
export const MELDUNG_WIEDER_DA = "Dieser Artikel ist gerade wieder verfügbar. Lade die Seite neu, um ihn zu bestellen."
export const MELDUNG_NEU_LADEN = "Die Seite ist nicht mehr aktuell. Bitte lade sie neu und versuche es noch einmal."
export const MELDUNG_FEHLER = "Das hat leider nicht geklappt. Bitte versuche es später noch einmal."

export function meldungFuerStatus(status: number | undefined): string {
  switch (status) {
    case 429:
      return MELDUNG_ZU_VIELE
    case 409:
      return MELDUNG_WIEDER_DA
    case 400:
    case 404:
      return MELDUNG_NEU_LADEN
    default:
      return MELDUNG_FEHLER
  }
}
