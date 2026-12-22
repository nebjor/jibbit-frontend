/**
 * `overflow: hidden` allein lässt die Scrollleiste verschwinden, und die Seite springt
 * um deren halbe Breite. Darum bekommt der body diese Breite als `padding-right`;
 * `--scroll-lock-gap` trägt sie für fixierte Elemente.
 * Gezählt wird, weil zwei Overlays gleichzeitig sperren können: die erste Sperre setzt
 * die Styles, die letzte Freigabe stellt sie wieder her.
 */

export interface ScrollLockTarget {
  /** Mit Scrollleiste. */
  innerWidth(): number;
  /** Ohne Scrollleiste. */
  clientWidth(): number;
  body: {
    overflow: string;
    paddingRight: string;
  };
  setRootProperty(name: string, value: string): void;
  removeRootProperty(name: string): void;
}

export const SCROLL_LOCK_GAP_PROPERTY = "--scroll-lock-gap";

export interface ScrollLock {
  /** Die zurückgegebene Funktion gibt genau einmal frei. */
  lock(target: ScrollLockTarget): () => void;
  /** Für Tests. */
  depth(): number;
}

export function createScrollLock(): ScrollLock {
  let depth = 0;
  let previous: { overflow: string; paddingRight: string } | null = null;

  return {
    depth: () => depth,
    lock(target) {
      if (depth === 0) {
        previous = {
          overflow: target.body.overflow,
          paddingRight: target.body.paddingRight,
        };
        // Vor dem Verstecken messen, danach ist die Differenz 0.
        const gap = Math.max(0, target.innerWidth() - target.clientWidth());
        target.body.overflow = "hidden";
        if (gap > 0) target.body.paddingRight = `${gap}px`;
        target.setRootProperty(SCROLL_LOCK_GAP_PROPERTY, `${gap}px`);
      }
      depth += 1;

      let released = false;
      return () => {
        if (released) return;
        released = true;
        depth -= 1;
        if (depth > 0 || !previous) return;
        target.body.overflow = previous.overflow;
        target.body.paddingRight = previous.paddingRight;
        target.removeRootProperty(SCROLL_LOCK_GAP_PROPERTY);
        previous = null;
      };
    },
  };
}

export function browserScrollLockTarget(): ScrollLockTarget {
  const root = document.documentElement;
  return {
    innerWidth: () => window.innerWidth,
    clientWidth: () => root.clientWidth,
    body: document.body.style,
    setRootProperty: (name, value) => root.style.setProperty(name, value),
    removeRootProperty: (name) => root.style.removeProperty(name),
  };
}

/** Alle Overlays teilen sich diese Zählung. */
export const scrollLock = createScrollLock();
