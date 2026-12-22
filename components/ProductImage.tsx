import type { ProductView } from "@/lib/types";
import { MediaImage } from "./MediaImage";
import { toMediaSrc } from "@/lib/media";
import { brandLabel, kindLabel } from "@/lib/placeholder";
import { getTenantContext } from "@/lib/tenant/context";
import { STORE } from "@/lib/config";
import { ausverkauftText } from "@/lib/stock";
import styles from "./ProductImage.module.css";

/**
 * Ohne Foto erscheint eine Kachel aus Marke und Warenart (lib/placeholder.ts),
 * absichtlich kein Fehlerbild. Sie trägt denselben Text wie das `alt` eines Fotos; die
 * sichtbaren Wörter sind `aria-hidden`, sonst läse ein Screenreader alles doppelt.
 */

export type ProductImageVariant = "card" | "hero" | "thumb";

/**
 * Ohne `sizes` nimmt `next/image` bei `fill` 100vw an und lädt viel zu grosse Bilder.
 * Die Werte folgen den Spalten in app/page.module.css (card) und product.module.css
 * (hero, thumb).
 */
const SIZES: Record<ProductImageVariant, string> = {
  card: "(min-width: 1100px) 296px, (min-width: 640px) 32vw, 48vw",
  hero: "(min-width: 900px) 620px, 100vw",
  thumb: "(min-width: 900px) 150px, 24vw",
};

/**
 * Löst den Mandanten selbst auf: sein Host gehört in die Bildadresse
 * (app/media/[...path]/route.ts).
 */
export async function ProductImage({
  src,
  alt,
  product,
  variant = "card",
  priority = false,
  ausverkauft = false,
  className,
}: {
  src?: string;
  alt: string;
  /** Für den Platzhalter. */
  product: Pick<ProductView, "title" | "brand" | "categoryHandle">;
  variant?: ProductImageVariant;
  /** Für das LCP-Bild. */
  priority?: boolean;
  ausverkauft?: boolean;
  className?: string;
}) {
  const cls = [styles.frame, ausverkauft && styles.ausverkauft, className].filter(Boolean).join(" ");
  const banner = ausverkauft ? (
    <span className={styles.banner}>
      <span>{ausverkauftText(STORE.locale)}</span>
    </span>
  ) : null;

  if (!src) {
    return (
      <div className={cls}>
        <div className={styles.placeholder} role="img" aria-label={alt}>
          <span className={styles.brand}>
            {brandLabel(product.title, product.brand)}
          </span>
          <span className={styles.rule} />
          <span className={styles.kind}>
            {kindLabel(product.title, product.categoryHandle)}
          </span>
        </div>
        {banner}
      </div>
    );
  }

  const tenant = await getTenantContext();
  const { src: url, unoptimized } = toMediaSrc(src, tenant.host);

  return (
    <div className={cls}>
      {/* `fill` statt fester Masse, weil Medusa zu einem Bild nur die Adresse liefert. */}
      <MediaImage
        src={url}
        alt={alt}
        sizes={SIZES[variant]}
        imgClassName={styles.img}
        priority={priority}
        unoptimized={unoptimized}
        showLoader={variant === "hero"}
      />
      {banner}
    </div>
  );
}
