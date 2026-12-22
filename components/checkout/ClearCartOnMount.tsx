"use client";

import { useEffect } from "react";
import { useCart } from "@/components/CartProvider";
import { EMPTY_CART } from "@/lib/cart/types";

/**
 * Das Cookie ist schon gelöscht, aber das Layout rendert bei einer Navigation im Browser
 * nicht neu.
 */
export function ClearCartOnMount() {
  const { applyCart } = useCart();

  useEffect(() => {
    applyCart(EMPTY_CART);
    // Nur beim Mounten; `applyCart` als Abhängigkeit liesse den Effekt bei jeder
    // Änderung laufen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
