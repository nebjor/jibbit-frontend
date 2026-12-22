"use client";

import { useRef, useSyncExternalStore } from "react";
import Script from "next/script";
import { isAnalyticsAllowed, onConsentChange } from "@/lib/consent/client";
import {
  badgeAllowed,
  badgeConfigured,
  MERCHANT_WIDGET_OPTIONS,
  MERCHANT_WIDGET_SRC,
} from "@/lib/google-kundenrezensionen/badge";

/**
 * Googles Store Widget unten links (lib/google-kundenrezensionen/badge.ts). Geladen nur
 * mit Schalter, Merchant-ID, eigener Domain und Einwilligung in die Analyse. Ein
 * Widerruf wirkt erst beim nächsten Seitenaufruf, geladene Skripte lassen sich nicht
 * zurückholen.
 * Der Merker verhindert einen zweiten `start`: next/script ruft `onLoad` beim erneuten
 * Mounten nochmals auf.
 */

export interface GoogleKundenrezensionenBadgeProps {
  enabled: boolean;
  /** `null` = Programm nicht eingerichtet. */
  merchantId: number | null;
  domain: string;
}

declare global {
  interface Window {
    merchantwidget?: {
      start: (options: Record<string, string | number>) => void;
    };
  }
}

function subscribeConsent(onChange: () => void): () => void {
  return onConsentChange(() => onChange());
}

export function GoogleKundenrezensionenBadge({
  enabled,
  merchantId,
  domain,
}: GoogleKundenrezensionenBadgeProps) {
  const started = useRef(false);

  // Auf dem Server immer «nein», damit nie ein Google-Skript im HTML steht.
  const consent = useSyncExternalStore(
    subscribeConsent,
    isAnalyticsAllowed,
    () => false,
  );

  if (!badgeConfigured({ enabled, merchantId, domain })) return null;
  if (!badgeAllowed({ enabled, merchantId, domain, consent })) return null;

  return (
    <Script
      id="google-kundenrezensionen-widget"
      src={MERCHANT_WIDGET_SRC}
      strategy="afterInteractive"
      onLoad={() => {
        if (started.current) return;
        started.current = true;
        try {
          window.merchantwidget?.start({ ...MERCHANT_WIDGET_OPTIONS });
        } catch {
          // Google meldet Fehler in der Konsole.
        }
      }}
    />
  );
}
