/**
 * Liest Medusas Token, OHNE die Signatur zu prüfen. Das ist Absicht: `JWT_SECRET` gehört
 * nicht in den Shop, und das Backend prüft jeden Aufruf. Gebraucht wird nur das
 * Ablaufdatum; ein gefälschtes `exp` verlängert nur ein Cookie, das das Backend ablehnt.
 */

export interface MedusaAuthClaims {
  exp?: number
  iat?: number
  /** Leer, wenn die Identität an kein Kundenkonto hängt. */
  actor_id?: string
  actor_type?: string
  auth_identity_id?: string
}

/**
 * `null` bei allem, was kein JWT ist: ein kaputtes Cookie heisst «abgemeldet», nicht
 * Renderfehler.
 */
export function decodeJwtClaims(token: string | undefined | null): MedusaAuthClaims | null {
  if (!token) return null
  const parts = token.split(".")
  if (parts.length !== 3) return null

  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf-8")
    const parsed: unknown = JSON.parse(json)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    return parsed as MedusaAuthClaims
  } catch {
    return null
  }
}

export function getTokenExpiryMs(token: string | undefined | null): number | null {
  const claims = decodeJwtClaims(token)
  const exp = claims?.exp
  if (typeof exp !== "number" || !Number.isFinite(exp) || exp <= 0) return null
  return exp * 1000
}

/** Nie negativ; `null` ohne verwertbares `exp`. */
export function secondsUntilExpiry(
  token: string | undefined | null,
  nowMs: number = Date.now(),
): number | null {
  const expMs = getTokenExpiryMs(token)
  if (expMs === null) return null
  return Math.max(0, Math.floor((expMs - nowMs) / 1000))
}

/**
 * Taugt das Token als Sitzung? Braucht `exp` in der Zukunft und `actor_id`. Ohne
 * `actor_id` hängt die Identität an keinem Kundenkonto (unvollständiger Import), und
 * jeder Kontoaufruf endete mit 401.
 */
export function isUsableSessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now(),
): boolean {
  const claims = decodeJwtClaims(token)
  if (!claims) return false
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) return false
  if (claims.exp * 1000 <= nowMs) return false
  if (typeof claims.actor_id !== "string" || claims.actor_id.length === 0) return false
  return true
}
