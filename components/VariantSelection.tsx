"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Geteilte Auswahl für Galerie und Kaufbox, damit die Seite eine Server-Komponente
 * bleibt.
 * Mit `urlParam` steht die Auswahl in der Adresse (`replaceState`), dieselbe wie in
 * `Offer.url` im JSON-LD.
 */

interface VariantSelection {
  selectedId: string | null;
  select: (id: string) => void;
}

const Ctx = createContext<VariantSelection | null>(null);

export function VariantSelectionProvider({
  initialId,
  urlParam,
  children,
}: {
  /** Aus `?variant=` oder `defaultVariant`. */
  initialId: string | null;
  urlParam?: string;
  children: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialId);

  const select = useCallback(
    (id: string) => {
      setSelectedId(id);
      if (!urlParam) return;
      const url = new URL(window.location.href);
      url.searchParams.set(urlParam, id);
      window.history.replaceState(null, "", url);
    },
    [urlParam],
  );

  const value = useMemo(() => ({ selectedId, select }), [selectedId, select]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `null` ausserhalb eines Providers. */
export function useVariantSelection(): VariantSelection | null {
  return useContext(Ctx);
}
