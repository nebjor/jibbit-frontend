/**
 * Im Admin sind die GTIN-Felder freier Text, darum wird hier nochmals geprüft. Ungültig
 * oder fehlend: NICHTS ausgeben. Mit einer falschen Nummer ordnet Google das Angebot
 * einem fremden Artikel zu.
 */

const GTIN_LENGTHS = [8, 12, 13, 14];

/** GS1-Prüfziffer: von rechts abwechselnd mit 3 und 1 gewichtet. */
export function isValidGtin(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return false;
  if (!GTIN_LENGTHS.includes(value.length)) return false;
  // Lauter Nullen bestehen die Prüfung, sind aber ein Platzhalter.
  if (/^0+$/.test(value)) return false;

  const digits = [...value].map(Number);
  const check = digits.pop()!;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/**
 * Entfernt nur Leerzeichen und Bindestriche («8 595134 501285»). Alles andere wird
 * verworfen, nicht repariert.
 */
export function normalizeGtin(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.replace(/[\s-]/g, "");
  return isValidGtin(cleaned) ? cleaned : undefined;
}

export type GtinProperty = "gtin8" | "gtin12" | "gtin13" | "gtin14";

/** Google empfiehlt die genaue Eigenschaft statt des allgemeinen `gtin`. */
export function gtinProperty(gtin: string): GtinProperty {
  return `gtin${gtin.length}` as GtinProperty;
}
