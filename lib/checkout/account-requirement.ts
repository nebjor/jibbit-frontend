/**
 * Einziger Schalter für die Kontopflicht. Kasse, Anmeldetexte und Datenschutzerklärung
 * fragen alle hier nach.
 * `CHECKOUT_REQUIRE_ACCOUNT=false` erlaubt Gastbestellungen (auch 0/1, off/on, nein/ja).
 * Ein Neustart genügt.
 */

/** Gilt, wenn CHECKOUT_REQUIRE_ACCOUNT nicht (verwertbar) gesetzt ist. */
export const REQUIRE_ACCOUNT_DEFAULT = true

const OFF = new Set(["0", "false", "off", "nein", "no"])
const ON = new Set(["1", "true", "on", "ja", "yes"])

export function requiresAccount(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const raw = env.CHECKOUT_REQUIRE_ACCOUNT?.trim().toLowerCase()
  if (raw && OFF.has(raw)) return false
  if (raw && ON.has(raw)) return true
  return REQUIRE_ACCOUNT_DEFAULT
}
