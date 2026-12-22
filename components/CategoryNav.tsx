"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { activeCategory } from "@/lib/nav";
import { categoryPath } from "@/lib/seo/category-url";
import type { CategoryView } from "@/lib/types";
import styles from "./CategoryNav.module.css";

/**
 * Die einzige Kategorienavigation im Dokument; Desktop und Mobile teilen sich dieses
 * eine Element, das CSS im Header umstellt.
 */
export function CategoryNav({ categories }: { categories: CategoryView[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ref = useRef<HTMLElement>(null);

  const active = activeCategory(
    pathname,
    searchParams.get("kategorie"),
    categories.map((c) => c.handle),
  );

  // `nearest`, damit die Seite nicht auch senkrecht springt.
  useEffect(() => {
    ref.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav ref={ref} className={styles.nav} aria-label="Kategorien">
      <Link href="/" aria-current={active === "" ? "page" : undefined}>
        Alles
      </Link>
      {categories.map((c) => (
        <Link
          key={c.id}
          href={categoryPath(c.handle)}
          aria-current={active === c.handle ? "page" : undefined}
        >
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
