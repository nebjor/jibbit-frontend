"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { DELIVERY, FEATURES, STORE } from "@/lib/config";
import { isAnalyticsAllowed, onConsentChange } from "@/lib/consent/client";
import { isAnalyticsAllowed as decideConsent } from "@/lib/consent/state";
import {
  kundenrezensionenPayload,
  type GcrOptInPayload,
  type GcrOrderInput,
} from "@/lib/google-kundenrezensionen/payload";

/**
 * Googles Umfrage-Modul auf der Bestätigungsseite (docs/google-kundenrezensionen.md).
 * Das Fenster zeichnet Google selbst.
 * Das Skript wird nur geladen, wenn alles zutrifft: Merchant-ID gesetzt; eigene Domain
 * (auf Staging gingen Umfragen zu Testbestellungen an echte Adressen); Einwilligung in
 * die Analyse (Skript von Google, E-Mail-Adresse an Google); Daten vollständig.
 * `window.renderOptIn` muss VOR dem Skript stehen und läuft nur einmal, auch bei
 * doppeltem Mounten im Strict Mode.
 */

export interface GoogleKundenrezensionenProps {
  /** `null` = Modul aus. */
  merchantId: number | null;
  domain: string;
  order: GcrOrderInput;
}

declare global {
  interface Window {
    renderOptIn?: () => void;
    gapi?: {
      load: (api: "surveyoptin", callback: () => void) => void;
      surveyoptin?: { render: (payload: GcrOptInPayload) => void };
    };
  }
}

export const GCR_SCRIPT_SRC =
  "https://apis.google.com/js/platform.js?onload=renderOptIn";

export function GoogleKundenrezensionen({
  merchantId,
  domain,
  order,
}: GoogleKundenrezensionenProps) {
  const [payload, setPayload] = useState<GcrOptInPayload | null>(null);
  const armed = useRef(false);

  const eligible =
    FEATURES.googleReviews &&
    merchantId !== null &&
    domain === STORE.domain &&
    kundenrezensionenPayload(order, { merchantId, delivery: DELIVERY }) !==
      null;

  useEffect(() => {
    if (!eligible || merchantId === null) return;

    const arm = () => {
      if (armed.current) return;
      const next = kundenrezensionenPayload(order, {
        merchantId,
        delivery: DELIVERY,
      });
      if (!next) return;
      armed.current = true;

      // platform.js ruft den Namen aus `?onload=` auf.
      window.renderOptIn = () => {
        delete window.renderOptIn;
        window.gapi?.load("surveyoptin", () => {
          try {
            window.gapi?.surveyoptin?.render(next);
          } catch {
            // Google meldet Fehler in der Konsole. Die Bestellung steht trotzdem.
          }
        });
      };
      setPayload(next);
    };

    if (isAnalyticsAllowed()) {
      arm();
      return;
    }
    return onConsentChange((decision) => {
      if (decideConsent(decision)) arm();
    });
  }, [eligible, merchantId, order]);

  if (!payload) return null;

  return (
    <Script
      id="google-kundenrezensionen"
      src={GCR_SCRIPT_SRC}
      strategy="afterInteractive"
    />
  );
}
