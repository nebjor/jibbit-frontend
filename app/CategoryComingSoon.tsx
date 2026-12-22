import Link from "next/link";
import styles from "./page.module.css";

/**
 * Für jede Kategorie ohne Produkte: sie werden im Admin oft angelegt, bevor die Ware da
 * ist. Darum «bald verfügbar» und nicht «nichts gefunden».
 */
export function CategoryComingSoon({ categoryName }: { categoryName: string }) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.emptyTitle}>Bald verfügbar</h2>
      <p>
        {categoryName} nehmen wir gerade ins Sortiment auf — die ersten
        Artikel sind bald da. Schau in der Zwischenzeit im übrigen Shop
        vorbei.
      </p>
      <Link href="/" className={styles.emptyCta}>
        Zum ganzen Sortiment
      </Link>
    </div>
  );
}
