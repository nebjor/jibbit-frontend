"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import type Medusa from "@medusajs/js-sdk"
import { getSdkForTenant, isBackendConfigured } from "@/lib/medusa"
import { getTenantContext } from "@/lib/tenant/context"
import {
  ADRESSE_GELOESCHT,
  ADRESSE_GESPEICHERT,
  ANMELDUNG_FEHLGESCHLAGEN,
  BACKEND_NICHT_ERREICHBAR,
  EMAIL_UNGUELTIG,
  KONTO_BESTEHT_BEREITS,
  NICHT_ANGEMELDET,
  PASSWORT_MIN_LAENGE,
  PASSWORT_RESET_ANGEFORDERT,
  PASSWORT_ZU_KURZ,
  PASSWOERTER_UNGLEICH,
  PROFIL_GESPEICHERT,
  REGISTRIERUNG_FEHLGESCHLAGEN,
  RESET_LINK_ABGELAUFEN,
  RESET_LINK_FEHLT,
} from "./messages"
import { safeNextPath } from "./next-path"
import { bearer, clearSession, readSessionToken, writeSessionToken } from "./session"
import type { FormState } from "./types"

/**
 * Server Actions für Registrierung, Anmeldung, Passwort und Kontodaten.
 * Anmeldung und «Passwort vergessen» dürfen NICHT verraten, ob es zu einer Adresse ein
 * Konto gibt. Auch ein anders beantworteter Netzwerkfehler wäre so ein Hinweis;
 * lib/auth/actions.test.ts vergleicht die Zweige.
 * Nie ins Log: Passwörter, Tokens, E-Mail-Adressen. Darum steht hier kein `console.*`.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function statusOf(err: unknown): number | undefined {
  const status = (err as { status?: unknown })?.status
  return typeof status === "number" ? status : undefined
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value.trim() : ""
}

async function sdkOrNull(): Promise<Medusa | null> {
  const tenant = await getTenantContext()
  if (!isBackendConfigured(tenant)) return null
  return getSdkForTenant(tenant)
}

/**
 * Medusa trennt Identität und Kundenkonto: 1. Identität anlegen (Token ohne `actor_id`),
 * 2. Kundenkonto damit verknüpfen, 3. Token erneuern. Ohne Schritt 3 sähe die Anmeldung
 * erfolgreich aus, und jeder Kontoaufruf liefe auf 401.
 */
export async function registrieren(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = field(formData, "email").toLowerCase()
  const password = String(formData.get("password") ?? "")
  const passwordRepeat = String(formData.get("password_repeat") ?? "")
  const firstName = field(formData, "first_name")
  const lastName = field(formData, "last_name")
  const next = safeNextPath(field(formData, "next"), "/konto")

  const fieldErrors: Record<string, string> = {}
  if (!EMAIL_RE.test(email)) fieldErrors.email = EMAIL_UNGUELTIG
  if (password.length < PASSWORT_MIN_LAENGE) fieldErrors.password = PASSWORT_ZU_KURZ
  if (password !== passwordRepeat) fieldErrors.password_repeat = PASSWOERTER_UNGLEICH
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  let token: string
  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

    const registration = await sdk.client.fetch<{ token?: string }>(
      "/auth/customer/emailpass/register",
      { method: "POST", body: { email, password } },
    )
    if (!registration?.token) return { ok: false, message: REGISTRIERUNG_FEHLGESCHLAGEN }

    await sdk.client.fetch("/store/customers", {
      method: "POST",
      body: {
        email,
        ...(firstName ? { first_name: firstName } : {}),
        ...(lastName ? { last_name: lastName } : {}),
      },
      headers: bearer(registration.token),
    })

    const refreshed = await sdk.client.fetch<{ token?: string }>("/auth/token/refresh", {
      method: "POST",
      headers: bearer(registration.token),
    })
    if (!refreshed?.token) return { ok: false, message: REGISTRIERUNG_FEHLGESCHLAGEN }
    token = refreshed.token
  } catch (err) {
    // 401 heisst hier: Adresse schon vergeben. Ohne E-Mail-Bestätigung lässt sich das
    // nicht verbergen; die Meldung führt darum zur Anmeldung.
    if (statusOf(err) === 401) return { ok: false, message: KONTO_BESTEHT_BEREITS }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  await writeSessionToken(token)
  // Ausserhalb des try: `redirect` wirft, ein catch würde es verschlucken.
  redirect(next)
}

