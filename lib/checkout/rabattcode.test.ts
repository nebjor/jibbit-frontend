import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  token: "tok" as string | null,
  sdk: null as unknown,
  preparePayment: vi.fn(async () => ({ kind: "redirect", providerId: "pp", url: "https://psp.test" })),
}));

vi.mock("@/lib/cart/cookie", () => ({
  readCartId: vi.fn(async () => "cart_1"),
  writeCartId: vi.fn(),
  clearCartId: vi.fn(),
}));
vi.mock("@/lib/tenant/context", () => ({ getTenantContext: vi.fn(async () => ({ id: "jibbit" })) }));
vi.mock("@/lib/medusa", () => ({ isBackendConfigured: () => true, getSdkForTenant: () => mocks.sdk }));
vi.mock("@/lib/data", () => ({
  getCurrentRegionId: vi.fn(async () => "reg_ch"),
  getAktionen: vi.fn(async () => []),
}));
vi.mock("@/lib/auth/session", () => ({
  readSessionToken: vi.fn(async () => mocks.token),
  bearer: (t: string) => ({ Authorization: `Bearer ${t}` }),
}));
vi.mock("./payment", () => ({
  preparePayment: mocks.preparePayment,
  PaymentSetupError: class extends Error {},
}));

import {
  MELDUNG_CODE_ANMELDEN,
  MELDUNG_CODE_ENTFALLEN,
  MELDUNG_CODE_FEHLT,
  MELDUNG_CODE_NICHT_EINLOESBAR,
  MELDUNG_CODE_UNBEKANNT,
  MELDUNG_TOTAL_GEAENDERT,
} from "@/lib/cart/rabattcode";
import { entferneCode, loeseCodeEin, placeOrder } from "./server";

/** Medusa im Kleinen: ein Warenkorb, ein Code, «benutzt» lässt ihn still wegfallen. */
function medusa({ codes = [] as string[], benutzt = false } = {}) {
  const s = { codes, benutzt, versand: 0, ablauf: [] as string[] };
  const cart = () => ({
    id: "cart_1",
    items: [{ id: "li", variant_id: "v", quantity: 1, unit_price: 80 }],
    email: "a@example.ch",
    shipping_address: { country_code: "ch" },
    shipping_methods: [{ id: "sm" }],
    promotions: s.codes.map((code) => ({ code, is_automatic: false })),
    discount_total: s.codes.length ? 16 : 0,
    item_total: s.codes.length ? 64 : 80,
    total: (s.codes.length ? 64 : 80) + s.versand,
  });
  const fetch = vi.fn(async (_p: string, init: { method: string; body: { promo_codes: string[] } }) => {
    s.ablauf.push(init.method);
    const [code] = init.body.promo_codes;
    if (init.method === "DELETE") s.codes = [];
    else if (code !== "JIBBIT20") {
      throw Object.assign(new Error(`The promotion code ${code} is invalid`), { status: 400 });
    } else s.codes = s.benutzt ? [] : [code];
    return { cart: cart() };
  });
  const update = vi.fn(async () => {
    s.ablauf.push("update");
    // Wie Medusa: zuerst der Versand (gratis ab 69), danach die Rabatte.
    s.versand = cart().item_total >= 69 ? 0 : 4.5;
    if (s.benutzt) s.codes = [];
    return { cart: cart() };
  });
  const transferCart = vi.fn(async () => {
    s.ablauf.push("transfer");
    return { cart: {} };
  });
  mocks.sdk = { client: { fetch }, store: { cart: { retrieve: async () => ({ cart: cart() }), update, transferCart } } };
  return { s, update, fetch };
}

beforeEach(() => {
  mocks.token = "tok";
  mocks.preparePayment.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("loeseCodeEin", () => {
  it("ordnet zuerst das Konto zu, löst ein und rechnet den Versand nach", async () => {
    const { s } = medusa();
    const r = await loeseCodeEin(" jibbit20 ");
    expect(s.ablauf).toEqual(["transfer", "POST", "update"]);
    expect(r.ok).toBe(true);
    // 80 - 20 % = 64: unter 69, also kommt der Versand dazu.
    expect(r.cart).toMatchObject({ codes: ["JIBBIT20"], discount: 16, total: 68.5 });
  });

  it("schon benutzt: Meldung statt Rabatt", async () => {
    medusa({ benutzt: true });
    const r = await loeseCodeEin("JIBBIT20");
    expect(r).toMatchObject({ ok: false, message: MELDUNG_CODE_NICHT_EINLOESBAR });
    expect(r.cart.discount).toBe(0);
  });

  it("unbekannt, leer oder ohne Anmeldung: klare Meldung", async () => {
    const { fetch } = medusa();
    expect(await loeseCodeEin("GIBTSNICHT")).toMatchObject({ ok: false, message: MELDUNG_CODE_UNBEKANNT });
    fetch.mockClear();
    expect(await loeseCodeEin("  ")).toMatchObject({ ok: false, message: MELDUNG_CODE_FEHLT });
    expect(await loeseCodeEin({ $ne: 1 })).toMatchObject({ ok: false });
    mocks.token = null;
    expect(await loeseCodeEin("JIBBIT20")).toMatchObject({ ok: false, message: MELDUNG_CODE_ANMELDEN });
    expect(fetch).not.toHaveBeenCalled();
  });
});

it("entferneCode nimmt den Rabatt weg und rechnet nach", async () => {
  const { s } = medusa({ codes: ["JIBBIT20"] });
  const r = await entferneCode("JIBBIT20");
  expect(s.ablauf).toEqual(["DELETE", "update"]);
  expect(r.cart).toMatchObject({ codes: [], total: 80 });
});

describe("placeOrder mit Code", () => {
  it("inzwischen benutzt: keine Zahlung, neues Total zurück", async () => {
    medusa({ codes: ["JIBBIT20"], benutzt: true });
    const r = await placeOrder();
    expect(r).toMatchObject({ kind: "error", message: MELDUNG_CODE_ENTFALLEN, cart: { codes: [], total: 80 } });
    expect(mocks.preparePayment).not.toHaveBeenCalled();
  });

  it("Total verändert: zuerst zeigen, beim zweiten Klick weiter zur Zahlung", async () => {
    medusa({ codes: ["JIBBIT20"] });
    expect(await placeOrder()).toMatchObject({ kind: "error", message: MELDUNG_TOTAL_GEAENDERT, cart: { total: 68.5 } });
    expect(await placeOrder()).toMatchObject({ kind: "redirect" });
  });

  it("ohne Code kein zusätzlicher Aufruf", async () => {
    const { update } = medusa();
    expect(await placeOrder()).toMatchObject({ kind: "redirect" });
    expect(update).not.toHaveBeenCalled();
  });
});
