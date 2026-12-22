import { PixelJoint } from "@/components/PixelJoint";
import styles from "./PageLoading.module.css";

/**
 * Absichtlich kein loading.tsx im Wurzelverzeichnis: Next sendete dann 200, bevor
 * notFound() ein 404 setzen kann. Startseite und Produktseite nutzen es darum als
 * Suspense-Fallback innerhalb der Seite.
 * Erscheint erst nach `--loader-delay` (reines CSS), sonst blitzt es bei schnellen
 * Wechseln nur auf.
 */
export function PageLoading() {
  return (
    <div className={`page ${styles.wrap}`} role="status">
      <div className={styles.reveal}>
        <PixelJoint variant="loading" px={3} />
        <p className={styles.text}>Lädt&hellip;</p>
      </div>
    </div>
  );
}
