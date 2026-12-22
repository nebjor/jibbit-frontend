/**
 * Macht aus Medusas englischem Bestandsfehler eine Meldung mit Artikel und verfügbarer
 * Menge.
 */

import type { CartLineView } from "./types";

const INSUFFICIENT = [
  /required inventory/i,
  /insufficient inventory/i,
  /out of stock/i,
  /not enough (stock|inventory)/i,
];

export function messageOfError(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const m = (error as { message?: unknown }).message;
    if (typeof m === "string") return m;
  }
  return "";
}

export function isInsufficientInventory(error: unknown): boolean {
  const message = messageOfError(error);
  return INSUFFICIENT.some((p) => p.test(message));
}

type StockLine = Pick<
  CartLineView,
  "variantId" | "title" | "variantTitle" | "quantity" | "availableQuantity"
>;

function label(line: StockLine): string {
  return line.variantTitle ? `${line.title} (${line.variantTitle})` : line.title;
}

function lineSentence(line: StockLine): string {
  const avail = line.availableQuantity;
  if (typeof avail !== "number") {
    return `Von «${label(line)}» ist nicht mehr genug an Lager.`;
  }
  return avail <= 0
    ? `«${label(line)}» ist ausverkauft.`
    : `Von «${label(line)}» sind nur noch ${avail} Stück verfügbar.`;
}

/**
 * `null` bei anderen Fehlern. Nennt Medusa keine Variante, werden alle Positionen über
 * dem Bestand aufgezählt.
 */
export function describeInsufficientInventory(
  error: unknown,
  lines: readonly StockLine[],
): string | null {
  if (!isInsufficientInventory(error)) return null;

  const named = new Set(messageOfError(error).match(/variant_[0-9A-Za-z]+/g) ?? []);
  let culprits = lines.filter((l) => named.has(l.variantId));
  if (!culprits.length) {
    culprits = lines.filter(
      (l) => typeof l.availableQuantity === "number" && l.quantity > l.availableQuantity,
    );
  }

  const tail = "Bitte passe die Menge im Warenkorb an.";
  if (!culprits.length) {
    return `Von mindestens einem Artikel ist nicht mehr genug an Lager. ${tail}`;
  }
  return `${culprits.map(lineSentence).join(" ")} ${tail}`;
}