export async function anmelden(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = field(formData, "email").toLowerCase()
  const password = String(formData.get("password") ?? "")
  const next = safeNextPath(field(formData, "next"), "/konto")

  if (!email || !password) {
    return { ok: false, message: ANMELDUNG_FEHLGESCHLAGEN }
  }

  let token: string
  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

    // Nicht `sdk.auth.login()`: das legt das Token im gemeinsam genutzten Client ab
    // (lib/auth/session.ts).
    const result = await sdk.client.fetch<{ token?: string }>(
      "/auth/customer/emailpass",
      { method: "POST", body: { email, password } },
    )
    if (!result?.token) return { ok: false, message: ANMELDUNG_FEHLGESCHLAGEN }
    token = result.token
  } catch (err) {
    // Medusa unterscheidet unbekannte Adresse und falsches Passwort nicht, wir auch
    // nicht.
    if (statusOf(err) === 401) return { ok: false, message: ANMELDUNG_FEHLGESCHLAGEN }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  await writeSessionToken(token)
  redirect(next)
}

/**
 * Wirft nur das Cookie weg. Das Token selbst bleibt bis zum Ablauf gültig; ein echter
 * Widerruf bräuchte eine Sperrliste im Backend.
 */
export async function abmelden(): Promise<void> {
  await clearSession()
  redirect("/")
}

/**
 * Antwortet IMMER gleich. Wer hier einen Fehlerfall gesondert beantwortet, verrät,
 * welche Konten es gibt.
 */
export async function passwortResetAnfordern(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = field(formData, "email").toLowerCase()

  // Darf abweichen: sie beurteilt die Eingabe, nicht das Konto.
  if (!EMAIL_RE.test(email)) {
    return { ok: false, fieldErrors: { email: EMAIL_UNGUELTIG } }
  }

  try {
    const sdk = await sdkOrNull()
    if (sdk) {
      await sdk.client.fetch("/auth/customer/emailpass/reset-password", {
        method: "POST",
        body: { identifier: email },
        // Die Route antwortet mit «Created»; ohne diesen Header liest der Client das als
        // JSON.
        headers: { accept: "text/plain" },
      })
    }
  } catch {
    // Absichtlich verschluckt und nicht geloggt: ein Fehlschlag darf sich nicht vom
    // Erfolg unterscheiden.
  }

  return { ok: true, message: PASSWORT_RESET_ANGEFORDERT }
}

export async function passwortNeuSetzen(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "")
  const password = String(formData.get("password") ?? "")
  const passwordRepeat = String(formData.get("password_repeat") ?? "")

  if (!token) return { ok: false, message: RESET_LINK_FEHLT }

  const fieldErrors: Record<string, string> = {}
  if (password.length < PASSWORT_MIN_LAENGE) fieldErrors.password = PASSWORT_ZU_KURZ
  if (password !== passwordRepeat) fieldErrors.password_repeat = PASSWOERTER_UNGLEICH
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

    await sdk.client.fetch("/auth/customer/emailpass/update", {
      method: "POST",
      body: { password },
      headers: bearer(token),
    })
  } catch (err) {
    // Token abgelaufen (15 Minuten), manipuliert oder ohne Identität.
    if (statusOf(err) === 401) return { ok: false, message: RESET_LINK_ABGELAUFEN }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  // Keine automatische Anmeldung: ein Link aus einem Postfach soll keine Sitzung
  // erzeugen.
  redirect("/konto/anmelden?gesetzt=1")
}

/**
 * Führt über dieselbe E-Mail wie «Passwort vergessen»: Medusas Update-Route verlangt ein
 * Token mit `entity_id`, das die Sitzung nicht hat. Zugleich ein zweites Merkmal, falls
 * jemand an einem offenen Laptop sitzt.
 */
