/**
 * Einzige Stelle, die mit einem Zahlungsanbieter spricht.
 * zahls.ch (`pp_zahls_zahls`): Bezahlseite steht in `session.data.link`. Die
 * Rücksprungadressen sind fest und tragen keine Sitzungs-ID, siehe
 * `completePendingOrder()` in lib/checkout/return.ts.
 * `pp_system_default` gibt Bestellungen OHNE Zahlung frei und ist nur für Dev und CI.
 * Ein Produktions-Build verweigert ihn, siehe `systemDefaultAllowed()`.
 * Der Shop schickt nie einen Betrag; Medusa nimmt ihn aus dem Warenkorb.
 */

import "server-only";

import type { HttpTypes } from "@medusajs/types";
import type Medusa from "@medusajs/js-sdk";
import { isInsufficientInventory } from "@/lib/cart/stock-error";

export type PaymentHandoff =
  | {
      /** Bezahlt oder nicht nötig: Bestellung jetzt abschliessen. */
      kind: "inline";
      providerId: string;
    }
  | {
      /** Zuerst auf die Bezahlseite. */
      kind: "redirect";
      providerId: string;
      url: string;
    };

export class PaymentSetupError extends Error {}

export const ZAHLS_PROVIDER_ID = "pp_zahls_zahls";

/** Gibt Bestellungen ohne Zahlung frei, nur Dev/CI. */
export const SYSTEM_DEFAULT_PROVIDER_ID = "pp_system_default";

const REDIRECT_PROVIDER_IDS: ReadonlySet<string> = new Set([
  ZAHLS_PROVIDER_ID,
]);

/** Der erste Treffer gewinnt; der Anbieter ohne Zahlung steht absichtlich zuletzt. */
const PROVIDER_PREFERENCE = [
  ZAHLS_PROVIDER_ID,
  SYSTEM_DEFAULT_PROVIDER_ID,
];

/**
 * In Produktion nur mit `CHECKOUT_ALLOW_SYSTEM_PROVIDER=true`, etwa für einen Test auf
 * Staging.
 */
export function systemDefaultAllowed(
  env: { NODE_ENV?: string; CHECKOUT_ALLOW_SYSTEM_PROVIDER?: string } = process.env,
): boolean {
  return (
    env.NODE_ENV !== "production" ||
    env.CHECKOUT_ALLOW_SYSTEM_PROVIDER === "true"
  );
}

export function choosePaymentProvider(
  available: readonly { id: string }[],
  allowSystemDefault: boolean = systemDefaultAllowed(),
): string | undefined {
  const candidates = allowSystemDefault
    ? available
    : available.filter((p) => p.id !== SYSTEM_DEFAULT_PROVIDER_ID);

  for (const preferred of PROVIDER_PREFERENCE) {
    if (candidates.some((p) => p.id === preferred)) return preferred;
  }
  return candidates[0]?.id;
}

/**
 * Ein Anbieter mit Bezahlseite, aber ohne Link, ist ein harter Fehler: sonst entstünde
 * eine unbezahlte Bestellung.
 */
export function handoffFromSession(
  providerId: string,
  session: { provider_id?: string | null; data?: Record<string, unknown> | null } | undefined,
): PaymentHandoff {
  if (!REDIRECT_PROVIDER_IDS.has(providerId)) {
    return { kind: "inline", providerId };
  }

  const link = session?.data?.link;
  if (typeof link !== "string" || !link) {
    throw new PaymentSetupError(
      "Die Weiterleitung zur Bezahlseite konnte nicht erstellt werden. Dein " +
        "Warenkorb bleibt erhalten — bitte in ein paar Minuten nochmals " +
        "versuchen oder uns kurz schreiben.",
    );
  }
  return { kind: "redirect", providerId, url: link };
}

/**
 * Absichtlich nicht «Bitte nochmals versuchen»: meist ist der Anbieter falsch
 * eingerichtet, dann hilft das nie.
 */
export const PAYMENT_UNAVAILABLE =
  "Die Bezahlung lässt sich gerade nicht starten — an deinem Warenkorb liegt " +
  "es nicht. Dein Warenkorb bleibt erhalten: bitte in ein paar Minuten " +
  "nochmals versuchen oder uns kurz schreiben, dann klären wir das.";

/**
 * Die Zeile fürs Serverlog, wenn die Zahlung nicht startet.
 * Medusa antwortet mit demselben 500 `unknown_error`, egal ob der Anbieter im Backend
 * nicht registriert ist (`ZAHLS_*` fehlt) oder zahls.ch ablehnt. Der Shop kann den
 * ersten Fall nicht erkennen: `is_enabled` bleibt in Medusa immer `true`. Darum steht
 * hier alles, was bekannt ist, samt passendem Hinweis.
 */
export function describeInitiateFailure(
  providerId: string,
  regionId: string | null | undefined,
  available: readonly { id: string }[],
  error: unknown,
): string {
  const e = (error ?? {}) as Record<string, unknown>;
  const status = e.status ?? e.statusCode;
  const type = e.type ?? e.code;
  const message = error instanceof Error ? error.message : String(error);

  const parts = [
    `provider=${providerId}`,
    `region=${regionId ?? "?"}`,
    `region_offers=[${available.map((p) => p.id).join(",") || "-"}]`,
  ];
  if (status != null) parts.push(`status=${String(status)}`);
  if (type != null) parts.push(`type=${String(type)}`);
  parts.push(`message=${message}`);

  return (
    `[checkout] could not create a payment session — ${parts.join(" | ")} | ` +
    initiateFailureHint(status, type, message)
  );
}

