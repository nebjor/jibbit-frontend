/**
 * Abholung ist in Medusa eine gewöhnliche Lieferart. Erkannt wird sie an Markern des
 * Backends (Option: `metadata.pickup`, `data.pickup` oder `type.code`; Methode:
 * `data.pickup`; Warenkorb und Bestellung: `metadata.pickup`), nie am Namen: der ist im
 * Admin änderbar.
 * Medusa verlangt trotzdem eine Lieferadresse. Eingetragen wird die des Ladens mit Name
 * und Telefon der Kundin; angezeigt wird sie nie als «Lieferadresse», sondern als
 * Abholort.
 */

import { PICKUP } from "@/lib/config";

export type DeliveryChoice = "shipping" | "pickup";

export interface PickupOptionLike {
  metadata?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
  type?: { code?: string | null } | null;
}

export interface PickupMethodLike {
  data?: Record<string, unknown> | null;
}

function flag(record: Record<string, unknown> | null | undefined): boolean {
  const value = record?.pickup;
  return value === true || value === "true";
}

export function isPickupOption(option: PickupOptionLike | null | undefined): boolean {
  if (!option) return false;
  return flag(option.metadata) || flag(option.data) || option.type?.code === "pickup";
}

export function isPickupMethod(method: PickupMethodLike | null | undefined): boolean {
  return flag(method?.data);
}

export function hasPickupMetadata(
  entity: { metadata?: Record<string, unknown> | null } | null | undefined,
): boolean {
  return flag(entity?.metadata);
}

/**
 * Eine vorhandene Lieferart entscheidet. Davor zählt die gespeicherte Wahl, so übersteht
 * sie ein Neuladen.
 */
export function isPickup(entity: {
  shipping_methods?: ReadonlyArray<PickupMethodLike | null> | null;
  metadata?: Record<string, unknown> | null;
}): boolean {
  const method = (entity.shipping_methods ?? []).find(Boolean);
  if (method) return isPickupMethod(method);
  return hasPickupMetadata(entity);
}

export function deliveryChoiceOf(entity: {
  shipping_methods?: ReadonlyArray<PickupMethodLike | null> | null;
  metadata?: Record<string, unknown> | null;
}): DeliveryChoice {
  return isPickup(entity) ? "pickup" : "shipping";
}

export function pickupAddressLines(): string[] {
  const a = PICKUP.address;
  return [a.name, a.street, `${a.postalCode} ${a.city}`];
}

export type OpeningHoursBlock = {
  days: readonly string[];
  opens: string;
  closes: string;
};

const DAY_ORDER = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

/** «Mo–Sa 09:00–17:00». `null` ergibt einen leeren Text. */
export function formatOpeningHours(
  hours: ReadonlyArray<OpeningHoursBlock> | null | undefined,
): string {
  if (!hours?.length) return "";
  return hours
    .map((block) => {
      const indices = block.days
        .map((d) => DAY_ORDER.indexOf(d as (typeof DAY_ORDER)[number]))
        .filter((i) => i >= 0)
        .sort((a, b) => a - b);
      const ranges: string[] = [];
      let start = -1;
      let prev = -1;
      for (const i of indices) {
        if (start < 0) {
          start = i;
        } else if (i !== prev + 1) {
          ranges.push(start === prev ? DAY_ORDER[start] : `${DAY_ORDER[start]}–${DAY_ORDER[prev]}`);
          start = i;
        }
        prev = i;
      }
      if (start >= 0) {
        ranges.push(start === prev ? DAY_ORDER[start] : `${DAY_ORDER[start]}–${DAY_ORDER[prev]}`);
      }
      return `${ranges.join(", ")} ${block.opens}–${block.closes}`;
    })
    .join(", ");
}

export function pickupHoursText(): string {
  const formatted = formatOpeningHours(PICKUP.hours);
  return formatted
    ? `Abholzeiten: ${formatted}`
    : "Abholzeiten: nach Vereinbarung – wir melden uns, sobald die Bestellung bereit ist";
}

const SCHEMA_DAYS: Record<(typeof DAY_ORDER)[number], string> = {
  Mo: "Monday",
  Di: "Tuesday",
  Mi: "Wednesday",
  Do: "Thursday",
  Fr: "Friday",
  Sa: "Saturday",
  So: "Sunday",
};

/** Ohne Zeiten `undefined`, damit `prune` das Feld streicht. */
export function openingHoursSpecification(
  hours: ReadonlyArray<OpeningHoursBlock> | null | undefined,
): Record<string, unknown>[] | undefined {
  if (!hours?.length) return undefined;
  return hours.map((block) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: block.days
      .map((d) => SCHEMA_DAYS[d as (typeof DAY_ORDER)[number]])
      .filter(Boolean),
    opens: block.opens,
    closes: block.closes,
  }));
}

export function pickupMedusaAddress(contact: {
  firstName: string;
  lastName: string;
  company?: string;
  phone?: string;
}): {
  first_name: string;
  last_name: string;
  company?: string;
  address_1: string;
  address_2?: string;
  postal_code: string;
  city: string;
  country_code: string;
  phone?: string;
} {
  const a = PICKUP.address;
  return {
    first_name: contact.firstName,
    last_name: contact.lastName,
    company: contact.company,
    address_1: a.street,
    address_2: PICKUP.label,
    postal_code: a.postalCode,
    city: a.city,
    country_code: a.countryCode.toLowerCase(),
    phone: contact.phone,
  };
}
