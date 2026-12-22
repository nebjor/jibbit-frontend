"use client";

import { useEffect, useRef } from "react";
import { SHOP } from "@/shop.config";
import { trackOrderCompleted } from "@/lib/analytics/client";

/**
 * Absichtlich einzelne Felder statt der ganzen Bestellung: die trägt E-Mail, Adresse und
 * Telefon (lib/analytics/events.ts).
 */
export function TrackOrderCompleted({
  orderId,
  displayId,
  total,
  subtotal,
  shipping,
  currency,
  lines,
}: {
  orderId: string;
  displayId: number;
  total: number;
  subtotal: number;
  shipping: number;
  currency: string;
  lines: ReadonlyArray<{ productHandle: string; quantity: number }>;
}) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;

    /**
     * Je Bestellung nur einmal: die Seite wird oft neu geladen oder aus der Mail
     * geöffnet, der Umsatz zählte sonst doppelt.
     */
    const dedupeKey = `${SHOP.id}_ph_order_${orderId}`;
    try {
      if (window.localStorage.getItem(dedupeKey)) return;
      window.localStorage.setItem(dedupeKey, "1");
    } catch {
      // Kein Speicher: lieber doppelt gezählt als gar nicht.
    }

    trackOrderCompleted({
      id: orderId,
      displayId,
      total,
      subtotal,
      shipping,
      currency,
      lines,
    });
  }, [orderId, displayId, total, subtotal, shipping, currency, lines]);

  return null;
}
