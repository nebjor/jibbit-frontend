/**
 * Die Kundin wählt nur Lieferung oder Abholung; welche Medusa-Lieferart dahintersteht,
 * entscheidet diese Datei. Versand: der Provider `swiss-shipping`, sonst die günstigste.
 * Abholung (CHF 0) ist vom Versand ausdrücklich ausgeschlossen, sonst gewönne sie als
 * günstigste jedes Paket.
 * Berechnete Lieferarten haben keinen `amount` in der Liste; der Preis wird nur geholt,
 * wenn es etwas zu vergleichen gibt.
 */

import { isPickupOption, type DeliveryChoice, type PickupOptionLike } from "./pickup";

export const SWISS_SHIPPING_PROVIDER_ID = "swiss-shipping_swiss-shipping";

export interface ShippingCandidate extends PickupOptionLike {
  id: string;
  providerId?: string | null;
  amount?: number | null;
  insufficientInventory?: boolean;
}

export async function pickShippingOption(
  options: readonly ShippingCandidate[],
  priceOf: (id: string) => Promise<number | null>,
  choice: DeliveryChoice = "shipping",
): Promise<string | null> {
  const eligible = options.filter((o) => !o.insufficientInventory);

  if (choice === "pickup") {
    return eligible.find((o) => isPickupOption(o))?.id ?? null;
  }

  const shippable = eligible.filter((o) => !isPickupOption(o));
  const swiss = shippable.filter((o) => o.providerId === SWISS_SHIPPING_PROVIDER_ID);
  const pool = swiss.length ? swiss : shippable;
  if (pool.length <= 1) return pool[0]?.id ?? null;

  const priced = await Promise.all(
    pool.map(async (o) => {
      const amount =
        typeof o.amount === "number" ? o.amount : await priceOf(o.id).catch(() => null);
      return { id: o.id, amount: amount ?? Number.POSITIVE_INFINITY };
    }),
  );
  return priced.reduce((best, o) => (o.amount < best.amount ? o : best)).id;
}
