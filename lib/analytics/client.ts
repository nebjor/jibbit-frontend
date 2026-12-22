"use client";

/**
 * Verdrahtung von PostHog mit der Einwilligung (lib/consent/client.ts); die Regeln
 * stehen in ./gate.ts.
 * posthog-js wird dynamisch importiert: ohne Einwilligung lädt der Browser das Skript
 * gar nicht erst.
 */

import {
  isAnalyticsAllowed,
  onConsentChange,
} from "@/lib/consent/client";
import { isAnalyticsAllowed as decideConsent } from "@/lib/consent/state";
import {
  createAnalyticsGate,
  type AnalyticsClientLike,
  type AnalyticsGate,
} from "./gate";
import {
  addToCartEvent,
  checkoutStartedEvent,
  orderCompletedEvent,
  productViewedEvent,
  type AnalyticsEvent,
  type CheckoutStartedInput,
  type OrderCompletedInput,
} from "./events";
import { SESSION_RECORDING_PRIVACY } from "./replay-privacy";
import type { ProductVariantView, ProductView } from "@/lib/types";

let gate: AnalyticsGate | null = null;

/**
 * React führt Effekte von Kindern (TrackProductView) VOR dem des Layouts aus. Solche
 * frühen Ereignisse warten hier; ob sie gesendet werden, entscheidet das Gate.
 */
let preSetup: AnalyticsEvent[] = [];
const MAX_PRE_SETUP = 20;

/** Schlüssel und Host kommen zur Laufzeit vom Server (./server.ts). */
export function setupAnalytics({
  key,
  host,
}: {
  key: string | null;
  host: string;
}): void {
  // Strict Mode mountet doppelt.
  if (gate) return;

  gate = createAnalyticsGate({
    key,
    load: async () => {
      const posthog = (await import("posthog-js")).default;
      posthog.init(key as string, {
        api_host: host,
        // Für Links auf PostHog selbst, nicht der Ingestion-Endpunkt.
        ui_host: "https://eu.posthog.com",

        /**
         * Bringt `capture_pageview: "history_change"` (der App Router lädt die Seite nie
         * neu) und Autocapture.
         * Absichtlich nicht "2026-06-25" oder neuer: ab dort zeichnet
         * `streamNetworkBody` Netzwerkinhalte auf, also auch Adressen.
         */
        defaults: "2026-05-30",

        /**
         * Zusage der Datenschutzerklärung. Im Code statt im PostHog-Projekt, damit sie
         * nicht an einer Einstellung dort hängt. Land und Stadt leitet PostHog vorher
         * ab.
         */
        property_denylist: ["$ip"],

        // Profile entstünden erst mit posthog.identify(), das hier niemand aufruft.
        person_profiles: "identified_only",

        // Mandanten: Cookies nur für den Host, der sie gesetzt hat.
        cross_subdomain_cookie: false,

        // Siehe ./replay-privacy.ts.
        session_recording: { ...SESSION_RECORDING_PRIVACY },
      });

      /** Alle Mandanten teilen sich ein PostHog-Projekt; so bleiben sie unterscheidbar. */
      posthog.register({ tenant_host: window.location.host });

      return posthog as AnalyticsClientLike;
    },
  });

  if (isAnalyticsAllowed()) void gate.setConsent(true);

  // Auch der Widerruf, er wirkt ohne Neuladen.
  onConsentChange((decision) => void gate?.setConsent(decideConsent(decision)));

  const backlog = preSetup;
  preSetup = [];
  for (const e of backlog) gate.capture(e.name, e.properties);
}

function track(event: AnalyticsEvent): void {
  if (gate) {
    gate.capture(event.name, event.properties);
    return;
  }
  if (preSetup.length < MAX_PRE_SETUP) preSetup.push(event);
}

export function trackProductViewed(product: ProductView): void {
  track(productViewedEvent(product));
}

export function trackAddToCart(
  product: ProductView,
  variant: ProductVariantView,
  quantity: number,
  unitPrice: number,
): void {
  track(addToCartEvent(product, variant, quantity, unitPrice));
}

export function trackCheckoutStarted(input: CheckoutStartedInput): void {
  track(checkoutStartedEvent(input));
}

export function trackOrderCompleted(input: OrderCompletedInput): void {
  track(orderCompletedEvent(input));
}
