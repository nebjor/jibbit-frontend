"use server";

/** Die Logik steht in lib/checkout/*. */

import type { CartActionResult, CheckoutAddress } from "@/lib/cart/types";
import {
  ensureShippingMethod,
  entferneCode,
  loeseCodeEin,
  placeOrder,
  saveContactAndAddress,
  type PlaceOrderResult,
  type SaveAddressResult,
} from "@/lib/checkout/server";
import {
  completePendingOrder,
  type PendingOrderResult,
} from "@/lib/checkout/return";
import type { DeliveryChoice } from "@/lib/checkout/pickup";

export async function saveAddressAction(
  email: string,
  address: CheckoutAddress,
  delivery: DeliveryChoice = "shipping",
): Promise<SaveAddressResult> {
  // Der Wert kommt aus dem Browser: nur die zwei bekannten durchlassen.
  return saveContactAndAddress(email, address, delivery === "pickup" ? "pickup" : "shipping");
}

export async function ensureShippingAction(): Promise<CartActionResult> {
  return ensureShippingMethod();
}

export async function codeEinloesenAction(code: string): Promise<CartActionResult> {
  return loeseCodeEin(code);
}

export async function codeEntfernenAction(code: string): Promise<CartActionResult> {
  return entferneCode(code);
}

export async function placeOrderAction(): Promise<PlaceOrderResult> {
  return placeOrder();
}

/**
 * Die Rückkehr von zahls.ch bringt keine Zahlungsreferenz mit; geprüft wird beim
 * Abschliessen (lib/checkout/return.ts).
 */
export async function completePendingOrderAction(): Promise<PendingOrderResult> {
  return completePendingOrder();
}
