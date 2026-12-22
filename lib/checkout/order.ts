/**
 * `GET /store/orders/:id` antwortet ohne Anmeldung. Die ID ist also das einzige
 * Geheimnis: nie öffentlich verlinken, nie in die Sitemap.
 */

import "server-only";

import {
  toCartLineView,
  toCheckoutAddress,
  type MedusaAddressLike,
  type MedusaLineItemLike,
} from "@/lib/cart/adapter";
import { cartContext, logCartError } from "@/lib/cart/server";
import type { CartLineView, CheckoutAddress } from "@/lib/cart/types";
import { isPickup } from "./pickup";

export interface OrderView {
  id: string;
  /** Die Nummer für Menschen, nicht die ULID. */
  displayId: number;
  email: string;
  currency: string;
  lines: CartLineView[];
  /** Brutto. */
  subtotal: number;
  shipping: number;
  total: number;
  address: CheckoutAddress | null;
  /** Dann ist `address` die Ladenadresse und darf nicht als Lieferadresse erscheinen. */
  pickup: boolean;
  /** ISO-8601; Grundlage für das Lieferdatum bei Google Kundenrezensionen. */
  createdAt: string;
}

/**
 * Die GTIN liegt an der Variante. Nur `*` und `+`: ein Eintrag ohne Präfix ersetzte
 * Medusas Standardfelder, und Summen und Adresse fehlten.
 */
const ORDER_FIELDS = "*items.variant,*shipping_methods,+metadata";

function isoDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export async function getOrder(orderId: string): Promise<OrderView | null> {
  const ctx = await cartContext();
  if (!ctx) return null;

  try {
    const { order } = await ctx.sdk.store.order.retrieve(orderId, {
      fields: ORDER_FIELDS,
    });
    return {
      id: order.id,
      displayId: order.display_id ?? 0,
      email: order.email ?? "",
      createdAt: isoDate(order.created_at),
      currency: (order.currency_code ?? "chf").toUpperCase(),
      lines: (order.items ?? []).map((item) =>
        toCartLineView(item as unknown as MedusaLineItemLike),
      ),
      subtotal: order.item_total ?? 0,
      shipping: order.shipping_total ?? 0,
      total: order.total ?? 0,
      address: toCheckoutAddress(
        order.shipping_address as unknown as MedusaAddressLike | null,
      ),
      pickup: isPickup(order),
    };
  } catch (error) {
    logCartError("order:retrieve", error);
    return null;
  }
}
