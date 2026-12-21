import { describe, expect, it, vi } from "vitest";
import type { ProductView, ProductVariantView } from "@/lib/types";

/**
 * Verdrahtung der Produktseite: Bild folgt der gewählten Variante.
 *
 * Die reine Zuordnung ist in lib/variant-image.test.ts abgedeckt; hier geht
 * es darum, dass die Seite sie richtig einbaut:
 *
 *   - Mit echter Auswahl (zwei Varianten, zwei Bilder) rendert sie den
 *     Umschalter (VariantHero) — und zwar mit ALLEN Kandidaten serverseitig
 *     vorgerendert, `priority` NUR auf dem anfangs sichtbaren Bild.
 *   - Ohne echte Auswahl (ein Bild oder eine Variante) rendert sie exakt wie
 *     bisher: ein einzelnes ProductImage mit dem ersten Produktbild.
 *   - Die Vorauswahl des Providers ist dieselbe wie in AddToCart — sonst
 *     zeigten Galerie und Kaufbox beim Laden verschiedene Varianten.
 */

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));

const mocks = vi.hoisted(() => ({
  getProduct: vi.fn(),
  getCurrentCustomer: vi.fn().mockResolvedValue(null),
}));

// Sitzung: nur gelesen, wenn alles ausverkauft ist.
vi.mock("@/lib/auth/customer", () => ({
  getCurrentCustomer: mocks.getCurrentCustomer,
}));

vi.mock("@/lib/data", () => ({
  getProduct: mocks.getProduct,
  getRelatedProducts: vi.fn().mockResolvedValue([]),
  getCategory: vi.fn().mockResolvedValue(undefined),
  getAktionen: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/tenant/context", () => ({
  getTenantContext: vi.fn().mockResolvedValue({
    id: "jibbit",
    host: "shop.example",
    theme: { domain: "shop.example" },
  }),
}));

// Rendert ohnehin nichts — und soll hier kein PostHog importieren.
vi.mock("@/components/analytics/TrackProductView", () => ({
  TrackProductView: () => null,
}));

const pageModule = await import("./page");
const { default: ProductPage } = pageModule;
const { VariantHero } = await import("@/components/VariantHero");
const { VariantSelectionProvider } = await import(
  "@/components/VariantSelection"
);
const { ProductImage } = await import("@/components/ProductImage");
const { JsonLd } = await import("@/components/JsonLd");
const { AddToCart } = await import("@/components/AddToCart");
const { AusverkauftAnfrage } = await import("@/components/AusverkauftAnfrage");

const BOX = "https://cdn.example/box.jpg";
const HEFT = "https://cdn.example/heft.jpg";

const variant = (
  id: string,
  extra: Partial<ProductVariantView> = {},
): ProductVariantView => ({
  id,
  title: id,
  price: 2,
  inStock: true,
  tiers: [],
  unitsPerPack: 1,
  packType: "single",
  ...extra,
});

