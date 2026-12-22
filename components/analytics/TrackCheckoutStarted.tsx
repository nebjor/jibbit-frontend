"use client";

import { useEffect, useRef } from "react";
import { trackCheckoutStarted } from "@/lib/analytics/client";

/**
 * Absichtlich einzelne Felder statt des ganzen Warenkorbs: der trägt E-Mail und Adresse
 * (lib/analytics/events.ts).
 */
export function TrackCheckoutStarted({
  itemCount,
  goodsValue,
  currency,
  products,
}: {
  itemCount: number;
  goodsValue: number;
  currency: string;
  products: readonly string[];
}) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackCheckoutStarted({
      count: itemCount,
      subtotal: goodsValue,
      currency,
      lines: products.map((productHandle) => ({ productHandle })),
    });
    // Nur beim ersten Mount; Änderungen am Warenkorb sind kein neuer Kassenbeginn.
  }, [itemCount, goodsValue, currency, products]);

  return null;
}
