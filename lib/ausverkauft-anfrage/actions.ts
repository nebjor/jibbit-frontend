"use server"

import { headers } from "next/headers"
import { getSdkForTenant, isBackendConfigured } from "@/lib/medusa"
import { besucherAdresse } from "@/lib/produktwunsch/validate"
import { getTenantContext } from "@/lib/tenant/context"
import { MELDUNG_DANKE, MELDUNG_FEHLER, meldungFuerStatus, type AnfrageState } from "./meldungen"

/** Meldet dem Laden das Interesse an einem ausverkauften Artikel. Prüfung und Mengenbremse liegen im Backend. */
export async function interesseMelden(produktId: string): Promise<AnfrageState> {
  try {
    const tenant = await getTenantContext()
    if (!isBackendConfigured(tenant)) return { ok: false, message: MELDUNG_FEHLER }

    const h = await headers()
    const adresse = besucherAdresse(h.get("x-real-ip"), h.get("x-forwarded-for"))

    await getSdkForTenant(tenant).client.fetch("/store/ausverkauft-anfrage", {
      method: "POST",
      body: { product_id: String(produktId) },
      headers: {
        // Antwort ist 204 ohne Inhalt; ohne diesen Header läse der Client JSON.
        accept: "text/plain",
        ...(adresse ? { "x-jibbit-client-ip": adresse } : {}),
      },
    })
    return { ok: true, message: MELDUNG_DANKE }
  } catch (err) {
    const status = (err as { status?: unknown })?.status
    return { ok: false, message: meldungFuerStatus(typeof status === "number" ? status : undefined) }
  }
}
