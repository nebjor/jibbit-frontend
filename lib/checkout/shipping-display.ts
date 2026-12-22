/**
 * Nur Anzeige, gerechnet wird nichts. Statt Medusas Verwaltungsnamen der Lieferart steht
 * der Text des Shops da.
 * Als Lieferzeit nur, was /service/versand und AGB zusagen, keine zusammengerechnete
 * Ankunftszeit.
 */

import { estimateShipping } from "@/lib/cart/shipping";
import { DELIVERY, PICKUP } from "@/lib/config";
import { pickupAddressLines, pickupHoursText, type DeliveryChoice } from "@/lib/checkout/pickup";
import { formatPrice } from "@/lib/format";

export const SHIPPING_METHOD_LABEL = "Versand mit der Schweizerischen Post";

export interface ShippingDisplay {
  label: string;
  cost: string;
  free: boolean;
  /** `true`, solange keine Lieferart auf dem Warenkorb liegt. */
  estimate: boolean;
  /** `null` bei Abholung. */
  timing: string | null;
}

export function shippingDisplay(input: {
  pickup: boolean;
  shipping: number;
  estimate?: boolean;
}): ShippingDisplay {
  const free = input.shipping <= 0;
  return {
    label: input.pickup ? PICKUP.label : SHIPPING_METHOD_LABEL,
    cost: free ? "Gratis" : formatPrice(input.shipping),
    free,
    estimate: Boolean(input.estimate) && !input.pickup,
    timing: input.pickup ? null : handlingTimeText(),
  };
}

/** Wortlaut wie auf /service/versand. */
export function handlingTimeText(): string {
  const { handlingDaysMin: min, handlingDaysMax: max } = DELIVERY;
  const range: string = min === (max as number) ? `${min}` : `${min}–${max}`;
  return `Versand in der Regel innerhalb von ${range} Werktagen`;
}

export interface DeliveryOptionView {
  value: DeliveryChoice;
  title: string;
  cost: string;
  /** Schätzung des Shops, nicht Medusas Betrag. */
  estimate: boolean;
  detail: string;
}

/** Die gewählte Art zeigt Medusas Betrag, für die andere gibt es nur eine Schätzung. */
export function deliveryOptionViews(input: {
  pickup: boolean;
  shipping: number;
  subtotal: number;
  estimate?: boolean;
}): DeliveryOptionView[] {
  const shippingSelected = !input.pickup;
  const post = shippingDisplay({
    pickup: false,
    shipping: shippingSelected ? input.shipping : estimateShipping(input.subtotal),
  });
  const options: DeliveryOptionView[] = [
    {
      value: "shipping",
      title: post.label,
      cost: post.cost,
      estimate: shippingSelected ? Boolean(input.estimate) : true,
      detail: handlingTimeText(),
    },
  ];
  if (PICKUP.enabled) {
    options.push({
      value: "pickup",
      title: PICKUP.label,
      cost: "Gratis",
      estimate: false,
      detail: `${pickupAddressLines().slice(1).join(", ")} · ${pickupHoursText()}. ${PICKUP.note}`,
    });
  }
  return options;
}
