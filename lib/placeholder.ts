/**
 * Beschriftung der Kachel für Produkte ohne Foto. Marke und Warenart werden aus dem
 * Namen abgeleitet, weil sie im Backend oft fehlen.
 */

import type { CategoryHandle } from "./types";

/** Nach Länge geprüft: «Zig Zag» muss vor «Zig» greifen. */
const BRANDS = [
  "Black Leaf",
  "Zig Zag",
  "Greengo",
  "Elements",
  "Smoking",
  "PURIZE",
  "Kailar",
  "Gizeh",
  "Angel",
  "dubi",
  "OCB",
  "RAW",
];

/**
 * Die Reihenfolge zählt: «Papers mit Filter» ist ein Blättchen, und «Aktivkohlefilter»
 * darf nicht zu «Filter» werden.
 */
const KINDS: [RegExp, string][] = [
  [/aschenbecher|ashtray/i, "Aschenbecher"],
  [/aktivkohlefilter/i, "Aktivkohlefilter"],
  [/\brolls?\b/i, "Rolls"],
  [/\bpapers?\b|\bkurz\b|gizeh|heftchen|blättchen/i, "Papers"],
  [/filter|\btips?\b/i, "Filter"],
];

/** Nur für die Stammkategorien, andere Handles macht `kindLabel` lesbar. */
const CATEGORY_LABELS: Record<string, string> = {
  papers: "Papers",
  filter: "Filter",
  zubehoer: "Zubehör",
};

/**
 * Hersteller, mit dem der Titel BEGINNT. Strenger als `brandLabel`, weil der Wert als
 * `brand` an Google geht: eine falsche Marke ist dort eine Falschangabe.
 */
export function knownBrand(title: string): string | undefined {
  const start = title.trim();
  return BRANDS.find((b) =>
    new RegExp(`^${b.replace(/\s+/g, "[\\s-]*")}(\\W|$)`, "i").test(start),
  );
}

/** Eine im Admin gepflegte Marke geht vor. */
export function brandLabel(title: string, brand?: string): string {
  if (brand?.trim()) return brand.trim();

  const found = BRANDS.find((b) =>
    new RegExp(`(^|\\W)${b.replace(/\s+/g, "\\s+")}(\\W|$)`, "i").test(title),
  );
  if (found) return found;

  // Unbekannter Hersteller: das erste Wort ist besser als eine leere Fläche.
  return title.trim().split(/\s+/)[0] ?? "";
}

export function kindLabel(title: string, categoryHandle: CategoryHandle): string {
  const match = KINDS.find(([pattern]) => pattern.test(title));
  if (match) return match[1];
  // «filter-tips» -> «Filter Tips». Wortweise statt mit \b\w, weil \w keine Umlaute
  // kennt.
  return (
    CATEGORY_LABELS[categoryHandle] ??
    categoryHandle
      .replace(/-+/g, " ")
      .split(" ")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
      .join(" ")
  );
}
