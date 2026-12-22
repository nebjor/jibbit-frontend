import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import { getAktionen, getProducts, getCategories } from "@/lib/data";
import { formatGiltBis, heroAktion } from "@/lib/aktionen";
import { AktionsHero } from "@/components/AktionsHero";
import { ProductCard } from "@/components/ProductCard";
import { ShopTrust } from "@/components/ShopTrust";
import { ProduktWunsch } from "@/components/ProduktWunsch";
import { HomeIntro } from "@/components/intro/HomeIntro";
import { JsonLd } from "@/components/JsonLd";
import { FEATURES, PRICE_CLAIM, SHIPPING } from "@/lib/config";
import { HomeText } from "@/components/HomeLinks";
import { formatPrice } from "@/lib/format";
import { categoryPath } from "@/lib/seo/category-url";
import { RENAMED_CATEGORIES } from "@/lib/seo/legacy-redirects";
import { breadcrumbJsonLd, graph, itemListJsonLd } from "@/lib/seo/jsonld";
import { getTenantContext } from "@/lib/tenant/context";
import styles from "./page.module.css";

/**
 * Die Startseite ist der Katalog. Kategorien haben eigene Seiten; die Links unter dem
 * Raster dienen der inneren Verlinkung.
 */

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/** Fängt `/?kategorie=x` ab, falls eine Anfrage am Proxy vorbeikommt. */
async function redirectLegacyCategory(searchParams: PageProps["searchParams"]) {
  const { kategorie } = await searchParams;
  const raw = Array.isArray(kategorie) ? kategorie[0] : kategorie;
  if (!raw) return;
  const renamed = FEATURES.legacyOdooRedirects ? RENAMED_CATEGORIES[raw] : undefined;
  permanentRedirect(categoryPath(renamed ?? raw));
}

/** Der Titel kommt aus dem Layout. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    description: `Papers, Filter und Zubehör für die Schweiz. Faire Preise, Versand ab Lager, Gratisversand ab ${formatPrice(SHIPPING.freeThreshold)}.`,
    alternates: { canonical: "/" },
  };
}

export default async function HomePage({ searchParams }: PageProps) {
  await redirectLegacyCategory(searchParams);
  return (
    <>
      {/* Liegt als Overlay über dem Katalog (components/intro/HomeIntro.tsx). */}
      {FEATURES.intro ? <HomeIntro /> : null}
      <Suspense fallback={<PageLoading />}>
        <Catalog />
      </Suspense>
    </>
  );
}

async function Catalog() {
  const [products, categories, tenant] = await Promise.all([
    getProducts(),
    getCategories(),
    getTenantContext(),
  ]);
  // Hero nur bei einer Aktion auf alles.
  const hero = heroAktion(await getAktionen());

  /** Ohne Produkte keine ItemList: eine leere wäre die Aussage «kein Sortiment». */
  const jsonLd = graph(
    products.length
      ? itemListJsonLd({
          products,
          domain: tenant.theme.domain,
          name: "Sortiment",
        })
      : undefined,
    breadcrumbJsonLd([{ name: "Shop" }]),
  );

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className={`page ${styles.wrap}`}>
        {hero && (
          <AktionsHero
            aktion={hero}
            bis={hero.giltBis ? formatGiltBis(hero.giltBis) : null}
          />
        )}
        <header className={styles.head}>
          <div className={styles.headRow}>
            <h1 className={styles.title}>Online Headshop Schweiz</h1>
            <p className={styles.count} aria-live="polite">
              <span className="tnum">{products.length}</span>{" "}
              {products.length === 1 ? "Produkt" : "Produkte"}
            </p>
          </div>
          <p className={styles.desc}>{PRICE_CLAIM.full}</p>
          <ShopTrust />
        </header>

        <ProduktWunsch />

        {products.length === 0 ? (
          // Leer heisst: das Backend liefert gar nichts.
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>Nichts gefunden</h2>
            <p>
              Im Sortiment ist gerade nichts verfügbar. Schau später noch
              einmal vorbei.
            </p>
          </div>
        ) : (
          <div id="sortiment" className={styles.grid}>
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 2} />
            ))}
          </div>
        )}

        <HomeText categories={categories} products={products} />
      </div>
    </>
  );
}
