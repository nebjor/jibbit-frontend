import styles from "./SmokeCloud.module.css";

export type SmokeState = "hidden" | "grow" | "fade" | "gone";

/**
 * Zustände: `hidden` bereit, `grow` füllt den Bildschirm (--t-smoke-grow), `fade` gibt
 * das Logo frei (--t-logo-reveal), `gone` ist display: none.
 * Nur transform und opacity animieren, sonst ruckelt es auf dem Handy.
 */
export function SmokeCloud({ state }: { state: SmokeState }) {
  return (
    <div className={styles.smoke} data-state={state} aria-hidden="true">
      <div className={styles.cover} />
      <div className={styles.puff} />
      <div className={`${styles.puff} ${styles.puffB}`} />
      <div className={`${styles.puff} ${styles.puffC}`} />
      <div className={`${styles.puff} ${styles.puffD}`} />
      <div className={`${styles.puff} ${styles.puffE}`} />
      <div className={styles.wisp} />
      <div className={`${styles.wisp} ${styles.wispB}`} />
    </div>
  );
}
