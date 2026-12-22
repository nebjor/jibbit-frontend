import "server-only";

import { cookies } from "next/headers";
import { SHOP } from "@/shop.config";

/**
 * Der Browser hält nur die ID des Medusa-Warenkorbs, httpOnly.
 * Absichtlich ohne `Domain`: sonst teilten sich alle Mandanten unter einer
 * Plattform-Domain eine ID.
 * `cookies().set()` wirft ausserhalb von Server Actions und Route Handlern, darum legt
 * beim Rendern nichts einen Warenkorb an.
 */

const CART_COOKIE = SHOP.cookies.cart;

const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export async function readCartId(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(CART_COOKIE)?.value;
  return value && value.length > 0 ? value : null;
}

/** Nur in Server Actions und Route Handlern. */
export async function writeCartId(cartId: string): Promise<void> {
  const store = await cookies();
  store.set(CART_COOKIE, cartId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/**
 * Nur in Server Actions und Route Handlern. Nach einer Bestellung oder wenn die ID ins
 * Leere zeigt.
 */
export async function clearCartId(): Promise<void> {
  const store = await cookies();
  store.delete(CART_COOKIE);
}
