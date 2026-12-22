import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClearCartOnMount } from "@/components/checkout/ClearCartOnMount";
import { TrackOrderCompleted } from "@/components/analytics/TrackOrderCompleted";
import { GoogleKundenrezensionen } from "@/components/GoogleKundenrezensionen";
import { formatPrice } from "@/lib/format";
import { getOrder } from "@/lib/checkout/order";
import { getKundenrezensionenMerchantId } from "@/lib/google-kundenrezensionen/server";
import { pickupAddressLines, pickupHoursText } from "@/lib/checkout/pickup";
import { PICKUP } from "@/lib/config";
import { getTenantContext } from "@/lib/tenant/context";
import styles from "@/components/checkout/checkout.module.css";

export const metadata: Metadata = {
  title: "Bestellung bestätigt",
  robots: { index: false, follow: false },
};

/**
 * Absichtlich ohne Anmeldung erreichbar: man kommt von der Bezahlseite zurück,
 * vielleicht mit abgelaufener Sitzung. Einziger Schutz ist die ID in der Adresse, darum
 * `noindex, nofollow` und nirgends öffentlich verlinkt.
 */
export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [order, tenant] = await Promise.all([getOrder(id), getTenantContext()]);
  if (!order) notFound();

  return (
    <div className={styles.confirmation}>
      {/* Das Cookie ist schon weg, der Zustand im Browser noch nicht. */}
      <ClearCartOnMount />

      {/* Anders als bei der Analyse gehört die E-Mail hier dazu: ohne sie kann Google
          niemanden einladen. */}
      <GoogleKundenrezensionen
        merchantId={getKundenrezensionenMerchantId()}
        domain={tenant.theme.domain}
        order={{
          id: order.id,
          displayId: order.displayId,
          email: order.email,
          countryCode: order.address?.countryCode,
          createdAt: order.createdAt,
          pickup: order.pickup,
          gtins: order.lines.map((l) => l.gtin),
        }}
      />

      {/* Nur einzelne Felder; E-Mail, Adresse und Telefon bleiben draussen
          (lib/analytics/events.ts). */}
      <TrackOrderCompleted
        orderId={order.id}
        displayId={order.displayId}
        total={order.total}
        subtotal={order.subtotal}
        shipping={order.shipping}
        currency={order.currency}
        lines={order.lines.map((l) => ({
          productHandle: l.productHandle,
          quantity: l.quantity,
        }))}
      />

      <p className="eyebrow">Bestellung {order.displayId || ""}</p>
      <h1 className={styles.confirmTitle}>Danke — das ist bestellt.</h1>
      <p className={styles.confirmText}>
        Wir haben deine Bestellung erhalten. Eine Bestätigung geht an{" "}
        <strong>{order.email}</strong>.{" "}
        {order.pickup ? (
          <>
            Du holst sie bei uns im Laden ab — wir melden uns per E-Mail
            {order.address?.phone ? (
              <>
                {" "}
                oder unter <strong>{order.address.phone}</strong>
              </>
            ) : null}
            , sobald sie abholbereit ist.
          </>
        ) : (
          <>Wir schicken dir ein E-Mail, sobald deine Bestellung unterwegs ist.</>
        )}
      </p>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Deine Artikel</h2>
        <ul className={styles.summaryList}>
          {order.lines.map((line) => (
            <li key={line.id} className={styles.summaryLine}>
              <span>
                {line.title}
                {line.variantTitle && ` · ${line.variantTitle}`}
                <span className={styles.summaryQty}> × {line.quantity}</span>
              </span>
              <span className="tnum">{formatPrice(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.totals}>
          <div>
            <dt>Zwischensumme</dt>
            <dd className="tnum">{formatPrice(order.subtotal)}</dd>
          </div>
          <div>
            <dt>{order.pickup ? "Abholung" : "Versand"}</dt>
            <dd className="tnum">
              {order.pickup
                ? formatPrice(0)
                : order.shipping === 0
                  ? "Gratis"
                  : formatPrice(order.shipping)}
            </dd>
          </div>
          <div className={styles.grand}>
            <dt>Total</dt>
            <dd className="tnum">{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </section>

      {order.pickup ? (
        // Bei Abholung ist die Lieferadresse der Laden selbst (lib/checkout/pickup.ts).
        <section className={styles.card} data-testid="pickup-info">
          <h2 className={styles.cardTitle}>{PICKUP.label}</h2>
          <address className={styles.address}>
            {order.address && (
              <>
                {order.address.firstName} {order.address.lastName}
                {order.address.phone && <> · {order.address.phone}</>}
                <br />
              </>
            )}
            {pickupAddressLines().map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
            {pickupHoursText()}
          </address>
          <p className={styles.muted}>{PICKUP.note}</p>
        </section>
      ) : order.address && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Lieferadresse</h2>
          <address className={styles.address}>
            {order.address.firstName} {order.address.lastName}
            <br />
            {order.address.company && (
              <>
                {order.address.company}
                <br />
              </>
            )}
            {order.address.address1}
            <br />
            {order.address.address2 && (
              <>
                {order.address.address2}
                <br />
              </>
            )}
            {order.address.postalCode} {order.address.city}
          </address>
        </section>
      )}

      <Link href="/" className={styles.secondaryCta}>
        Weiter einkaufen
      </Link>
    </div>
  );
}
