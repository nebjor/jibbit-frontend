import "server-only"

import { cookies } from "next/headers"
import { isUsableSessionToken, secondsUntilExpiry } from "./jwt"

/**
 * Die Sitzung liegt in einem httpOnly-Cookie. Medusas SDK legte das Token in
 * `localStorage`, wo jedes Skript es lesen kann.
 * Absichtlich ohne `domain`: mit `.jibbit.app` bekäme jeder Mandant die Sitzungen aller
 * anderen.
 */

export const SESSION_COOKIE = "jb_session"

/** Lokal nicht: unter http://localhost verwirft der Browser Secure-Cookies. */
const secureCookies = process.env.NODE_ENV === "production"

/**
 * `lax`: bei `strict` wäre man nach dem Klick aus der Bestell-E-Mail abgemeldet. Fremde
 * POSTs tragen das Cookie trotzdem nicht, und Next prüft bei Server Actions zusätzlich
 * `Origin`.
 */
const SAME_SITE = "lax" as const

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  if (!isUsableSessionToken(token)) return null
  return token
}

/** Nur in Server Actions und Route Handlern. */
export async function writeSessionToken(token: string): Promise<void> {
  const store = await cookies()
  // So lange wie das Token, sonst sähe der Shop eine Sitzung, die das Backend ablehnt.
  const maxAge = secondsUntilExpiry(token)

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: SAME_SITE,
    path: "/",
    // Kein `domain`, siehe oben.
    ...(maxAge !== null ? { maxAge } : {}),
  })
}

export async function clearSession(): Promise<void> {
  const store = await cookies()
  // Mit denselben Attributen überschreiben; `delete` allein räumt nicht sicher ab.
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: secureCookies,
    sameSite: SAME_SITE,
    path: "/",
    maxAge: 0,
  })
}

/**
 * ⚠️ Immer je Aufruf übergeben, nie am SDK-Client hinterlegen (auch nicht über
 * `sdk.auth.login()`): alle gleichzeitigen Anfragen teilen ihn.
 */
export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` }
}
