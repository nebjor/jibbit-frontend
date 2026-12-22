/**
 * Medusa-Warenkorb -> CartState. Alle Beträge kommen von Medusa, hier wird nichts
 * gerechnet.
 */

import type { CartLineView, CartState, CheckoutAddress } from "./types";
import { EMPTY_CART } from "./types";
import { normalizeGtin } from "@/lib/gtin";
import { isPickup } from "@/lib/checkout/pickup";
import { eingeloesteCodes } from "./rabattcode";

export interface MedusaCartLike {
  id: string;
  currency_code?: string | null;
  email?: string | null;
  item_total?: number | null;
  shipping_total?: number | null;
  total?: number | null;
  tax_total?: number | null;
  /** Rabatt aus Promotionen, brutto (inkl. Steuer-Anteil). Nur mit `+discount_total` in den Feldern. */
  discount_total?: number | null;
  promotions?: { code?: string | null; is_automatic?: boolean | null }[] | null;
  items?: MedusaLineItemLike[] | null;
  /** `data` nur mit `+shipping_methods.data` in den Feldern (lib/cart/server.ts). */
  shipping_methods?: { id: string; data?: Record<string, unknown> | null }[] | null;
  shipping_address?: MedusaAddressLike | null;
  /** `pickup: true`, wenn die Kasse die Abholung gewählt hat. */
  metadata?: Record<string, unknown> | null;
}

export interface MedusaLineItemLike {
  id: string;
  variant_id?: string | null;
  product_id?: string | null;
  product_handle?: string | null;
  product_title?: string | null;
  title?: string | null;
  variant_title?: string | null;
  thumbnail?: string | null;
  quantity: number;
  unit_price: number;
  compare_at_unit_price?: number | null;
  /** Nur mit `+items.total` (`CART_FIELDS`). Das Total nutzt ohnehin `item_total`. */
  total?: number | null;
  original_total?: number | null;
  /**
   * Medusas Kopie von `variant.barcode`, bei Bestellungen immer da. Der Katalog führt
   * die GTIN in `ean`, darum lädt lib/checkout/order.ts zusätzlich die Variante.
   */
  variant_barcode?: string | null;
  variant?: {
    ean?: string | null;
    upc?: string | null;
    barcode?: string | null;
  } | null;
}

export interface MedusaAddressLike {
  first_name?: string | null;
  last_name?: string | null;
  company?: string | null;
  address_1?: string | null;
  address_2?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country_code?: string | null;
  phone?: string | null;
}

function num(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Der erste Kandidat mit gültiger Prüfziffer, gleiche Reihenfolge wie `toGtin` in
 * lib/adapters.ts.
 */
function lineGtin(item: MedusaLineItemLike): string | undefined {
  const candidates = [
    item.variant?.ean,
    item.variant?.upc,
    item.variant?.barcode,
    item.variant_barcode,
  ];
  for (const raw of candidates) {
    const gtin = normalizeGtin(raw);
    if (gtin) return gtin;
  }
  return undefined;
}

export function toCartLineView(item: MedusaLineItemLike): CartLineView {
  const unitPrice = num(item.unit_price);
  return {
    id: item.id,
    variantId: item.variant_id ?? "",
    productId: item.product_id ?? undefined,
    productHandle: item.product_handle ?? "",
    title: item.product_title ?? item.title ?? "",
    // «Default variant» ist Medusas Platzhalter bei Produkten mit einer Variante.
    variantTitle:
      item.variant_title && item.variant_title !== "Default variant"
        ? item.variant_title
        : "",
    quantity: item.quantity,
    unitPrice,
    lineTotal:
      typeof item.total === "number" && Number.isFinite(item.total)
        ? item.total
        : unitPrice * item.quantity,
    compareAtUnitPrice:
      typeof item.compare_at_unit_price === "number" &&
      item.compare_at_unit_price > unitPrice
        ? item.compare_at_unit_price
        : undefined,
    thumbnail: item.thumbnail ?? undefined,
    gtin: lineGtin(item),
  };
}

export function toCheckoutAddress(
  address: MedusaAddressLike | null | undefined,
): CheckoutAddress | null {
  if (!address?.country_code) return null;
  return {
    firstName: address.first_name ?? "",
    lastName: address.last_name ?? "",
    company: address.company ?? undefined,
    address1: address.address_1 ?? "",
    address2: address.address_2 ?? undefined,
    postalCode: address.postal_code ?? "",
    city: address.city ?? "",
    countryCode: address.country_code.toLowerCase(),
    phone: address.phone ?? undefined,
  };
}

export function toCartState(cart: MedusaCartLike | null | undefined): CartState {
  if (!cart) return EMPTY_CART;

  const lines = (cart.items ?? []).map(toCartLineView);

  return {
    id: cart.id,
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    // Nicht `item_subtotal`, das ist der Nettobetrag.
    subtotal: num(cart.item_total),
    shipping: num(cart.shipping_total),
    total: num(cart.total),
    taxTotal: num(cart.tax_total),
    discount: num(cart.discount_total),
    codes: eingeloesteCodes(cart),
    hasShippingMethod: (cart.shipping_methods ?? []).length > 0,
    pickup: isPickup(cart),
    currency: (cart.currency_code ?? "chf").toUpperCase(),
    email: cart.email ?? null,
    hasShippingAddress: Boolean(cart.shipping_address?.country_code),
    address: toCheckoutAddress(cart.shipping_address),
  };
}