/** `.js`, weil im Container nur die Ausgabe von `medusa build` liegt. */
const CHECK_PAYMENT_SETUP =
  "docker compose exec medusa npx medusa exec ./src/scripts/check-payment-setup.js " +
  "(.js inside the container, which only holds compiled code; " +
  "locally / with `medusa develop` it is ./src/scripts/check-payment-setup.ts)";

/**
 * «zahls.ch network error»: Backend erreicht zahls.ch nicht. 4xx mit Meldung: zahls.ch
 * lehnt ab. 500 oder nichts: Anbieter nicht registriert.
 */
export function initiateFailureHint(
  status: unknown,
  type: unknown,
  message: string,
): string {
  const text = message.trim();

  if (/zahls\.ch network error/i.test(text)) {
    return (
      `the backend cannot reach zahls.ch (network error) — nothing is wrong ` +
      `with the provider setup or the cart. Check outbound connectivity/DNS ` +
      `of the medusa container and the zahls.ch status, then retry.`
    );
  }

  const code = Number(status);
  const rejected =
    status != null &&
    Number.isFinite(code) &&
    code >= 400 &&
    code < 500 &&
    text !== "" &&
    String(type ?? "") !== "unknown_error";

  if (rejected) {
    const head =
      `the payment provider rejected the call — the message above is its ` +
      `answer, the provider IS registered. `;
    if (/licen[sc]e|lizenz/i.test(text)) {
      return (
        head +
        `Check the zahls.ch subscription (trial expired or plan without API ` +
        `access) in the zahls.ch backend; no deploy needed.`
      );
    }
    if (
      code === 401 ||
      code === 403 ||
      /api[\s_-]?(key|secret)|instance|unauthori[sz]ed|forbidden/i.test(text)
    ) {
      return (
        head +
        `Check ZAHLS_API_KEY / ZAHLS_INSTANCE in the backend's environment ` +
        `against the zahls.ch backend.`
      );
    }
    return (
      head + `Check account, license and credentials in the zahls.ch backend.`
    );
  }

  return (
    `a bare 500/unknown_error here usually means the backend offers this ` +
    `provider but does not register it (missing ZAHLS_* in its environment). ` +
    `Settle it on the backend: ${CHECK_PAYMENT_SETUP}`
  );
}

/** `initiatePaymentSession` legt die Payment Collection bei Bedarf selbst an. */
export async function preparePayment(
  sdk: Medusa,
  cart: HttpTypes.StoreCart,
  allowSystemDefault: boolean = systemDefaultAllowed(),
): Promise<PaymentHandoff> {
  const { payment_providers: providers } =
    await sdk.store.payment.listPaymentProviders({
      region_id: cart.region_id!,
      limit: 20,
    });

  const available = providers ?? [];
  const providerId = choosePaymentProvider(available, allowSystemDefault);
  if (!providerId) {
    console.error(
      `[checkout] no usable payment provider — region=${cart.region_id ?? "?"} | ` +
        `region_offers=[${available.map((p) => p.id).join(",") || "-"}] | ` +
        `system_default_allowed=${allowSystemDefault} | ` +
        `fix: Admin → Einstellungen → Regionen → Zahlungsanbieter → zahls.ch`,
    );
    throw new PaymentSetupError(
      "Für diese Region ist gerade keine Zahlungsart freigeschaltet. Schreib " +
        "uns kurz — wir schalten sie frei und melden uns bei dir.",
    );
  }

  try {
    const session = await initiateSession(sdk, cart, providerId);
    return handoffFromSession(providerId, session);
  } catch (error) {
    // Kein Rückfall auf den System-Anbieter: das ergäbe eine unbezahlte «bezahlte»
    // Bestellung.
    if (error instanceof PaymentSetupError) throw error;

    // Unverändert weiterreichen, damit die Kasse Artikel und verfügbare Menge nennen
    // kann (lib/cart/stock-error.ts).
    if (isInsufficientInventory(error)) throw error;

    // Zuerst loggen: nur hier sind Anbieter, Region und Backend-Antwort zusammen
    // bekannt.
    console.error(describeInitiateFailure(providerId, cart.region_id, available, error));

    const fallback = allowSystemDefault
      ? available.find(
          (p) => p.id === SYSTEM_DEFAULT_PROVIDER_ID && p.id !== providerId,
        )
      : undefined;
    if (!fallback) {
      throw new PaymentSetupError(PAYMENT_UNAVAILABLE);
    }

    console.error(
      `[checkout] falling back to pp_system_default for ${providerId} ` +
        `(authorises WITHOUT moving money)`,
    );
    await initiateSession(sdk, cart, fallback.id);
    return { kind: "inline", providerId: fallback.id };
  }
}

async function initiateSession(
  sdk: Medusa,
  cart: HttpTypes.StoreCart,
  providerId: string,
): Promise<HttpTypes.StorePaymentSession | undefined> {
  const { payment_collection } = await sdk.store.payment.initiatePaymentSession(
    cart,
    { provider_id: providerId },
  );
  return (payment_collection?.payment_sessions ?? []).find(
    (s) => s.provider_id === providerId,
  );
}
