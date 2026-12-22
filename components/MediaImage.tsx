"use client";

import Image from "next/image";
import { useState } from "react";
import { PixelJoint } from "./PixelJoint";
import styles from "./MediaImage.module.css";

/**
 * Client-Komponente wegen `onLoad` und `onError`.
 * Die Ladeanimation gibt es nur auf dem Hauptbild und erst nach `--loader-delay`: kurz
 * aufblitzend wirkte die Seite langsamer. Die Verzögerung ist CSS und läuft auch während
 * der Hydration.
 * Der Fehlerzustand heisst «Bild kommt nicht an». Produkte ohne Foto bekommen den
 * Platzhalter in ProductImage.
 */
export function MediaImage({
  src,
  alt,
  sizes,
  priority = false,
  unoptimized = false,
  imgClassName,
  showLoader = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  unoptimized?: boolean;
  imgClassName?: string;
  showLoader?: boolean;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  if (state === "failed") {
    return (
      <span className={styles.media} role="img" aria-label={alt}>
        <span className={styles.broken} aria-hidden="true">
          <PixelJoint variant="error" />
          <span className={styles.brokenText}>Bild liess sich nicht laden</span>
        </span>
      </span>
    );
  }

  return (
    <span className={styles.media} aria-busy={state === "loading" || undefined}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={imgClassName}
        priority={priority}
        unoptimized={unoptimized}
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
      />
      {showLoader && state === "loading" && (
        <span className={styles.wait} aria-hidden="true">
          <PixelJoint variant="loading" />
        </span>
      )}
    </span>
  );
}
