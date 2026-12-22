/**
 * Die Schritte der Kasse in der Reihenfolge, die Medusa verlangt: Adresse und Lieferart,
 * Zahlung (lib/checkout/payment.ts), Bestellung.
 * Ob ein Konto Pflicht ist, entscheidet app/checkout/page.tsx. Die Schritte hier laufen
 * mit und ohne Anmeldung.
 */

import "server-only";

import type Medusa from "@medusajs/js-sdk";
import type { HttpTypes } from "@medusajs/types";
import { toCartState } from "@/lib/cart/adapter";
import { refreshAktionIfNeeded } from "@/lib/cart/aktion-refresh";
import {
  MELDUNG_CODE_ANMELDEN,
  MELDUNG_CODE_ENTFALLEN,
  MELDUNG_CODE_FEHLT,
  MELDUNG_CODE_NICHT_EINLOESBAR,
  MELDUNG_CODE_UNBEKANNT,
  MELDUNG_TOTAL_GEAENDERT,
  eingeloesteCodes,
  normalisiereCode,
} from "@/lib/cart/rabattcode";
import {
  describeInsufficientInventory,
  isInsufficientInventory,
} from "@/lib/cart/stock-error";
import {
  CART_FIELDS,
  cartContext,
  clearCartId,
  currentCartId,
  describeCartFailure,
  logCartError,
  recoverStaleCart,
  withStock,
  type CartContext,
} from "@/lib/cart/server";
import {
  EMPTY_CART,
  type CartActionResult,
  type CartState,
  type CheckoutAddress,
} from "@/lib/cart/types";
import { readSessionToken } from "@/lib/auth/session";
import {
  hasErrors,
  normalizeAddress,
  validateAddress,
  validatePickupContact,
  type AddressErrors,
} from "./address";
import { attachCartToCustomer, saveAddressToAccount } from "./customer";
import { PaymentSetupError, preparePayment } from "./payment";
import {
  deliveryChoiceOf,
  pickupMedusaAddress,
  type DeliveryChoice,
} from "./pickup";
import { pickShippingOption } from "./shipping-choice";

const NO_CART =
  "Dein Warenkorb ist leer oder abgelaufen. Bitte lege die Artikel neu in den Warenkorb.";

const NO_SHIPPING =
  "An diese Adresse können wir gerade nicht liefern. Bitte prüfe die Adresse oder schreib uns — wir helfen weiter.";

const NO_PICKUP =
  "Die Abholung im Laden ist gerade nicht verfügbar. Bitte wähle die Lieferung oder schreib uns.";

class NoShippingOptionError extends Error {
  constructor(readonly choice: DeliveryChoice) {
    super(`no ${choice} option`);
  }
}

export type PlaceOrderResult =
  | { kind: "order"; orderId: string }
  | { kind: "redirect"; url: string }
  /** `cart`: gesetzt, wenn sich der Warenkorb dabei geändert hat — diesen zeigen. */
  | { kind: "error"; message: string; cart?: CartState };

interface LiveCart {
  cart: HttpTypes.StoreCart;
  sdk: Medusa;
  ctx: CartContext;
}

/** Meldung zu einem Bestandsfehler (Exception oder Text von `complete`), sonst `null`. */
async function stockMessage(live: LiveCart, error: unknown): Promise<string | null> {
  if (!isInsufficientInventory(error)) return null;
  const state = await withStock(live.sdk, toCartState(live.cart));
  return describeInsufficientInventory(error, state.lines);
}

async function loadCart(): Promise<LiveCart | null> {
  const ctx = await cartContext();
  const cartId = await currentCartId();
  if (!ctx || !cartId) return null;

  try {
    const { cart: geladen } = await ctx.sdk.store.cart.retrieve(cartId, {
      fields: CART_FIELDS,
    });
    if (geladen.completed_at) return null;
    // Der bezahlte Betrag muss dem angezeigten entsprechen, darum die Aktion auch hier
    // nachziehen.
    const cart = await refreshAktionIfNeeded(ctx.sdk, geladen, CART_FIELDS);
    return { cart, sdk: ctx.sdk, ctx };
  } catch (error) {
    logCartError("checkout:retrieve", error);
    return null;
  }
}

