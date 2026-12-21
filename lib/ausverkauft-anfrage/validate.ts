/**
 * Anfrage für einen ausverkauften Artikel («Nachbestellung anfragen»):
 * Eingaben prüfen und für das Backend aufbereiten.
 *
 * Reine Funktionen ohne Next- und Browserbezug, damit sie sich einzeln
 * testen lassen. Dieselben Grenzen gelten im Backend
 * (`POST /store/ausverkauft-anfrage`); dort zählen sie, hier sparen sie nur
 * den Umweg.
 */

export const MENGE_MIN = 1
/** Mehrere 30er-Kartons — jede realistische Ladenmenge (Begründung im Backend-Schema). */
export const MENGE_MAX = 100
export const EMAIL_MAX = 254

export const HINWEIS_UNVERBINDLICH =
  "Unverbindlich – du bezahlst jetzt nichts. Wir melden uns, sobald wir nachbestellen."
export const MELDUNG_DANKE = "Danke für deine Nachricht – wir melden uns bei dir!"
export const MELDUNG_EMAIL_FEHLT = "Bitte gib deine E-Mail-Adresse an, damit wir dir antworten können."
export const MELDUNG_EMAIL_UNGUELTIG = "Diese E-Mail-Adresse sieht nicht richtig aus."
export const MELDUNG_MENGE = `Bitte gib eine Menge von ${MENGE_MIN} bis ${MENGE_MAX} an.`
export const MELDUNG_VARIANTE = "Bitte wähle eine Variante."
export const MELDUNG_ZU_VIELE = "Gerade sind zu viele Anfragen eingegangen. Bitte versuche es später noch einmal."
export const MELDUNG_WIEDER_DA = "Dieser Artikel ist gerade wieder verfügbar. Lade die Seite neu, um ihn zu bestellen."
export const MELDUNG_NEU_LADEN = "Die Seite ist nicht mehr aktuell. Bitte lade sie neu und versuche es noch einmal."
export const MELDUNG_ANMELDUNG = "Deine Anmeldung ist abgelaufen. Bitte melde dich neu an."
export const MELDUNG_FEHLER = "Das hat leider nicht geklappt. Bitte versuche es später noch einmal."

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PRODUKT_ID_RE = /^prod_[A-Za-z0-9]{1,64}$/
const VARIANTE_ID_RE = /^variant_[A-Za-z0-9]{1,64}$/

/** Ist das eine brauchbare E-Mail-Adresse? Schaltet im Browser den Knopf frei. */
export function emailGueltig(value: string): boolean {
  const s = value.trim()
  return s.length > 0 && s.length <= EMAIL_MAX && EMAIL_RE.test(s)
}

/** Menge aus dem Eingabefeld: ganze Zahl im erlaubten Bereich, sonst `null`. */
export function mengeAusEingabe(value: unknown): number | null {
  const s = typeof value === "string" ? value.trim() : ""
  if (!/^\d{1,4}$/.test(s)) return null
  const n = Number(s)
  return n >= MENGE_MIN && n <= MENGE_MAX ? n : null
}

/** Nur Ziffern im Mengenfeld; die Prüfung des Bereichs macht `mengeAusEingabe`. */
export function mengeEingabe(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 3)
}

export interface AnfragePayload {
  product_id: string
  variant_id: string
  menge: number
  /** Nur für Gäste. Angemeldet nimmt das Backend die Adresse aus dem Konto. */
  email?: string
}

export type AnfragePruefung =
  | { art: "ok"; payload: AnfragePayload }
  /** Honigtopf gefüllt: so tun, als wäre alles gut, und nichts senden. */
  | { art: "spam" }
  /** Feldname -> Meldung; `produkt` heisst: die Seite selbst ist kaputt. */
  | { art: "ungueltig"; fieldErrors: Record<string, string> }

export interface AnfrageRoh {
  produktId?: unknown
  varianteId?: unknown
  menge?: unknown
  email?: unknown
  /** Honigtopf-Feld; Menschen sehen es nicht und lassen es leer. */
  website?: unknown
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export function pruefeAnfrage(roh: AnfrageRoh, { angemeldet }: { angemeldet: boolean }): AnfragePruefung {
  if (typeof roh.website === "string" && roh.website.trim() !== "") return { art: "spam" }

  const fieldErrors: Record<string, string> = {}

  const produktId = text(roh.produktId)
  if (!PRODUKT_ID_RE.test(produktId)) fieldErrors.produkt = MELDUNG_NEU_LADEN

  const varianteId = text(roh.varianteId)
  if (!VARIANTE_ID_RE.test(varianteId)) fieldErrors.variante = MELDUNG_VARIANTE

  const menge = mengeAusEingabe(roh.menge)
  if (menge === null) fieldErrors.menge = MELDUNG_MENGE

  // Angemeldet zählt die Adresse aus dem Konto — ein Feld gibt es dann nicht,
  // und was trotzdem mitkommt, wird verworfen.
  const email = angemeldet ? "" : text(roh.email)
  if (!angemeldet) {
    if (!email) fieldErrors.email = MELDUNG_EMAIL_FEHLT
    else if (!emailGueltig(email)) fieldErrors.email = MELDUNG_EMAIL_UNGUELTIG
  }

  if (Object.keys(fieldErrors).length) return { art: "ungueltig", fieldErrors }

  return {
    art: "ok",
    payload: {
      product_id: produktId,
      variant_id: varianteId,
      menge: menge as number,
      ...(email ? { email } : {}),
    },
  }
}

/** Backend-Status -> Meldung für Besucher. */
export function meldungFuerStatus(status: number | undefined): string {
  switch (status) {
    case 429:
      return MELDUNG_ZU_VIELE
    case 409:
      return MELDUNG_WIEDER_DA
    case 400:
    case 404:
      return MELDUNG_NEU_LADEN
    case 401:
      return MELDUNG_ANMELDUNG
    default:
      return MELDUNG_FEHLER
  }
}