const product = (extra: Partial<ProductView> = {}): ProductView => ({
  id: "p1",
  handle: "elements-ultra-thin",
  title: "Elements Ultra Thin",
  brand: "Elements",
  subtitle: "",
  description: "",
  categoryHandle: "papers",
  currency: "CHF",
  price: 2,
  variants: [
    variant("v_heft", { title: "1 Heftchen", image: HEFT }),
    variant("v_display", {
      title: "Display (50 Stk)",
      packType: "display",
      price: 40,
      image: BOX,
    }),
  ],
  images: [BOX, HEFT],
  featured: false,
  ...extra,
});

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Alle Elemente eines Typs im Baum — folgt nur `props.children`. */
function findAll(el: any, type: unknown): any[] {
  if (el == null || typeof el !== "object") return [];
  if (Array.isArray(el)) return el.flatMap((c) => findAll(c, type));
  const self = el.type === type ? [el] : [];
  return [...self, ...findAll(el.props?.children, type)];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function renderPage(
  p: ProductView,
  query: Record<string, string | string[]> = {},
) {
  mocks.getProduct.mockResolvedValue(p);
  const page = await ProductPage({
    params: Promise.resolve({ handle: p.handle }),
    searchParams: Promise.resolve(query),
  });
  const details = page.props.children;
  return details.type(details.props);
}

/**
 * REGRESSION: jede Produktseite lieferte auf test.jibbit.ch ein 500.
 *
 * Ursache war nicht die Ware, sondern der Rendermodus: mit einem
 * `generateStaticParams` gilt das Segment als statisch erzeugt, und im
 * statischen Modus ist `headers()` verboten — genau das braucht die
 * Mandantenauflösung. Next brach mit `DYNAMIC_SERVER_USAGE` ab, noch bevor
 * ein Produkt geladen war; deshalb traf es auch unbekannte Handles, die ein
 * 404 liefern müssten.
 *
 * Die Zusicherung hier ist bewusst grob — sie prüft die Segment-Optionen,
 * nicht die Ausgabe: genau diese Exporte entscheiden über den Modus. Der
 * Schalter `force-dynamic` allein genügte im Versuch nicht, solange das
 * `generateStaticParams` danebenstand; deshalb steht hier beides.
 */
describe("Produktseite — Rendermodus", () => {
  it("rendert je Anfrage: force-dynamic und KEIN generateStaticParams", () => {
    expect(pageModule.dynamic).toBe("force-dynamic");
    expect("generateStaticParams" in pageModule).toBe(false);
    expect("dynamicParams" in pageModule).toBe(false);
  });
});

describe("Produktseite — Bild folgt der Variante", () => {
  it("rendert den Umschalter mit der Zuordnung Display -> Box, Heftchen -> Einzelstück", async () => {
    const el = await renderPage(product());
    const heros = findAll(el, VariantHero);
    expect(heros).toHaveLength(1);
    expect(heros[0].props.srcByVariant).toEqual({
      v_heft: HEFT,
      v_display: BOX,
    });
    expect(heros[0].props.defaultSrc).toBe(BOX);
  });

  it("rendert ALLE Kandidaten serverseitig vor; `priority` trägt nur das anfangs sichtbare Bild", async () => {
    const el = await renderPage(product());
    const [hero] = findAll(el, VariantHero);
    const bySrc = Object.fromEntries(
      hero.props.slides.map((s: { src: string; node: { props: { priority: boolean } } }) => [
        s.src,
        s.node.props.priority,
      ]),
    );
    // Vorausgewählt ist das Heftchen (günstigste Single-Variante) — sein
    // Bild ist das LCP-Element, die Box lädt lazy.
    expect(bySrc).toEqual({ [HEFT]: true, [BOX]: false });
  });

  it("Provider und AddToCart starten mit DERSELBEN Vorauswahl", async () => {
    const el = await renderPage(product());
    const [provider] = findAll(el, VariantSelectionProvider);
    expect(provider.props.initialId).toBe("v_heft");
  });

  it("`?variant=` wählt die Packung serverseitig vor — Auswahl UND LCP-Bild", async () => {
    // Das ist die URL, die im JSON-LD an `Offer.url` steht: ein Crawler muss
    // dort schon im HTML das Display sehen, nicht das Heftchen.
    const el = await renderPage(product(), { variant: "v_display" });
    const [provider] = findAll(el, VariantSelectionProvider);
    expect(provider.props.initialId).toBe("v_display");
    expect(provider.props.urlParam).toBe("variant");
    const [hero] = findAll(el, VariantHero);
    const bySrc = Object.fromEntries(
      hero.props.slides.map((s: { src: string; node: { props: { priority: boolean } } }) => [
        s.src,
        s.node.props.priority,
      ]),
    );
    expect(bySrc).toEqual({ [HEFT]: false, [BOX]: true });
  });

  it("unbekanntes `?variant=`: die übliche Vorauswahl, kein Fehler", async () => {
    const el = await renderPage(product(), { variant: "gibt-es-nicht" });
    const [provider] = findAll(el, VariantSelectionProvider);
    expect(provider.props.initialId).toBe("v_heft");
  });

  it("das JSON-LD nennt je Packung genau die URL, die sie vorauswählt", async () => {
    const el = await renderPage(product());
    const [jsonLd] = findAll(el, JsonLd);
    const [group] = jsonLd.props.data["@graph"];
    expect(group["@type"]).toBe("ProductGroup");
    expect(
      group.hasVariant.map((v: { offers: { url: string } }) => v.offers.url),
    ).toEqual([
      "https://shop.example/products/elements-ultra-thin?variant=v_heft",
      "https://shop.example/products/elements-ultra-thin?variant=v_display",
    ]);
  });

  it("nur ein Bild: kein Umschalter, ein ProductImage mit dem ersten Bild — wie bisher", async () => {
    const el = await renderPage(
      product({
        images: [BOX],
        variants: [
          variant("v_heft", { image: BOX }),
          variant("v_display", { packType: "display", image: BOX }),
        ],
      }),
    );
    expect(findAll(el, VariantHero)).toHaveLength(0);
    const heroImg = findAll(el, ProductImage).find(
      (i) => i.props.variant === "hero",
    );
    expect(heroImg?.props.src).toBe(BOX);
    expect(heroImg?.props.priority).toBe(true);
  });

  it("nur eine Variante: kein Umschalter, auch wenn sie ein eigenes Bild hätte", async () => {
    const el = await renderPage(
      product({ variants: [variant("v_only", { image: HEFT })] }),
    );
    expect(findAll(el, VariantHero)).toHaveLength(0);
    const heroImg = findAll(el, ProductImage).find(
      (i) => i.props.variant === "hero",
    );
    expect(heroImg?.props.src).toBe(BOX);
  });

  it("gar kein Bild: kein Umschalter, ProductImage ohne src — der Platzhalter übernimmt", async () => {
    const el = await renderPage(
      product({
        images: [],
        variants: [
          variant("v_heft"),
          variant("v_display", { packType: "display" }),
        ],
      }),
    );
    expect(findAll(el, VariantHero)).toHaveLength(0);
    const heroImg = findAll(el, ProductImage).find(
      (i) => i.props.variant === "hero",
    );
    expect(heroImg).toBeDefined();
    expect(heroImg?.props.src).toBeUndefined();
  });
});

describe("Produktseite — alles ausverkauft", () => {
  const aus = (id: string, extra: Partial<ProductVariantView> = {}) =>
    variant(id, { inStock: false, availableQuantity: 0, ...extra });

  it("alle Varianten ausverkauft: «Nachbestellung anfragen» statt Kaufbox", async () => {
    mocks.getCurrentCustomer.mockClear();
    const el = await renderPage(
      product({ variants: [aus("v_heft"), aus("v_display", { packType: "display" })] }),
    );
    expect(findAll(el, AddToCart)).toHaveLength(0);
    const [anfrage] = findAll(el, AusverkauftAnfrage);
    expect(anfrage).toBeDefined();
    expect(anfrage.props.angemeldet).toBe(false);
    expect(anfrage.props.product.id).toBe("p1");
    expect(mocks.getCurrentCustomer).toHaveBeenCalledTimes(1);
  });

  it("angemeldet: das Formular erfährt es (kein E-Mail-Feld)", async () => {
    mocks.getCurrentCustomer.mockResolvedValueOnce({ id: "cus_1" });
    const el = await renderPage(product({ variants: [aus("v_only")] }));
    const [anfrage] = findAll(el, AusverkauftAnfrage);
    expect(anfrage.props.angemeldet).toBe(true);
  });

  it("nur ein Teil ausverkauft: Kaufbox wie bisher, Sitzung wird nicht gelesen", async () => {
    mocks.getCurrentCustomer.mockClear();
    const el = await renderPage(
      product({ variants: [variant("v_heft"), aus("v_display", { packType: "display" })] }),
    );
    expect(findAll(el, AddToCart)).toHaveLength(1);
    expect(findAll(el, AusverkauftAnfrage)).toHaveLength(0);
    expect(mocks.getCurrentCustomer).not.toHaveBeenCalled();
  });
});

describe("generateMetadata (Produktseite)", () => {
  it("liefert kanonische URL, vollständige Open-Graph- und Twitter-Daten mit Bild", async () => {
    mocks.getProduct.mockResolvedValue({
      handle: "p",
      title: "Papier",
      subtitle: "Kurz",
      description: "Lang\n\nlang",
      images: ["https://cdn.example/box.jpg"],
    });
    const md = await pageModule.generateMetadata({
      params: Promise.resolve({ handle: "p" }),
    });
    expect(md.alternates?.canonical).toBe("/products/p");
    expect(md.description).toBe("Lang lang");
    expect(md.openGraph).toMatchObject({
      type: "website",
      url: "/products/p",
      locale: "de_CH",
      title: "Papier",
    });
    const og = md.openGraph as { images: { url: string }[] };
    expect(og.images[0].url).toBe("https://cdn.example/box.jpg");
    expect(md.twitter).toMatchObject({ card: "summary_large_image" });
  });
});