export async function passwortAendernAnfordern(): Promise<FormState> {
  const token = await readSessionToken()
  if (!token) return { ok: false, message: NICHT_ANGEMELDET }

  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

    const { customer } = await sdk.store.customer.retrieve(
      { fields: "email" },
      bearer(token),
    )
    if (!customer?.email) return { ok: false, message: NICHT_ANGEMELDET }

    await sdk.client.fetch("/auth/customer/emailpass/reset-password", {
      method: "POST",
      body: { identifier: customer.email },
      headers: { accept: "text/plain" },
    })
  } catch {
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  return { ok: true, message: PASSWORT_RESET_ANGEFORDERT }
}

export async function profilSpeichern(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = await readSessionToken()
  if (!token) return { ok: false, message: NICHT_ANGEMELDET }

  // Die E-Mail ist nicht änderbar: sie ist die `entity_id` der Anmeldung. Nur am Kunden
  // geändert, ginge die Anmeldung mit der alten und der Reset-Link an die neue Adresse.
  const body = {
    first_name: field(formData, "first_name") || null,
    last_name: field(formData, "last_name") || null,
    phone: field(formData, "phone") || null,
    company_name: field(formData, "company_name") || null,
  }

  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
    await sdk.store.customer.update(body, {}, bearer(token))
  } catch (err) {
    if (statusOf(err) === 401) return { ok: false, message: NICHT_ANGEMELDET }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  revalidatePath("/konto/profil")
  revalidatePath("/konto")
  return { ok: true, message: PROFIL_GESPEICHERT }
}

/**
 * PLZ und Ort sind Pflicht, das Backend prüft sie selbst und antwortet sonst auf
 * Englisch mit 400.
 */
export async function adresseSpeichern(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = await readSessionToken()
  if (!token) return { ok: false, message: NICHT_ANGEMELDET }

  const addressId = field(formData, "address_id")
  const postalCode = field(formData, "postal_code")
  const city = field(formData, "city")
  const address1 = field(formData, "address_1")

  const fieldErrors: Record<string, string> = {}
  if (address1.length < 2) fieldErrors.address_1 = "Bitte gib Strasse und Nummer an."
  if (postalCode.length < 4) fieldErrors.postal_code = "Bitte gib eine gültige Postleitzahl an."
  if (!city) fieldErrors.city = "Bitte gib den Ort an."
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  const body = {
    address_name: field(formData, "address_name") || undefined,
    first_name: field(formData, "first_name") || undefined,
    last_name: field(formData, "last_name") || undefined,
    company: field(formData, "company") || undefined,
    address_1: address1,
    address_2: field(formData, "address_2") || undefined,
    postal_code: postalCode,
    city,
    // Trotz <select> prüfen: ein Formularfeld ist nur eine Behauptung des Browsers.
    country_code: ["ch", "li"].includes(field(formData, "country_code").toLowerCase())
      ? field(formData, "country_code").toLowerCase()
      : "ch",
    phone: field(formData, "phone") || undefined,
    is_default_shipping: formData.get("is_default_shipping") === "on",
    is_default_billing: formData.get("is_default_billing") === "on",
  }

  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

    if (addressId) {
      await sdk.store.customer.updateAddress(addressId, body, {}, bearer(token))
    } else {
      await sdk.store.customer.createAddress(body, {}, bearer(token))
    }
  } catch (err) {
    if (statusOf(err) === 401) return { ok: false, message: NICHT_ANGEMELDET }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  revalidatePath("/konto/adressen")
  return { ok: true, message: ADRESSE_GESPEICHERT }
}

export async function adresseLoeschen(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = await readSessionToken()
  if (!token) return { ok: false, message: NICHT_ANGEMELDET }

  const addressId = field(formData, "address_id")
  if (!addressId) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }

  try {
    const sdk = await sdkOrNull()
    if (!sdk) return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
    // Das Backend prüft, ob die Adresse zum Konto gehört.
    await sdk.store.customer.deleteAddress(addressId, bearer(token))
  } catch (err) {
    if (statusOf(err) === 401) return { ok: false, message: NICHT_ANGEMELDET }
    return { ok: false, message: BACKEND_NICHT_ERREICHBAR }
  }

  revalidatePath("/konto/adressen")
  return { ok: true, message: ADRESSE_GELOESCHT }
}
