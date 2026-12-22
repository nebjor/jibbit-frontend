/**
 * Eine Variante: kein Element. Verpackungseinheit: Knöpfe, weil dort «Bestes Angebot»
 * und Stückpreis mitlaufen. Alles andere (Grösse, Farbe): Auswahlliste.
 */

import type { ProductVariantView } from "./types";

export type VariantControl = "none" | "buttons" | "select";

const PACK_OPTION = /^(verpackungseinheit|packung|gebinde)$/i;

export const FALLBACK_OPTION_LABEL = "Variante";

export function variantControl(
  variants: ReadonlyArray<Pick<ProductVariantView, "packType" | "unitsPerPack">>,
  optionTitle?: string,
): VariantControl {
  if (variants.length < 2) return "none";
  const title = optionTitle?.trim();
  if (title) return PACK_OPTION.test(title) ? "buttons" : "select";
  // Optionsname unbekannt: die Gebinde-Daten entscheiden.
  const isPackSize = variants.some((v) => v.packType !== "single" || v.unitsPerPack > 1);
  return isPackSize ? "buttons" : "select";
}

export function variantLabel(optionTitle?: string): string {
  return optionTitle?.trim() || FALLBACK_OPTION_LABEL;
}

/** «100 g – CHF 6.90» oder «100 g – ausverkauft». */
export function variantOptionText(
  variant: Pick<ProductVariantView, "title" | "price" | "inStock">,
  formatPrice: (amount: number) => string,
): string {
  return `${variant.title} – ${variant.inStock ? formatPrice(variant.price) : "ausverkauft"}`;
}
