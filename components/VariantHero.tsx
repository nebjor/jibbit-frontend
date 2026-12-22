"use client";

import type { ReactNode } from "react";
import { useVariantSelection } from "./VariantSelection";

/**
 * Blendet nur um: alle Bilder kommen fertig vom Server, damit das erste schon im HTML
 * steht (LCP).
 */
export function VariantHero({
  slides,
  srcByVariant,
  defaultSrc,
}: {
  /** Eines je Bildadresse (lib/variant-image.ts). */
  slides: { src: string; node: ReactNode }[];
  /** Varianten ohne Eintrag zeigen `defaultSrc`. */
  srcByVariant: Record<string, string>;
  defaultSrc: string;
}) {
  const selection = useVariantSelection();
  const active =
    (selection?.selectedId ? srcByVariant[selection.selectedId] : undefined) ??
    defaultSrc;

  return (
    <>
      {slides.map((s) => (
        <div key={s.src} hidden={s.src !== active}>
          {s.node}
        </div>
      ))}
    </>
  );
}
