"use client";

import {
  useEffect,
  useReducer,
  type RefObject,
  type TransitionEvent,
} from "react";
import { initialPresence, presenceReducer } from "@/lib/presence";

/** Falls kein transitionend kommt. */
const EXIT_FALLBACK_MS = 400;

export interface Presence {
  /** Auch während der Schliess-Animation true. */
  mounted: boolean;
  /** Für `data-state`, daran hängen die Transitionen. */
  state: "open" | "closed";
  /** Gehört auf das animierte Element. */
  onTransitionEnd: (e: TransitionEvent<HTMLElement>) => void;
  /** Beendet den Austritt sofort, etwa beim Seitenwechsel. */
  finish: () => void;
}

/**
 * Hält ein Overlay im DOM, bis seine Schliess-Transition durch ist (Automat:
 * lib/presence.ts).
 * Beim Öffnen erzwingt `getBoundingClientRect()` ein Layout im geschlossenen Zustand;
 * sonst sähe der Browser nur das Ende und animierte nichts.
 */
export function usePresence(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
): Presence {
  const [state, dispatch] = useReducer(
    presenceReducer,
    open,
    initialPresence,
  );

  useEffect(() => {
    dispatch({ type: open ? "open" : "close" });
  }, [open]);

  useEffect(() => {
    if (!open || !state.mounted || state.shown) return;
    ref.current?.getBoundingClientRect();
    dispatch({ type: "reveal" });
  }, [open, state.mounted, state.shown, ref]);

  useEffect(() => {
    if (open || !state.mounted) return;
    const t = setTimeout(() => dispatch({ type: "exited" }), EXIT_FALLBACK_MS);
    return () => clearTimeout(t);
  }, [open, state.mounted]);

  return {
    finish: () => {
      if (!open) dispatch({ type: "exited" });
    },
    mounted: state.mounted,
    state: state.shown ? "open" : "closed",
    onTransitionEnd: (e) => {
      if (e.target !== e.currentTarget || open) return;
      dispatch({ type: "exited" });
    },
  };
}
