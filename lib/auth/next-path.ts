/**
 * Prüft `next` gegen offene Weiterleitungen (Phishing-Links, die auf der Shop-Domain
 * beginnen). Browser machen aus `/\boese.example` ein `//boese.example`; eine Prüfung
 * nur auf `//` übersieht das.
 */

export function isSafeNextPath(raw: string | undefined | null): raw is string {
  if (!raw) return false
  return raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")
}

export function safeNextPath(
  raw: string | undefined | null,
  fallback: string,
): string {
  return isSafeNextPath(raw) ? raw : fallback
}
