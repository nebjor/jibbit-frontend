"use server";

/**
 * Die Logik steht in lib/cart/*. Jede Aktion liefert den GANZEN neuen Warenkorb, damit
 * Browser und Server nie verschiedene Beträge zeigen.
 */

import {
  addLineToCart,
  clearCart,
  removeCartLine,
  setLineQuantity,
} from "@/lib/cart/server";
import type { CartActionResult } from "@/lib/cart/types";

export async function addLineAction(
  variantId: string,
  quantity: number,
): Promise<CartActionResult> {
  return addLineToCart(variantId, quantity);
}

export async function setQuantityAction(
  variantId: string,
  quantity: number,
): Promise<CartActionResult> {
  return setLineQuantity(variantId, quantity);
}

export async function removeLineAction(
  variantId: string,
): Promise<CartActionResult> {
  return removeCartLine(variantId);
}

export async function clearCartAction(): Promise<CartActionResult> {
  return clearCart();
}