export type SaveAddressResult =
  | { ok: true; cart: CartState; notice?: string }
  /** Gesetzt, wenn der Warenkorb dabei neu gebaut wurde. */
  | { ok: false; message?: string; errors: AddressErrors; cart?: CartState };

export async function saveContactAndAddress(
  email: string,
  address: CheckoutAddress,
  delivery: DeliveryChoice = "shipping",
): Promise<SaveAddressResult> {
  const pickup = delivery === "pickup";
  const normalized = normalizeAddress(address);
  const errors = pickup
    ? validatePickupContact(normalized, email)
    : validateAddress(normalized, email);
  if (hasErrors(errors)) return { ok: false, errors };

  const live = await loadCart();
  if (!live) return { ok: false, message: NO_CART, errors: {} };

  // Vor dem Adress-Update, damit auch eine abgebrochene und später abgeschlossene
  // Bestellung dem Konto gehört. Ein Fehler hier hält die Kasse nie auf.
  const sessionToken = await readSessionToken();
  if (sessionToken) {
    await attachCartToCustomer(live.sdk, live.cart, sessionToken);
  }

  // Medusa verlangt auch bei Abholung eine Lieferadresse im Liefergebiet: die des Ladens
  // (./pickup.ts).
  const medusaAddress = pickup
    ? pickupMedusaAddress(normalized)
    : {
        first_name: normalized.firstName,
        last_name: normalized.lastName,
        company: normalized.company,
        address_1: normalized.address1,
        address_2: normalized.address2,
        postal_code: normalized.postalCode,
        city: normalized.city,
        country_code: normalized.countryCode,
        phone: normalized.phone,
      };

  const writeAddressAndShipping = async (cartId: string) => {
    await live.sdk.store.cart.update(
      cartId,
      {
        email: email.trim(),
        shipping_address: medusaAddress,
        billing_address: medusaAddress,
        // `ensureShippingMethod` liest die Wahl, und Medusa kopiert sie auf die
        // Bestellung.
        metadata: { pickup },
      },
      { fields: "id" },
    );
    // Fürs nächste Mal ins Adressbuch. Bei Abholung nicht, das wäre die Ladenadresse.
    if (sessionToken && !pickup) {
      await saveAddressToAccount(live.sdk, sessionToken, normalized);
    }
    return applyShippingMethod(live.sdk, cartId, delivery);
  };

  try {
    return { ok: true, cart: await writeAddressAndShipping(live.cart.id) };
  } catch (error) {
    logCartError("checkout:address", error);
    const recovered = await recoverStaleCart(live.ctx, error);
    if (!recovered) {
      return { ok: false, message: failureReason(error), errors: {} };
    }
    if (recovered.state.count === 0) {
      return { ok: false, message: recovered.notice, errors: {}, cart: recovered.state };
    }

    try {
      if (sessionToken) {
        await attachCartToCustomer(live.sdk, { id: recovered.id }, sessionToken);
      }
      const cart = await writeAddressAndShipping(recovered.id);
      return { ok: true, cart, notice: recovered.notice };
    } catch (retryError) {
      logCartError("checkout:address:after-recover", retryError);
      return {
        ok: false,
        message: `${recovered.notice} ${failureReason(retryError)}`,
        errors: {},
        cart: recovered.state,
      };
    }
  }
}

/** Setzt die Lieferart neu, falls eine Änderung im Warenkorb sie entfernt hat. */
export async function ensureShippingMethod(): Promise<CartActionResult> {
  const live = await loadCart();
  if (!live) return { ok: false, message: NO_CART, cart: EMPTY_CART };
  if (live.cart.shipping_methods?.length || !live.cart.shipping_address?.country_code) {
    return { ok: true, cart: toCartState(live.cart) };
  }
  try {
    return {
      ok: true,
      cart: await applyShippingMethod(live.sdk, live.cart.id, deliveryChoiceOf(live.cart)),
    };
  } catch (error) {
    logCartError("checkout:ensure-shipping", error);
    return { ok: false, message: failureReason(error), cart: toCartState(live.cart) };
  }
}

function failureReason(error: unknown): string {
  if (error instanceof NoShippingOptionError) {
    return error.choice === "pickup" ? NO_PICKUP : NO_SHIPPING;
  }
  return describeCartFailure(error);
}

