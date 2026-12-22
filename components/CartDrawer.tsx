"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { rabattLabel } from "@/lib/cart/rabattcode";
import { FreeShippingMeter } from "./FreeShippingMeter";
import { Price } from "./Price";
import { usePresence } from "./usePresence";
import { useScrollLock } from "./useScrollLock";
import { formatPrice } from "@/lib/format";
import { stepQuantity } from "@/lib/cart/plan";
import { exceedsStock, lineStockHint } from "@/lib/stock";
import styles from "./CartDrawer.module.css";

/**
 * Beim Schliessen bleibt die Schublade im DOM, bis die Transition durch ist
 * (`usePresence`), und ist so lange `inert`.
 * Preise kommen fertig von Medusa, hier wird nichts gerechnet.
 */
export function CartDrawer() {
  const {
    lines,
    subtotal,
    discount,
    codes,
    shipping,
    shippingIsEstimate,
    pickup,
    total,
    isOpen,
    closeCart,
    setQuantity,
    removeLine,
    count,
    isPending,
    error,
    notice,
  } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const presence = usePresence(isOpen, panelRef);

  // Beim Seitenwechsel sofort aushängen, sonst stünde die Schublade noch neben der
  // Bestellübersicht der Kasse im DOM.
  const pathname = usePathname();
  const finishRef = useRef(presence.finish);
  useEffect(() => {
    finishRef.current = presence.finish;
  });
  useEffect(() => {
    finishRef.current();
  }, [pathname]);

  const overStock = lines.some((l) => exceedsStock(l.quantity, l.availableQuantity));

  // Auch während der Schliess-Animation gesperrt: käme die Scrollleiste früher zurück,
  // spränge das Panel um ihre Breite.
  useScrollLock(presence.mounted);

  // `preventScroll`: das Panel steht anfangs ausserhalb des Bildes, der Fokus würde es
  // sonst vor der Transition hereinziehen.
  useEffect(() => {
    if (!isOpen || !presence.mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, presence.mounted, closeCart]);

  if (!presence.mounted) return null;

  return (
    <div
      className={styles.overlay}
      data-state={presence.state}
      inert={!isOpen || undefined}
    >
      <button
        className={styles.scrim}
        onClick={closeCart}
        aria-label="Warenkorb schliessen"
        tabIndex={-1}
      />
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Warenkorb"
        ref={panelRef}
        tabIndex={-1}
        onTransitionEnd={presence.onTransitionEnd}
      >
        <header className={styles.head}>
          <h2 className={styles.title}>
            Warenkorb{" "}
            <span className={styles.count}>{count} Artikel</span>
          </h2>
          <button
            className={styles.close}
            onClick={closeCart}
            aria-label="Schliessen"
          >
            &times;
          </button>
        </header>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}

        {lines.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>Noch nix drin.</p>
            <p className={styles.emptyText}>
              Kein Bock auf 6.&ndash; für Papers und Filter? Eben.
            </p>
            <Link href="/" className={styles.emptyCta} onClick={closeCart}>
              Zum Shop
            </Link>
          </div>
        ) : (
          <>
            <ul className={styles.list} data-busy={isPending ? "true" : "false"}>
              {lines.map((l) => (
                <li key={l.variantId} className={styles.line}>
                  <div className={styles.lineMain}>
                    <Link
                      href={`/products/${l.productHandle}`}
                      className={styles.lineTitle}
                      onClick={closeCart}
                    >
                      {l.title}
                    </Link>
                    {l.variantTitle && (
                      <p className={styles.lineVariant}>{l.variantTitle}</p>
                    )}
                    {exceedsStock(l.quantity, l.availableQuantity) && (
                      <p className={styles.stockHint} role="alert">
                        {lineStockHint(l.availableQuantity ?? 0)}
                      </p>
                    )}
                    <p className={styles.linePrice}>
                      <Price
                        price={l.unitPrice}
                        compareAt={l.compareAtUnitPrice}
                        size="sm"
                      />
                      {l.quantity > 1 && (
                        <span className={`${styles.lineTotal} tnum`}>
                          &times; {l.quantity} = {formatPrice(l.lineTotal)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className={styles.lineActions}>
                    <div className={styles.qty}>
                      <button
                        // Bei 1 gesperrt, entfernt wird nur über den eigenen Knopf.
                        onClick={() =>
                          setQuantity(l.variantId, stepQuantity(l.quantity, -1))
                        }
                        disabled={isPending || l.quantity <= 1}
                        aria-label={`Menge von ${l.title} verringern`}
                      >
                        &minus;
                      </button>
                      <span className="tnum" aria-live="polite">
                        {l.quantity}
                      </span>
                      <button
                        onClick={() =>
                          setQuantity(l.variantId, stepQuantity(l.quantity, 1))
                        }
                        disabled={
                          isPending ||
                          (typeof l.availableQuantity === "number" &&
                            l.quantity >= l.availableQuantity)
                        }
                        aria-label={`Menge von ${l.title} erhöhen`}
                      >
                        +
                      </button>
                    </div>
                    <button
                      className={styles.remove}
                      onClick={() => removeLine(l.variantId)}
                      disabled={isPending}
                    >
                      Entfernen
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <footer className={styles.foot}>
              <FreeShippingMeter />
              <dl className={styles.totals}>
                <div>
                  <dt>Zwischensumme</dt>
                  <dd className="tnum">{formatPrice(subtotal)}</dd>
                </div>
                {discount > 0 && (
                  <div className={styles.discount}>
                    <dt>{rabattLabel(codes)}</dt>
                    <dd className="tnum">&minus;{formatPrice(discount)}</dd>
                  </div>
                )}
                <div>
                  <dt>
                    {pickup ? "Abholung" : "Versand"}
                    {shippingIsEstimate && !pickup && (
                      <span className={styles.estimate}> (geschätzt)</span>
                    )}
                  </dt>
                  <dd className="tnum">
                    {pickup
                      ? formatPrice(0)
                      : shipping === 0
                        ? "Gratis"
                        : formatPrice(shipping)}
                  </dd>
                </div>
                <div className={styles.grand}>
                  <dt>Total</dt>
                  <dd className="tnum">{formatPrice(total)}</dd>
                </div>
              </dl>
              {overStock ? (
                <button type="button" className={styles.checkout} disabled>
                  Zur Kasse
                </button>
              ) : (
                <Link
                  href="/checkout"
                  className={styles.checkout}
                  onClick={closeCart}
                >
                  Zur Kasse
                </Link>
              )}
              {shippingIsEstimate && !pickup && (
                <p className={styles.soon}>
                  Versandkosten werden an der Kasse definitiv berechnet.
                </p>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
