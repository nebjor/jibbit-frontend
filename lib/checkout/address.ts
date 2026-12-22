/**
 * Damit die Kundin eine Meldung am Feld sieht statt einer englischen vom Backend. Medusa
 * prüft trotzdem nochmals.
 */

import type { CheckoutAddress } from "@/lib/cart/types";

/** Leer heisst gültig. */
export type AddressErrors = Partial<
  Record<keyof CheckoutAddress | "email", string>
>;

export const SUPPORTED_COUNTRIES = [
  { code: "ch", label: "Schweiz" },
  { code: "li", label: "Liechtenstein" },
] as const;

/**
 * Absichtlich locker: strengere Muster lehnen gültige Adressen ab, und jede Ablehnung
 * kostet eine Bestellung.
 */
function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function looksLikePostalCode(value: string, countryCode: string): boolean {
  if (countryCode === "ch" || countryCode === "li") {
    return /^\d{4}$/.test(value);
  }
  return value.trim().length >= 3;
}

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return "E-Mail-Adresse fehlt.";
  if (!looksLikeEmail(trimmed)) return "Diese E-Mail-Adresse sieht nicht gültig aus.";
  return undefined;
}

export function validateAddress(
  address: CheckoutAddress,
  email: string,
): AddressErrors {
  const errors: AddressErrors = {};

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (!address.firstName.trim()) errors.firstName = "Vorname fehlt.";
  if (!address.lastName.trim()) errors.lastName = "Nachname fehlt.";
  if (!address.address1.trim()) errors.address1 = "Strasse und Nummer fehlen.";
  if (!address.city.trim()) errors.city = "Ort fehlt.";

  const country = address.countryCode.trim().toLowerCase();
  if (!SUPPORTED_COUNTRIES.some((c) => c.code === country)) {
    errors.countryCode = "Wir liefern derzeit nur in die Schweiz und nach Liechtenstein.";
  }

  const postalCode = address.postalCode.trim();
  if (!postalCode) {
    errors.postalCode = "PLZ fehlt.";
  } else if (!looksLikePostalCode(postalCode, country)) {
    errors.postalCode = "Die PLZ besteht aus vier Ziffern.";
  }

  return errors;
}

/** Telefon ist hier Pflicht: wer die Ware bereitlegt, muss nachfragen können. */
export function validatePickupContact(
  address: Pick<CheckoutAddress, "firstName" | "lastName" | "phone">,
  email: string,
): AddressErrors {
  const errors: AddressErrors = {};

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (!address.firstName.trim()) errors.firstName = "Vorname fehlt.";
  if (!address.lastName.trim()) errors.lastName = "Nachname fehlt.";
  const phone = address.phone?.trim() ?? "";
  if (!phone) {
    errors.phone = "Telefonnummer fehlt — für Rückfragen zur Abholung.";
  } else if (phone.replace(/\D/g, "").length < 9) {
    errors.phone = "Diese Telefonnummer sieht nicht vollständig aus.";
  }

  return errors;
}

export function hasErrors(errors: AddressErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Leere Felder weglassen, sonst speichert Medusa leere Texte. */
export function normalizeAddress(address: CheckoutAddress): CheckoutAddress {
  const optional = (value: string | undefined) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  };
  return {
    firstName: address.firstName.trim(),
    lastName: address.lastName.trim(),
    company: optional(address.company),
    address1: address.address1.trim(),
    address2: optional(address.address2),
    postalCode: address.postalCode.trim(),
    city: address.city.trim(),
    countryCode: address.countryCode.trim().toLowerCase(),
    phone: optional(address.phone),
  };
}

export const EMPTY_ADDRESS: CheckoutAddress = {
  firstName: "",
  lastName: "",
  company: "",
  address1: "",
  address2: "",
  postalCode: "",
  city: "",
  countryCode: "ch",
  phone: "",
};
