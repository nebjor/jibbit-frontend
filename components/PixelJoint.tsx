import styles from "./PixelJoint.module.css";

/**
 * `loading` ist ein Sprite-Sheet mit CSS `steps()` und kein APNG: das liesse sich bei
 * `prefers-reduced-motion` nicht anhalten. `error` ist absichtlich statisch, dort
 * arbeitet nichts mehr (tools/pixel-art/).
 * Dekorativ; was lädt oder fehlt, sagt die Aufrufstelle als Text.
 * `px` muss ganzzahlig sein, sonst werden die Pixel ungleich gross.
 */
export function PixelJoint({
  variant,
  px = 2,
  className,
}: {
  variant: "loading" | "error";
  px?: 2 | 3;
  className?: string;
}) {
  const cls = [
    styles.joint,
    variant === "loading" ? styles.loading : styles.stub,
    px === 3 ? styles.px3 : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (variant === "error") {
    // Am Bildoptimierer vorbei: 278 Byte Pixel-Art würden dort nur grösser.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/loader/joint-stub.png" alt="" aria-hidden="true" className={cls} />;
  }

  return <span aria-hidden="true" className={cls} />;
}
