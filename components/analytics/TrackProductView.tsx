"use client";

import { useEffect, useRef } from "react";
import { trackProductViewed } from "@/lib/analytics/client";
import type { ProductView } from "@/lib/types";

export function TrackProductView({ product }: { product: ProductView }) {
  // Fängt auch den doppelten Effekt im Strict Mode ab.
  const tracked = useRef<string | null>(null);

  useEffect(() => {
    if (tracked.current === product.handle) return;
    tracked.current = product.handle;
    trackProductViewed(product);
  }, [product]);

  return null;
}