async function applyShippingMethod(
  sdk: Medusa,
  cartId: string,
  choice: DeliveryChoice,
): Promise<CartState> {
  const { shipping_options } = await sdk.store.fulfillment.listCartOptions({
    cart_id: cartId,
  });
  const optionId = await pickShippingOption(
    (shipping_options ?? []).map((o) => ({
      id: o.id,
      providerId: o.provider_id,
      amount: o.amount,
      insufficientInventory: o.insufficient_inventory,
      // Die Store-API liefert `metadata`, der SDK-Typ 2.18 kennt es nicht.
      metadata: (o as { metadata?: Record<string, unknown> | null }).metadata,
      data: o.data,
      type: o.type,
    })),
    async (id) => {
      const { shipping_option } = await sdk.store.fulfillment.calculate(id, {
        cart_id: cartId,
      });
      return shipping_option.amount ?? null;
    },
    choice,
  );
  if (!optionId) throw new NoShippingOptionError(choice);

  const { cart } = await sdk.store.cart.addShippingMethod(
    cartId,
    {
      option_id: optionId,
      // Der Provider setzt den Marker ebenfalls; hier für ältere Backends.
      ...(choice === "pickup" ? { data: { pickup: true } } : {}),
    },
    { fields: CART_FIELDS },
  );
  return toCartState(cart);
}

/**
 * Update ohne fachliche Wirkung, damit Medusa neu rechnet. Medusa rechnet zuerst den
 * Versand und dann die Rabatte; ohne diesen Aufruf passte die Gratisversand-Grenze nicht
 * zum neuen Betrag.
 */
async function neuRechnen(sdk: Medusa, cartId: string): Promise<HttpTypes.StoreCart> {
  const { cart } = await sdk.store.cart.update(
    cartId,
    { metadata: { rabatt_geprueft_am: new Date().toISOString() } },
    { fields: CART_FIELDS },
  );
  return cart;
}

/**
 * «Einmal pro Konto» zählt Medusa je `customer_id`, der Warenkorb muss also VORHER dem
 * Konto gehören (docs/rabattcodes.md).
 */
export async function loeseCodeEin(eingabe: unknown): Promise<CartActionResult> {
  const live = await loadCart();
  if (!live) return { ok: false, message: NO_CART, cart: EMPTY_CART };
  const vorher = toCartState(live.cart);

  if (typeof eingabe !== "string" || !eingabe.trim()) {
    return { ok: false, message: MELDUNG_CODE_FEHLT, cart: vorher };
  }
  const code = normalisiereCode(eingabe);
  if (!code) return { ok: false, message: MELDUNG_CODE_UNBEKANNT, cart: vorher };

  const token = await readSessionToken();
  if (!token) return { ok: false, message: MELDUNG_CODE_ANMELDEN, cart: vorher };
  await attachCartToCustomer(live.sdk, live.cart, token);

  try {
    const { cart } = await live.sdk.client.fetch<{ cart: HttpTypes.StoreCart }>(
      `/store/carts/${live.cart.id}/promotions`,
      { method: "POST", body: { promo_codes: [code] }, query: { fields: CART_FIELDS } },
    );
    // Bei einem benutzten oder abgelaufenen Code antwortet Medusa mit 200 und lässt ihn
    // weg.
    if (!eingeloesteCodes(cart).includes(code)) {
      return { ok: false, message: MELDUNG_CODE_NICHT_EINLOESBAR, cart: toCartState(cart) };
    }
    return { ok: true, cart: toCartState(await neuRechnen(live.sdk, live.cart.id)) };
  } catch (error) {
    const status = (error as { status?: unknown })?.status;
    const text = error instanceof Error ? error.message : "";
    if (status === 400 && /promotion code .* is invalid/i.test(text)) {
      return { ok: false, message: MELDUNG_CODE_UNBEKANNT, cart: vorher };
    }
    logCartError("checkout:code", error);
    return { ok: false, message: describeCartFailure(error), cart: vorher };
  }
}

