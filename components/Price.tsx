import { formatAmount, discountPercent } from "@/lib/format";
import styles from "./Price.module.css";

/** Rot nur bei einer echten Ersparnis. */
export function Price({
  price,
  compareAt,
  size = "md",
  currency = "CHF",
  unit,
}: {
  price: number;
  compareAt?: number;
  size?: "xs" | "sm" | "md" | "lg";
  currency?: string;
  unit?: string;
}) {
  const pct = discountPercent(price, compareAt);
  const onSale = pct > 0 && compareAt != null;

  return (
    <span className={`${styles.wrap} ${styles[size]}`}>
      <span className={`${styles.current} ${onSale ? styles.sale : ""} tnum`}>
        <span className={styles.cur}>{currency}</span>
        {formatAmount(price)}
        {unit && <span className={styles.unit}> / {unit}</span>}
      </span>
      {onSale && (
        <>
          <s className={`${styles.was} tnum`}>{formatAmount(compareAt)}</s>
          {(size === "md" || size === "lg") && <SaveBadge percent={pct} />}
          <span className="srOnly">
            Reduziert von {formatAmount(compareAt)} Franken auf{" "}
            {formatAmount(price)} Franken
          </span>
        </>
      )}
    </span>
  );
}

export function SaveBadge({ percent }: { percent: number }) {
  return <span className={styles.badge}>&minus;{percent}%</span>;
}
