import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { TENANT_CONFIG_HEADER } from "@/lib/tenant/constants";
import { encodeTenantHeader } from "@/lib/tenant/header-codec";
import { resolveTenantForHost } from "@/lib/tenant/resolve-tenant";
import { classifyHost } from "@/lib/tenant/resolve-host";
import {
  applyIndexingHeader,
  isTenantlessAssetPath,
} from "@/lib/seo/indexing";
import { categoryRedirectLocation, legacyAnswer } from "@/lib/seo/legacy-redirects";
import { canonicalHostRedirect } from "@/lib/seo/canonical-path";

/**
 * Bestimmt den Mandanten aus dem `Host`, vor jedem Datenabruf. Ein unbekannter Host
 * bekommt 404, nie einen Ersatz-Mandanten: ein falscher DNS-Eintrag darf keinen fremden
 * Shop zeigen.
 * Setzt ausserdem den Noindex-Header (lib/seo/indexing.ts). In `headers()` der
 * next.config.ts fröre der Build ihn ein.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // Ohne Mandant, nur für den Noindex-Header; siehe Matcher unten.
  if (isTenantlessAssetPath(request.nextUrl.pathname)) {
    const passthrough = NextResponse.next();
    applyIndexingHeader(passthrough.headers);
    return passthrough;
  }

  const rawHost = request.headers.get("host") ?? "";

  // Auch der Bildproxy benutzt diese Auflösung.
  const tenant = await resolveTenantForHost(rawHost, {
    waitUntil: (p) => event.waitUntil(p),
  });

  if (!tenant) {
    // Nur fürs Log: eigene Subdomain oder fremde Domain unbekannt?
    if (process.env.BASE_DOMAIN) {
      const { kind } = classifyHost(rawHost, process.env.BASE_DOMAIN);
      console.warn(`[tenant] 404: unresolvable host "${rawHost}" (${kind})`);
    }
    return new NextResponse("Not Found", {
      status: 404,
      headers: applyIndexingHeader(
        new Headers({ "content-type": "text/plain; charset=utf-8" }),
      ),
    });
  }

  const { domain } = tenant.theme;
  const { pathname, search } = request.nextUrl;
  // In einem Sprung und absolut auf die Hauptdomain, auch von www. aus.
  const legacy = legacyAnswer(domain, pathname, search);
  if (legacy?.kind === "redirect") {
    // Nicht request.nextUrl als Basis: hinter nginx trägt sie die interne Adresse.
    return NextResponse.redirect(new URL(legacy.location, `https://${domain}`), 301);
  }
  if (legacy?.kind === "gone") {
    return new NextResponse("Gone", {
      status: 410,
      headers: applyIndexingHeader(
        new Headers({ "content-type": "text/plain; charset=utf-8" }),
      ),
    });
  }

  const kategorie = categoryRedirectLocation(pathname, search);
  if (kategorie) {
    return NextResponse.redirect(new URL(kategorie, `https://${domain}`), 301);
  }

  const canonical = canonicalHostRedirect(tenant.host, domain, pathname);
  if (canonical) {
    return NextResponse.redirect(new URL(canonical + search, `https://${domain}`), 301);
  }

  const requestHeaders = new Headers(request.headers);
  // Ein Client könnte den Header selbst mitschicken und so einen anderen Mandanten
  // vortäuschen.
  requestHeaders.delete(TENANT_CONFIG_HEADER);
  requestHeaders.set(TENANT_CONFIG_HEADER, encodeTenantHeader(tenant));

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applyIndexingHeader(response.headers);
  return response;
}

export const config = {
  matcher: [
    // Sitemap und robots.txt laufen mit durch, sie hängen am Mandanten.
    // `healthz` nicht: der Container fragt 127.0.0.1, das kein Mandant ist.
    // `media` nicht: `next/image` ruft den Handler für relative Pfade ohne HTTP und ohne
    // jeden Header auf (next/dist/server/image-optimizer.js), also ohne Host. Jedes Bild
    // wäre ein 404. Die Route nimmt ihren Mandanten deshalb aus dem Pfad.
    // `loader/` nicht: die Fehlerseite braucht diese Bilder auch bei unbekanntem Host.
    "/((?!_next/static|_next/image|favicon.ico|healthz|media/|loader/).*)",

    // Nur für den Noindex-Header, ohne Mandant (`isTenantlessAssetPath`). Matcher müssen
    // Konstanten sein, der Schalter kann hier nicht stehen.
    "/_next/image",
    "/media/:path*",
    "/loader/:path*",
  ],
};
