import { describe, expect, it } from "vitest";
import { toCartLineView, toCartState, type MedusaCartLike } from "./adapter";
import { EMPTY_CART } from "./types";
import { lineTotal as localLineTotal } from "@/lib/pricing";
import type { CartLine } from "@/lib/types";

/** 24 x RAW Classic zur Stufe ab 24, mit den Werten eines echten Medusa 2.13.6. */
function medusaCart(over: Partial<MedusaCartLike> = {}): MedusaCartLike {
  return {
    id: "cart_1",
    currency_code: "chf",
    email: null,
    item_total: 33.6,
    shipping_total: 0,
    total: 33.6,
    items: [
      {
        id: "item_1",
        variant_id: "variant_papers",
        product_handle: "raw-classic-king-size-slim",
        product_title: "RAW Classic King Size Slim",
        variant_title: "1 Heftchen",
        quantity: 24,
        unit_price: 1.4,
        total: 33.6,
      },
    ],
    shipping_methods: [],
    shipping_address: null,
    ...over,
  };
}

describe("toCartState", () => {
  it("returns the empty cart for null", () => {
    expect(toCartState(null)).toBe(EMPTY_CART);
  });

  it("maps lines and counts items", () => {
    const state = toCartState(medusaCart());
    expect(state.id).toBe("cart_1");
    expect(state.count).toBe(24);
    expect(state.lines).toHaveLength(1);
    expect(state.lines[0]).toMatchObject({
      id: "item_1",
      variantId: "variant_papers",
      productHandle: "raw-classic-king-size-slim",
      quantity: 24,
      unitPrice: 1.4,
      lineTotal: 33.6,
    });
  });

  /**
   * Selbst gerechnet ergäben sich 24 x 2.50 = CHF 60.00 statt CHF 33.60, sobald die
   * Stufen fehlen. Es zählt nur Medusas Zahl.
   */
  it("reports Medusa's totals, not what the storefront would compute", () => {
    const clientSideLine: CartLine = {
      variantId: "variant_papers",
      productHandle: "raw-classic-king-size-slim",
      title: "RAW Classic King Size Slim",
      variantTitle: "1 Heftchen",
      price: 2.5, // Preis ab 1 Stück, mehr kennt eine Liste nicht
      quantity: 24,
      tiers: [], // Stufen nicht geladen
    };
    // Selbst gerechnet:
    expect(localLineTotal(clientSideLine)).toBe(60);

    // Von Medusa verrechnet:
    const state = toCartState(medusaCart());
    expect(state.subtotal).toBe(33.6);
    expect(state.lines[0].lineTotal).toBe(33.6);
  });

  /** `item_subtotal` ist der Nettobetrag. */
  it("uses the gross item_total and never the net item_subtotal", () => {
    const state = toCartState({
      ...medusaCart(),
      item_total: 33.6,
      // Der Nettobetrag darf nirgends erscheinen.
      ...({ item_subtotal: 31.082331174838114 } as Partial<MedusaCartLike>),
    });
    expect(state.subtotal).toBe(33.6);
  });

  it("takes shipping and the grand total from Medusa once a method is chosen", () => {
    const state = toCartState(
      medusaCart({
        shipping_total: 9,
        total: 42.6,
        shipping_methods: [{ id: "sm_1" }],
      }),
    );
    expect(state.hasShippingMethod).toBe(true);
    expect(state.shipping).toBe(9);
    expect(state.total).toBe(42.6);
  });

  it("übernimmt die enthaltene Steuer aus tax_total, ohne sie zu rechnen", () => {
    expect(toCartState(medusaCart({ tax_total: 3.2 })).taxTotal).toBe(3.2);
    expect(toCartState(medusaCart()).taxTotal).toBe(0);
  });

  it("übernimmt den Aktionsrabatt aus discount_total (0 ohne Rabatt)", () => {
    expect(toCartState(medusaCart({ discount_total: 8.4 })).discount).toBe(8.4);
    expect(toCartState(medusaCart()).discount).toBe(0);
  });

  it("falls back to unit price x quantity when a line total is missing", () => {
    const cart = medusaCart();
    cart.items![0].total = undefined;
    expect(toCartState(cart).lines[0].lineTotal).toBeCloseTo(33.6, 10);
  });

  it("only reports compare-at when it is actually higher", () => {
    const cart = medusaCart();
    cart.items![0].compare_at_unit_price = 1.4;
    expect(toCartState(cart).lines[0].compareAtUnitPrice).toBeUndefined();
    cart.items![0].compare_at_unit_price = 2.5;
    expect(toCartState(cart).lines[0].compareAtUnitPrice).toBe(2.5);
  });

  it("reads the address back for the checkout form", () => {
    const state = toCartState(
      medusaCart({
        email: "gast@example.ch",
        shipping_address: {
          first_name: "Max",
          last_name: "Muster",
          address_1: "Bahnhofstrasse 1",
          postal_code: "8001",
          city: "Zürich",
          country_code: "CH",
        },
      }),
    );
    expect(state.hasShippingAddress).toBe(true);
    expect(state.email).toBe("gast@example.ch");
    expect(state.address).toMatchObject({
      firstName: "Max",
      postalCode: "8001",
      // Medusa erwartet Kleinbuchstaben.
      countryCode: "ch",
    });
  });

  it("treats an address without a country as no address at all", () => {
    const state = toCartState(medusaCart({ shipping_address: { city: "Zürich" } }));
    expect(state.hasShippingAddress).toBe(false);
    expect(state.address).toBeNull();
  });

  it("Abholung im Laden: am Marker der Methode, sonst an der gespeicherten Wahl", () => {
    expect(toCartState(medusaCart()).pickup).toBe(false);
    expect(
      toCartState(medusaCart({ shipping_methods: [{ id: "sm", data: { pickup: true } }] })).pickup,
    ).toBe(true);
    expect(toCartState(medusaCart({ metadata: { pickup: true } })).pickup).toBe(true);
    // Eine Lieferart ohne Marker schlägt veraltete Metadaten.
    expect(
      toCartState(
        medusaCart({ shipping_methods: [{ id: "sm", data: {} }], metadata: { pickup: true } }),
      ).pickup,
    ).toBe(false);
    expect(EMPTY_CART.pickup).toBe(false);
  });
});

describe("toCartLineView — GTIN der Position", () => {
  const item = medusaCart().items![0];

  it("undefined, wenn weder Variante noch Momentaufnahme etwas Gültiges hat", () => {
    expect(toCartLineView(item).gtin).toBeUndefined();
    expect(
      toCartLineView({ ...item, variant: { ean: null, upc: null, barcode: null } })
        .gtin,
    ).toBeUndefined();
  });

  it("nimmt die erste GTIN, die die Prüfziffer besteht — ean vor upc vor barcode", () => {
    expect(
      toCartLineView({
        ...item,
        variant: { ean: "8 595134 501285", upc: null, barcode: "LAGER-7" },
      }).gtin,
    ).toBe("8595134501285");
    // Hauseigener Lagercode.
    expect(
      toCartLineView({ ...item, variant: { barcode: "LAGER-7" } }).gtin,
    ).toBeUndefined();
  });

  it("fällt auf Medusas Momentaufnahme variant_barcode zurück", () => {
    expect(
      toCartLineView({ ...item, variant: null, variant_barcode: "96385074" }).gtin,
    ).toBe("96385074");
  });
});
