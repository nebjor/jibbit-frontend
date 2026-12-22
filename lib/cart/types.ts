/**
 * Alle Beträge sind Dezimalzahlen in CHF, brutto, unverändert von Medusa. Nie
 * `item_subtotal` anzeigen, das ist netto.
 */

export interface CartLineView {
  id: string;
  variantId: string;
  productHandle: string;
  title: string;
  /** Leer bei Produkten mit einer Variante. */
  variantTitle: string;
  quantity: number;
  /** Stückpreis inklusive Mengenrabatt, von Medusa gerechnet. */
  unitPrice: number;
  lineTotal: number;
  compareAtUnitPrice?: number;
  thumbnail?: string;
  /** Schlüssel für die Bestandsabfrage. */
  productId?: string;
  /** `null` = unbegrenzt, `undefined` = unbekannt (gilt als unbegrenzt). */
  availableQuantity?: number | null;
  /** Nur bei Bestellungen gesetzt; für Google Kundenrezensionen. */
  gtin?: string;
}

/** Alles Medusas Zahlen. Nie Zeilentotale addieren, das kann um einen Rappen abweichen. */
export interface CartState {
  /** `null` ohne Warenkorb. */
  id: string | null;
  lines: readonly CartLineView[];
  count: number;
  subtotal: number;
  /** 0, solange keine Lieferart gewählt ist. */
  shipping: number;
  total: number;
  taxTotal?: number;
  /** Schon in `subtotal` und `total` abgezogen, nur zur Anzeige. */
  discount?: number;
  /** Ohne automatische Aktionen. */
  codes?: readonly string[];
  /** Erst dann ist `shipping` verbindlich. */
  hasShippingMethod: boolean;
  /** Marker der Lieferart, davor die in `metadata.pickup` gespeicherte Wahl. */
  pickup: boolean;
  currency: string;
  email: string | null;
  hasShippingAddress: boolean;
  address: CheckoutAddress | null;
}

export interface CheckoutAddress {
  firstName: string;
  lastName: string;
  company?: string;
  address1: string;
  address2?: string;
  postalCode: string;
  city: string;
  /** ISO-2, klein. Heute nur «ch». */
  countryCode: string;
  phone?: string;
}

export type CartActionResult =
  | { ok: true; cart: CartState; notice?: string }
  | { ok: false; message: string; cart: CartState };

export const EMPTY_CART: CartState = Object.freeze({
  id: null,
  lines: Object.freeze([]) as readonly CartLineView[],
  count: 0,
  subtotal: 0,
  shipping: 0,
  total: 0,
  hasShippingMethod: false,
  pickup: false,
  currency: "CHF",
  email: null,
  hasShippingAddress: false,
  address: null,
});
