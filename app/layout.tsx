import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { CartDrawer } from "@/components/CartDrawer";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ConsentGate } from "@/components/consent/ConsentGate";
import { AnalyticsGate } from "@/components/analytics/AnalyticsGate";
import { GoogleKundenrezensionenBadge } from "@/components/GoogleKundenrezensionenBadge";
import { STORE, FEATURES } from "@/lib/config";
import { SHOP } from "@/shop.config";
import { themeCss } from "@/lib/theme";
import { getTenantContext } from "@/lib/tenant/context";
import { readCartState } from "@/lib/cart/server";
import { readConsentCookies } from "@/lib/consent/server";
import { getAnalyticsRuntimeConfig } from "@/lib/analytics/server";
import {
  getKundenrezensionenMerchantId,
  isKundenrezensionenBadgeEnabled,
} from "@/lib/google-kundenrezensionen/server";
import { JsonLd } from "@/components/JsonLd";
import { graph, organizationJsonLd, webSiteJsonLd } from "@/lib/seo/jsonld";
import { robotsMetadata } from "@/lib/seo/indexing";

/**
 * Name und Domain kommen je Anfrage vom Mandanten; ein statisches `metadata` fröre einen
 * davon ein. Auf Staging zeigen Canonicals darum auf Staging (geprüft in
 * app/layout.test.ts).
 */
export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenantContext();
  const { storeName, domain } = tenant.theme;
  return {
    metadataBase: new URL(`https://${domain}`),
    title: {
      default: `${storeName} — ${STORE.titleSuffix}`,
      template: `%s | ${storeName}`,
    },
    description: STORE.tagline,
    openGraph: {
      type: "website",
      locale: STORE.locale.replace("-", "_"),
      siteName: storeName,
      title: `${storeName} — ${STORE.titleSuffix}`,
      description: STORE.tagline,
    },
    // Ohne gesetztes SITE_INDEXABLE: noindex (lib/seo/indexing.ts).
    robots: robotsMetadata(),
  };
}

export async function generateViewport(): Promise<Viewport> {
  const tenant = await getTenantContext();
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: tenant.theme.themeColor,
  };
}

/**
 * Warenkorb und Cookie-Antworten werden hier gelesen, damit Zähler, Altersabfrage und
 * Hinweis schon im ersten HTML stimmen und nichts aufblitzt.
 * Die Altersabfrage liegt ÜBER dem Shop statt ihn zu ersetzen: Crawler sehen weiterhin
 * die Produkte.
 */
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [initialCart, { age, consent }, tenant] = await Promise.all([
    readCartState(),
    readConsentCookies(),
    getTenantContext(),
  ]);

  /** Einmal im Layout; andere Seiten verweisen mit `@id` darauf. */
  const siteJsonLd = graph(
    organizationJsonLd(tenant.theme),
    webSiteJsonLd(tenant.theme),
  );

  // `null` = Standard.
  const tokenCss = themeCss(SHOP.theme);

  // Geladen wird erst nach der Einwilligung (lib/analytics/gate.ts).
  const analytics = getAnalyticsRuntimeConfig();

  // Ob geladen wird, entscheidet die Komponente (Domain, Einwilligung).
  const badgeEnabled = FEATURES.googleReviews && isKundenrezensionenBadgeEnabled();
  const merchantId = badgeEnabled ? getKundenrezensionenMerchantId() : null;

  return (
    <html lang={STORE.locale}>
      {tokenCss ? (
        <head>
          <style dangerouslySetInnerHTML={{ __html: tokenCss }} />
        </head>
      ) : null}
      <body>
        <JsonLd data={siteJsonLd} />
        <CartProvider initialCart={initialCart}>
          <a href="#main" className="srOnly">
            Zum Inhalt springen
          </a>
          <Header />
          <main id="main">{children}</main>
          <Footer domain={tenant.theme.domain} />
          <CartDrawer />
          <ConsentGate initialAge={age} initialConsent={consent} />
          <AnalyticsGate
            posthogKey={analytics.key}
            posthogHost={analytics.host}
          />
          <GoogleKundenrezensionenBadge
            enabled={badgeEnabled}
            merchantId={merchantId}
            domain={tenant.theme.domain}
          />
        </CartProvider>
      </body>
    </html>
  );
}
