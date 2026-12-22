/** Komponenten lesen NIE rohe Medusa-Entitäten, nur diese Typen aus lib/adapters.ts. */

/**
 * Absichtlich ein offener Text: neue Kategorien aus dem Admin müssen ohne Codeänderung
 * funktionieren.
 */
export type CategoryHandle = string;

export interface CategoryView {
  id: string;
  handle: CategoryHandle;
  name: string;
  description: string;
  /**
   * Metadaten der Medusa-Kategorie, daraus liest lib/content/kategorien.ts die
   * SEO-Texte.
   */
  metadata?: Record<string, unknown>;
}

/** Preisstufe, nur zur Anzeige. `maxQuantity: null` ist die oberste, nach oben offen. */
export interface PriceTier {
  minQuantity: number;
  maxQuantity: number | null;
  /** Für EIN Stück bei dieser Menge. */
  price: number;
  /** Durchgestrichener Preis, wenn höher als `price`. */
  compareAt?: number;
}

export type PackType = "single" | "display" | "box";

export interface ProductVariantView {
  id: string;
  title: string;
  /** Dezimalbetrag, nie durch 100 teilen. */
  price: number;
  /** Durchgestrichener Preis. */
  compareAt?: number;
  inStock: boolean;
  /** `null` oder fehlend = unbegrenzt, 0 = ausverkauft (lib/stock.ts). */
  availableQuantity?: number | null;
  /** Aufsteigend und lückenlos; leer bei nur einem Preis. */
  tiers: PriceTier[];
  /** 1 beim Einzelstück, 24 beim Display. */
  unitsPerPack: number;
  packType: PackType;
  /** Aus `variant.thumbnail`; ohne gilt das erste Produktbild. */
  image?: string;
  /**
   * Schon geprüft (lib/gtin.ts). Je Variante, weil Einzelstück und Display zwei Nummern
   * haben.
   */
  gtin?: string;
  /** Bleibt beim Umbenennen gleich, darum die `id` im Merchant-Feed. */
  sku?: string;
  /** Nur für den Merchant-Feed. */
  color?: string;
  material?: string;
}

export interface ProductView {
  id: string;
  handle: string;
  title: string;
  brand: string;
  subtitle: string;
  description: string;
  categoryHandle: CategoryHandle;
  currency: string;
  /** Günstigste Variante. */
  price: number;
  compareAt?: number;
  variants: ProductVariantView[];
  /**
   * Nur wenn das Produkt genau eine Option hat; steuert die Variantenwahl
   * (lib/variant-control.ts).
   */
  optionTitle?: string;
  images: string[];
  featured: boolean;
  material?: string;
  /**
   * Bezeichnung und Foto je Stufe aus dem Admin-Widget «Preistabelle»; Schlüssel ist die
   * «ab»-Menge.
   */
  tierExtras?: Record<number, { label?: string; image?: string }>;
  /** ISO 8601, für `<lastmod>` in der Sitemap. */
  updatedAt?: string;
}

export interface CartLine {
  variantId: string;
  productHandle: string;
  title: string;
  variantTitle: string;
  price: number;
  compareAt?: number;
  quantity: number;
  tiers?: PriceTier[];
  unitsPerPack?: number;
}
