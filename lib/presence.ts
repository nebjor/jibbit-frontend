/**
 * Zustand eines Overlays mit Schliess-Animation: `mounted` (im DOM) und `shown` (mit den
 * «offen»-Styles).
 * Öffnen: zuerst mounted, dann shown. Schliessen: zuerst shown aus, nach dem Ende der
 * Transition mounted aus.
 */

export interface PresenceState {
  mounted: boolean;
  shown: boolean;
}

export type PresenceEvent =
  | { type: "open" }
  | { type: "reveal" }
  | { type: "close" }
  | { type: "exited" };

export function initialPresence(open: boolean): PresenceState {
  // Von Anfang an offen: nichts zu animieren.
  return { mounted: open, shown: open };
}

export function presenceReducer(
  state: PresenceState,
  event: PresenceEvent,
): PresenceState {
  switch (event.type) {
    case "open":
      return state.mounted ? state : { ...state, mounted: true };
    case "reveal":
      if (!state.mounted || state.shown) return state;
      return { ...state, shown: true };
    case "close":
      return state.shown ? { ...state, shown: false } : state;
    case "exited":
      // Ein verspätetes transitionend darf ein wieder geöffnetes Overlay nicht
      // aushängen.
      if (state.shown || !state.mounted) return state;
      return { ...state, mounted: false };
  }
}
