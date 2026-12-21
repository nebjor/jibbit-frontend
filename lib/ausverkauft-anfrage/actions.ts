"use server"

import { headers } from "next/headers"
import { bearer, readSessionToken } from "@/lib/auth/session"
import { getSdkForTenant, isBackendConfigured } from "@/lib/medusa"
import { besucherAdresse } from "@/lib/produktwunsch/validate"
import { getTenantContext } from "@/lib/tenant/context"
import { MELDUNG_DANKE, MELDUNG_FEHLER, meldungFuerStatus, pruefeAnfrage } from "./validate"
import type { AnfrageState } from "./types"

/**
 * Server Action «Unverbindlich bestellen» auf der Produktseite eines
 * ausverkauften Artikels.
 *
 * Angemeldet: das Sitzungstoken (httpOnly-Cookie) geht als Bearer mit, und
 * das Backend nimmt die E-Mail-Adresse aus dem Konto — eine Adresse aus dem
 * Formular wird dann gar nicht erst weitergereicht. Gast: die Adresse aus dem
 * Formular ist Pflicht.
 *
 * Wie beim Produktwunsch: serverseitiger Medusa-Client mit Publishable Key,
 * die Adresse des Besuchers im Header fürs Rate-Limit. Die E-Mail-Adresse
 * steht nie im Log: dieses Modul enthält deshalb kein `console.*`.
 */

function feld(formData: FormData, name: string): string {
  const v = formData.get(name)
  return typeof v === "string" ? v : ""
}

export async function ausverkauftAnfrageSenden(_prev: AnfrageState, formData: FormData): Promise<AnfrageState> {
  const token = await readSessionToken()

  const pruefung = pruefeAnfrage(
    {
      produktId: feld(formData, "produktId"),
      varianteId: feld(formData, "varianteId"),
      menge: feld(formData, "menge"),
      email: feld(formData, "email"),
      website: feld(formData, "website"),
    },
    { angemeldet: Boolean(token) }
  )

  if (pruefung.art === "spam") return { ok: true, message: MELDUNG_DANKE }
  if (pruefung.art === "ungueltig") {
    const { produkt, ...fieldErrors } = pruefung.fieldErrors
    return { ok: false, fieldErrors, ...(produkt ? { message: produkt } : {}) }
  }

  try {
    const tenant = await getTenantContext()
    if (!isBackendConfigured(tenant)) return { ok: false, message: MELDUNG_FEHLER }

    const h = await headers()
    const adresse = besucherAdresse(h.get("x-real-ip"), h.get("x-forwarded-for"))

    await getSdkForTenant(tenant).client.fetch("/store/ausverkauft-anfrage", {
      method: "POST",
      body: pruefung.payload,
      headers: {
        // Antwort ist 204 ohne Inhalt; ohne diesen Header läse der Client JSON.
        accept: "text/plain",
        ...(adresse ? { "x-jibbit-client-ip": adresse } : {}),
        // Pro Aufruf, nie am geteilten Client hinterlegt (lib/auth/session.ts).
        ...(token ? bearer(token) : {}),
      },
    })
    return { ok: true, message: MELDUNG_DANKE }
  } catch (err) {
    const status = (err as { status?: unknown })?.status
    return { ok: false, message: meldungFuerStatus(typeof status === "number" ? status : undefined) }
  }
}
