import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";
import { TrackCheckoutStarted } from "@/components/analytics/TrackCheckoutStarted";
import { getAddresses, getCurrentCustomer } from "@/lib/auth/customer";
import { readSessionToken } from "@/lib/auth/session";
import { readCartState } from "@/lib/cart/server";
import { requiresAccount } from "@/lib/checkout/account-requirement";
import { pickPrefillAddress } from "@/lib/checkout/prefill";
import type { CheckoutAddress } from "@/lib/cart/types";

export const metadata: Metadata = {
  title: "Kasse",
  robots: { index: false, follow: false },
};

/**
 * Ob eine Anmeldung nötig ist, entscheidet lib/checkout/account-requirement.ts. Der
 * Warenkorb hat ein eigenes Cookie und übersteht den Umweg über die Anmeldung.
 * Geprüft wird nur das Sitzungscookie, nicht das Backend: ein Netzwerkfehler soll
 * niemanden zur Anmeldung schicken.
 */
export default async function CheckoutPage() {
  const cart = await readCartState();

  if (cart.count === 0) redirect("/");

  const sessionToken = await readSessionToken();

  if (requiresAccount() && !sessionToken) {
    redirect(`/konto/anmelden?next=${encodeURIComponent("/checkout")}`);
  }

  // Was der Warenkorb schon weiss, hat Vorrang.
  let prefillEmail: string | null = null;
  let prefillAddress: CheckoutAddress | null = null;
  if (sessionToken && (!cart.email || !cart.address)) {
    const customer = await getCurrentCustomer();
    if (customer) {
      prefillEmail = customer.email || null;
      const addresses = await getAddresses();
      prefillAddress = pickPrefillAddress(addresses, customer);
    }
  }

  return (
    <>
      {/* Ohne E-Mail und Adresse (lib/analytics/events.ts). */}
      <TrackCheckoutStarted
        itemCount={cart.count}
        goodsValue={cart.subtotal}
        currency={cart.currency}
        products={cart.lines.map((l) => l.productHandle)}
      />
      <CheckoutFlow
        initialCart={cart}
        prefillEmail={prefillEmail}
        prefillAddress={prefillAddress}
      />
    </>
  );
}
