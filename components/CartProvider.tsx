"use client";

/**
 * Spiegelt den Medusa-Warenkorb in den React-Zustand. Preise kommen von Medusa; nur der
 * Versand vor der Wahl der Lieferart ist eine Schätzung (`shippingIsEstimate`,
 * lib/cart/shipping.ts).
 * Änderungen laufen nacheinander durch `queue`: jede plant vom Stand auf dem Server aus,
 * zwei gleichzeitige Klicks auf «+» läsen sonst dieselbe Menge.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  addLineAction,
  clearCartAction,
  removeLineAction,
  setQuantityAction,
} from "@/app/actions/cart";
import {
  estimateShipping,
  freeShippingProgress,
  remainingForFreeShipping,
} from "@/lib/cart/shipping";
import { NETWORK_ERROR } from "@/lib/cart/recover";
import type {
  CartActionResult,
  CartLineView,
  CartState,
} from "@/lib/cart/types";
import { EMPTY_CART } from "@/lib/cart/types";
import type { CartLine } from "@/lib/types";

/**
 * Nur `variantId` geht ans Backend. Nie einen Preis mitschicken: Medusa übernähme
 * `unit_price` ungeprüft.
 */
export type AddLineInput = Omit<CartLine, "quantity">;

interface CartContextValue {
  cartId: string | null;
  lines: readonly CartLineView[];
  count: number;
  subtotal: number;
  /** Geschätzt, solange keine Lieferart auf dem Warenkorb liegt. */
  shipping: number;
  shippingIsEstimate: boolean;
  taxTotal: number;
  /** Schon in `subtotal` und `total` abgezogen. */
  discount: number;
  codes: readonly string[];
  hasShippingMethod: boolean;
  /** Dann ist `shipping` 0, auch als Schätzung. */
  pickup: boolean;
  total: number;
  currency: string;
  email: string | null;
  hasShippingAddress: boolean;
  remainingForFreeShipping: number;
  /** Von 0 bis 1. */
  freeShippingProgress: number;
  isPending: boolean;
  error: string | null;
  /** Kein Fehler, etwa entfernte Artikel. */
  notice: string | null;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addLine: (line: AddLineInput, qty?: number) => void;
  setQuantity: (variantId: string, qty: number) => void;
  removeLine: (variantId: string) => void;
  clear: () => void;
  /** Für die Schritte der Kasse. */
  applyCart: (cart: CartState) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function CartProvider({
  initialCart = EMPTY_CART,
  children,
}: {
  /** Vom Server, damit der Zähler schon im ersten Bild stimmt. */
  initialCart?: CartState;
  children: ReactNode;
}) {
  const [cart, setCart] = useState<CartState>(initialCart);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Absichtlich kein useTransition: setzt eine Server Action ein Cookie, rendert Next
  // die Seite neu, und dieses Rendern gehörte zur selben Transition. Die Knöpfe blieben
  // sekundenlang grau.
  const [inFlight, setInFlight] = useState(0);
  const isPending = inFlight > 0;

  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback(
    (operation: () => Promise<CartActionResult>) => {
      const previous = queue.current;
      // Auch nach einem Fehler weiter, sonst steht die Schlange für immer.
      const next = previous.then(
        () => operation(),
        () => operation(),
      );
      queue.current = next.then(
        () => undefined,
        () => undefined,
      );

      setInFlight((n) => n + 1);
      void (async () => {
        try {
          const result = await next;
          setCart(result.cart);
          setError(result.ok ? null : result.message);
          setNotice(result.ok ? (result.notice ?? null) : null);
        } catch {
          setError(NETWORK_ERROR);
        } finally {
          setInFlight((n) => n - 1);
        }
      })();
    },
    [],
  );

  const value = useMemo<CartContextValue>(() => {
    const shippingIsEstimate = !cart.hasShippingMethod && cart.count > 0;
    const shipping = cart.hasShippingMethod
      ? cart.shipping
      : cart.pickup
        ? 0
        : estimateShipping(cart.subtotal);
    const total = cart.hasShippingMethod
      ? cart.total
      : round2(cart.subtotal + shipping);

    return {
      cartId: cart.id,
      lines: cart.lines,
      count: cart.count,
      subtotal: cart.subtotal,
      shipping,
      shippingIsEstimate,
      taxTotal: cart.taxTotal ?? 0,
      discount: cart.discount ?? 0,
      codes: cart.codes ?? [],
      hasShippingMethod: cart.hasShippingMethod,
      pickup: cart.pickup,
      total,
      currency: cart.currency,
      email: cart.email,
      hasShippingAddress: cart.hasShippingAddress,
      remainingForFreeShipping: cart.pickup ? 0 : remainingForFreeShipping(cart.subtotal),
      freeShippingProgress: freeShippingProgress(cart.subtotal),
      isPending,
      error,
      notice,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addLine: (line, qty = 1) => {
        // Sofort öffnen, damit klar ist, dass der Klick ankam.
        setIsOpen(true);
        run(() => addLineAction(line.variantId, qty));
      },
      setQuantity: (variantId, qty) =>
        run(() => setQuantityAction(variantId, qty)),
      removeLine: (variantId) => run(() => removeLineAction(variantId)),
      clear: () => run(() => clearCartAction()),
      applyCart: (next) => {
        setCart(next);
        setError(null);
        setNotice(null);
      },
    };
  }, [cart, error, notice, isOpen, isPending, run]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
