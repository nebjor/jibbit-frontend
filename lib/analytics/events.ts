/**
 * Alle Ereignisse des Shops. Komponenten rufen nie direkt `posthog.capture()` auf, damit
 * Namen gleich bleiben.
 * KEINE PERSONENDATEN: jede Eigenschaft wird einzeln aufgeführt, nie ein ganzes Objekt
 * durchgereicht. E-Mail, Name, Adresse und Telefon gehören nicht hierher; die
 * Bestellnummer ist in Ordnung. Im Zweifel weglassen.
 * Beträge sind Dezimalzahlen in CHF.
 */

import type { ProductVariantView, ProductView } from "@/lib/types";

/** Verhindert schon beim Kompilieren, dass jemand ein ganzes Objekt anhängt. */
export type EventPropertyValue =
  | string
  | number
  | boolean
  | null
  | readonly string[];

export interface AnalyticsEvent {
  name: string;
  properties: Record<string, EventPropertyValue>;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function productViewedEvent(product: ProductView): AnalyticsEvent {
  return {
    name: "product_viewed",
    properties: {
      product_handle: product.handle,
      product_title: product.title,
      brand: product.brand || null,
      category: product.categoryHandle,
      price: product.price,
      currency: product.currency,
      in_stock: product.variants.some((v) => v.inStock),
    },
  };
}

export function addToCartEvent(
  product: ProductView,
  variant: ProductVariantView,
  quantity: number,
  unitPrice: number,
): AnalyticsEvent {
  return {
    name: "product_added_to_cart",
    properties: {
      product_handle: product.handle,
      product_title: product.title,
      variant_id: variant.id,
      variant_title: variant.title,
      category: product.categoryHandle,
      unit_price: unitPrice,
      quantity,
      line_value: round2(unitPrice * quantity),
      currency: product.currency,
    },
  };
}

/** Absichtlich schmal: `email` und `address` des Warenkorbs gibt es hier nicht. */
export interface CheckoutStartedInput {
  count: number;
  subtotal: number;
  currency: string;
  lines: ReadonlyArray<{ productHandle: string }>;
}

export function checkoutStartedEvent(
  cart: CheckoutStartedInput,
): AnalyticsEvent {
  return {
    name: "checkout_started",
    properties: {
      item_count: cart.count,
      goods_value: cart.subtotal,
      currency: cart.currency,
      products: cart.lines.map((l) => l.productHandle),
    },
  };
}

/** Absichtlich ohne E-Mail, Adresse und Telefon. */
export interface OrderCompletedInput {
  id: string;
  displayId: number;
  /** Inklusive Versand. */
  total: number;
  /** Nur die Ware. */
  subtotal: number;
  shipping: number;
  currency: string;
  lines: ReadonlyArray<{ productHandle: string; quantity: number }>;
}

export function orderCompletedEvent(
  order: OrderCompletedInput,
): AnalyticsEvent {
  return {
    name: "order_completed",
    properties: {
      order_id: order.id,
      order_display_id: order.displayId,
      value: order.total,
      goods_value: order.subtotal,
      shipping_value: order.shipping,
      currency: order.currency,
      item_count: order.lines.reduce((sum, l) => sum + l.quantity, 0),
      products: order.lines.map((l) => l.productHandle),
    },
  };
}
