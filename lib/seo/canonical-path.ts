/**
 * Eine Schreibweise je Produktadresse: Google unterscheidet Gross und Klein,
 * Medusa-Handles sind immer klein. Nur für /products/, denn /media/<key> und Tokens in
 * Konto-Links hängen an der Schreibweise.
 */

const PRODUCT_PREFIX = "/products/";

/** Die klein geschriebene Produktadresse, oder `null`, wenn nichts zu tun ist. */
export function lowercaseProductPath(pathname: string): string | null {
  if (!pathname.startsWith(PRODUCT_PREFIX)) return null;
  const lower = pathname.toLowerCase();
  return lower === pathname ? null : lower;
}

/**
 * Nur genau `www.` + Domain: ein Mandant, dessen Host sonst von seiner Domain abweicht
 * (Plattform-Subdomain), bleibt unberührt.
 */
export function isWwwAlias(host: string, domain: string): boolean {
  return host.toLowerCase() === `www.${domain.toLowerCase()}`;
}

/** Umleitungsziel wegen Host, Schreibweise oder beidem in einem Sprung, sonst `null`. */
export function canonicalHostRedirect(
  host: string,
  domain: string,
  pathname: string,
): string | null {
  const lowercased = lowercaseProductPath(pathname);
  if (lowercased) return lowercased;
  return isWwwAlias(host, domain) ? pathname : null;
}
