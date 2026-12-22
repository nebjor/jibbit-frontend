"use client";

import { useEffect } from "react";
import { setupAnalytics } from "@/lib/analytics/client";

/** Rendert nichts. Ob geladen wird, entscheidet die Einwilligung (lib/analytics/gate.ts). */
export function AnalyticsGate({
  posthogKey,
  posthogHost,
}: {
  posthogKey: string | null;
  posthogHost: string;
}) {
  useEffect(() => {
    setupAnalytics({ key: posthogKey, host: posthogHost });
  }, [posthogKey, posthogHost]);

  return null;
}
