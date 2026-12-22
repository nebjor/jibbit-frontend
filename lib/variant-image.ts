/**
 * Welches Produktbild gehört zu welcher Variante? Ein `thumbnail`, das nicht am Produkt
 * hängt, wird ignoriert; ohne eigenes Bild gilt das erste.
 */

import type { ProductView } from "./types";
import { defaultVariant } from "./pricing";

export interface HeroGallery {
  /** Ohne Doppelte, das erste Produktbild zuerst. */
  slides: string[];
  /** Nur Varianten mit gültigem eigenem Bild. */
  srcByVariant: Record<string, string>;
  /** Bild der vorgewählten Variante; rendert der Server und bekommt `priority`. */
  initialSrc: string | undefined;
  /** Für Varianten ohne eigenes Bild. */
  defaultSrc: string | undefined;
  /** Nur bei mehreren Varianten und mindestens zwei verschiedenen Bildern. */
  interactive: boolean;
}

export function heroGallery(
  product: Pick<ProductView, "images" | "variants">,
): HeroGallery {
  const defaultSrc: string | undefined = product.images[0];
  const known = new Set(product.images);

  const srcByVariant: Record<string, string> = {};
  for (const v of product.variants) {
    if (v.image && known.has(v.image)) srcByVariant[v.id] = v.image;
  }

  const slides: string[] = [];
  for (const src of [defaultSrc, ...Object.values(srcByVariant)]) {
    if (src && !slides.includes(src)) slides.push(src);
  }

  const preselected = defaultVariant(product.variants);
  const initialSrc = (preselected && srcByVariant[preselected.id]) ?? defaultSrc;

  const interactive = product.variants.length > 1 && slides.length > 1;

  return { slides, srcByVariant, initialSrc, defaultSrc, interactive };
}