export async function entferneCode(eingabe: unknown): Promise<CartActionResult> {
  const live = await loadCart();
  if (!live) return { ok: false, message: NO_CART, cart: EMPTY_CART };
  const code = normalisiereCode(eingabe);
  if (!code) return { ok: true, cart: toCartState(live.cart) };

  try {
    await live.sdk.client.fetch(`/store/carts/${live.cart.id}/promotions`, {
      method: "DELETE",
      body: { promo_codes: [code] },
      query: { fields: "id" },
    });
    return { ok: true, cart: toCartState(await neuRechnen(live.sdk, live.cart.id)) };
  } catch (error) {
    logCartError("checkout:code-entfernen", error);
    return { ok: false, message: describeCartFailure(error), cart: toCartState(live.cart) };
  }
}

/**
 * Gilt der Code noch? Medusa lehnte die Bestellung sonst erst NACH der Bezahlung ab.
 * `null`: unverändert, weiter zur Zahlung.
 */
async function codePruefen(live: LiveCart): Promise<PlaceOrderResult | null> {
  const vorher = eingeloesteCodes(live.cart);
  if (!vorher.length) return null;

  try {
    let cart = await neuRechnen(live.sdk, live.cart.id);
    const jetzt = eingeloesteCodes(cart);
    if (vorher.some((c) => !jetzt.includes(c))) {
      cart = await neuRechnen(live.sdk, live.cart.id);
      return { kind: "error", message: MELDUNG_CODE_ENTFALLEN, cart: toCartState(cart) };
    }
    if (cart.total !== live.cart.total) {
      return { kind: "error", message: MELDUNG_TOTAL_GEAENDERT, cart: toCartState(cart) };
    }
    return null;
  } catch (error) {
    logCartError("checkout:code-pruefen", error);
    return { kind: "error", message: describeCartFailure(error) };
  }
}

export async function placeOrder(): Promise<PlaceOrderResult> {
  const live = await loadCart();
  if (!live) return { kind: "error", message: NO_CART };

  const cart = live.cart;

  if (!cart.items?.length) {
    return { kind: "error", message: "Der Warenkorb ist leer." };
  }
  if (!cart.email) {
    return { kind: "error", message: "Bitte zuerst die E-Mail-Adresse angeben." };
  }
  if (!cart.shipping_address?.country_code) {
    return { kind: "error", message: "Bitte zuerst Kontakt und Lieferung angeben." };
  }
  if (!cart.shipping_methods?.length) {
    return { kind: "error", message: "Bitte Kontakt und Lieferung nochmals bestätigen." };
  }

  const codeProblem = await codePruefen(live);
  if (codeProblem) return codeProblem;

  let handoff;
  try {
    handoff = await preparePayment(live.sdk, cart);
  } catch (error) {
    logCartError("checkout:payment", error);
    const stock = await stockMessage(live, error);
    if (stock) return { kind: "error", message: stock };
    return {
      kind: "error",
      message:
        error instanceof PaymentSetupError
          ? error.message
          : "Die Zahlung liess sich nicht vorbereiten. Bitte nochmals versuchen.",
    };
  }

  // Die Bestellung ist hier noch nicht abgeschlossen; das macht die Rückkehrseite mit
  // `completeCart`.
  if (handoff.kind === "redirect") {
    return { kind: "redirect", url: handoff.url };
  }

  return completeCart();
}

/**
 * Auch für die Rückkehr von der Bezahlseite. Ein Fehlschlag kommt als 200 mit `{ type:
 * "cart", error }`, nicht als Exception.
 */
export async function completeCart(): Promise<PlaceOrderResult> {
  const live = await loadCart();
  if (!live) return { kind: "error", message: NO_CART };

  try {
    const result = await live.sdk.store.cart.complete(live.cart.id);

    if (result.type === "order") {
      // Ein bestellter Warenkorb lehnt jede Änderung ab.
      await clearCartId();
      return { kind: "order", orderId: result.order.id };
    }

    const message =
      typeof result.error?.message === "string"
        ? result.error.message
        : "Die Bestellung konnte nicht abgeschlossen werden.";
    console.warn(`[checkout] complete returned a cart: ${message}`);
    const stock = await stockMessage(live, message);
    return { kind: "error", message: stock ?? message };
  } catch (error) {
    logCartError("checkout:complete", error);
    const stock = await stockMessage(live, error);
    if (stock) return { kind: "error", message: stock };
    return {
      kind: "error",
      message:
        "Die Bestellung konnte nicht abgeschlossen werden. Es wurde nichts belastet.",
    };
  }
}
