export type HostKind = "subdomain" | "custom-domain" | "bare-base-domain";

export interface HostLookup {
  /** Nur zur Information, nicht für die Auflösung. */
  kind: HostKind;
  /** Klein geschrieben, ohne Port; der Schlüssel für die Control Plane. */
  key: string;
  /** Nur bei `kind === "subdomain"`. */
  slug?: string;
}

export function normalizeHost(rawHost: string): string {
  return rawHost.trim().toLowerCase().split(":")[0];
}

/**
 * Plattform-Subdomain, eigene Domain oder die Basisdomain selbst (nie ein Mandant). Nur
 * für Log und Tests: welcher Host zu wem gehört, weiss die Control Plane.
 */
export function classifyHost(rawHost: string, baseDomain: string): HostLookup {
  const host = normalizeHost(rawHost);
  const base = normalizeHost(baseDomain);

  if (host === base) {
    return { kind: "bare-base-domain", key: host };
  }

  const suffix = `.${base}`;
  if (host.endsWith(suffix)) {
    return { kind: "subdomain", key: host, slug: host.slice(0, -suffix.length) };
  }

  return { kind: "custom-domain", key: host };
}
