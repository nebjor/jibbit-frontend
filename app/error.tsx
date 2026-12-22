"use client";

import { useEffect } from "react";
import Link from "next/link";
import { PixelJoint } from "@/components/PixelJoint";
import styles from "./error.module.css";

/**
 * `unstable_retry` ist in dieser Next-Version der dokumentierte Weg, `reset` der
 * Rückfall. Der Joint ist absichtlich statisch: hier arbeitet nichts mehr.
 */
export default function Error({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    // In Produktion ist die Meldung geschwärzt; über den digest findet man sie im
    // Serverlog.
    console.error(error);
  }, [error]);

  const retry = unstable_retry ?? reset;

  return (
    <div className={`page ${styles.wrap}`}>
      <PixelJoint variant="error" px={3} className={styles.joint} />
      <div>
        <p className="eyebrow">Fehler</p>
        <h1 className={styles.title}>Da ist was ausgegangen</h1>
        <p className={styles.text}>
          Die Seite liess sich gerade nicht laden. Das liegt an uns, nicht an
          dir — ein neuer Versuch hilft oft schon.
        </p>
        <div className={styles.actions}>
          {retry && (
            <button type="button" className={styles.cta} onClick={() => retry()}>
              Nochmal versuchen
            </button>
          )}
          <Link href="/" className={styles.alt}>
            Zum Shop
          </Link>
        </div>
      </div>
    </div>
  );
}
