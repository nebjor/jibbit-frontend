"use client";

import { useEffect, useRef, useState } from "react";
import { restMillisekunden, type Aktion } from "@/lib/aktionen";

/** Grenze von setTimeout (32 Bit). */
const MAX_TIMEOUT = 2_147_000_000;

/**
 * Uhrzeit des Besuchers, `null` bis zum Mounten: sonst wichen Server- und Client-HTML
 * voneinander ab. Danach jede Minute und genau zum Ende der Aktion.
 * `beimStart` läuft einmal nach dem Mounten.
 */
export function useAktionJetzt(aktion: Aktion, beimStart?: () => void): number | null {
  const [jetzt, setJetzt] = useState<number | null>(null);
  const start = useRef(beimStart);

  useEffect(() => {
    // Im Callback, weil setState im Effekt nicht synchron laufen soll.
    const t0 = window.setTimeout(() => {
      start.current?.();
      setJetzt(Date.now());
    }, 0);
    const takt = window.setInterval(() => setJetzt(Date.now()), 60_000);
    const rest = restMillisekunden(aktion.giltBis, Date.now());
    const ende =
      rest === null
        ? undefined
        : window.setTimeout(() => setJetzt(Date.now()), Math.min(rest, MAX_TIMEOUT));
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(takt);
      if (ende !== undefined) window.clearTimeout(ende);
    };
  }, [aktion]);

  return jetzt;
}
