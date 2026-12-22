"use client";

import type { ReactNode } from "react";
import { orderImagesForTier } from "@/lib/pricing";
import { useTierSelection } from "./TierSelection";
import styles from "@/app/products/[handle]/product.module.css";

/**
 * Wählt der Kunde eine Stufe mit eigenem Foto, rückt dieses nach vorn; ausgeblendet wird
 * nichts. Alle Bilder sind vorgerendert und werden nur per CSS umsortiert.
 */
export function TierGallery({
  images,
  imageByTier,
  hero,
  thumb,
}: {
  images: string[];
  /** «ab»-Menge -> Foto dieser Stufe. */
  imageByTier: Record<number, string>;
  /** Bildadresse -> vorgerendertes grosses Bild. */
  hero: Record<string, ReactNode>;
  /** Bildadresse -> vorgerendertes Vorschaubild. */
  thumb: Record<string, ReactNode>;
}) {
  const selection = useTierSelection();
  const ordered = orderImagesForTier(
    images,
    selection ? imageByTier[selection.tier] : undefined,
  );
  const active = ordered[0];
  const rest = ordered.slice(1);

  return (
    <>
      {images.map((src) => (
        <div key={src} hidden={src !== active}>
          {hero[src]}
        </div>
      ))}
      {images.length > 1 && (
        <div className={styles.thumbs}>
          {images.map((src) => {
            const pos = rest.indexOf(src);
            return (
              <div key={src} hidden={pos < 0} style={{ order: pos }}>
                {thumb[src]}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
