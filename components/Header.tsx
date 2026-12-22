import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "./Logo";
import { CartButton } from "./CartButton";
import { AccountLink } from "./AccountLink";
import { CategoryNav } from "./CategoryNav";
import { SearchBar } from "./search/SearchBar";
import { AktionsBannerSlot } from "./AktionsBannerSlot";
import { getCategories } from "@/lib/data";
import { PRICE_CLAIM, SHIPPING, STORE } from "@/lib/config";
import { formatPrice } from "@/lib/format";
import styles from "./Header.module.css";

/**
 * Die Reihenfolge im DOM entspricht der sichtbaren, damit die Tab-Reihenfolge nicht
 * springt. Angeordnet wird über Grid-Areas in Header.module.css.
 */
export async function Header() {
  const categories = await getCategories();

  return (
    <>
      <div className={styles.promo}>
        <p className="page">
          <strong>{PRICE_CLAIM.short}</strong> &middot; Gratisversand ab{" "}
          <strong className="tnum">
            {formatPrice(SHIPPING.freeThreshold)}
          </strong>
          <span className={styles.promoExtra}>
            {" "}
            &middot; Versand aus der Schweiz &middot; TWINT &amp; Kreditkarte
          </span>
        </p>
      </div>

      <AktionsBannerSlot />

      <header className={styles.header}>
        <div className={`page ${styles.bar}`}>
          <Link
            href="/"
            className={styles.brand}
            /* IntroOverlay.tsx misst diese Position; intro-global.css versteckt das
               Logo, bis das Intro-Logo gelandet ist. */
            data-intro-logo-target
            aria-label={`${STORE.name} — Startseite`}
          >
            <Logo size="md" />
          </Link>

          <SearchBar />

          <div className={styles.actions}>
            <AccountLink />
            <CartButton />
          </div>

          {/* Suspense wegen useSearchParams: ein statischer Prerender-Pfad bräche sonst
              den Build. */}
          <Suspense fallback={null}>
            <CategoryNav categories={categories} />
          </Suspense>
        </div>
      </header>
    </>
  );
}
