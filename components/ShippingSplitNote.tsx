import { SHIPPING } from "@/lib/config";
import { formatPrice } from "@/lib/format";
import styles from "./ShippingSplitNote.module.css";

function short(amount: number): string {
  return Number.isInteger(amount) ? `${amount}.–` : amount.toFixed(2);
}

/**
 * ⚠️ Kein «statt 9.–»: das wäre ein befristeter Preisvergleich mit dem früheren
 * Versandpreis (PBV Art. 16). Die 9.– stehen als Porto da. Siehe docs/legal-review.md,
 * B10.
 */
export function ShippingSplitNote({ className }: { className?: string }) {
  if (SHIPPING.rate >= SHIPPING.postage) return null;
  return (
    <p className={[styles.note, className].filter(Boolean).join(" ")}>
      Wir teilen das Paketporto ({short(SHIPPING.postage)}) mit dir: du
      zahlst nur{" "}
      <strong className="tnum">{formatPrice(SHIPPING.rate)}</strong>
    </p>
  );
}
