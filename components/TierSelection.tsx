"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Geteilte Auswahl für Galerie und Kaufbox, damit die Seite eine Server-Komponente
 * bleibt. Der Wert ist die «ab»-Menge der Stufe.
 */
interface TierSelection {
  tier: number;
  setTier: (minQuantity: number) => void;
}

const Ctx = createContext<TierSelection | null>(null);

export function TierSelectionProvider({ children }: { children: ReactNode }) {
  const [tier, setTier] = useState(1);
  const value = useMemo(() => ({ tier, setTier }), [tier]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `null` ausserhalb eines Providers. */
export function useTierSelection(): TierSelection | null {
  return useContext(Ctx);
}
