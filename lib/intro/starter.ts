import type { AgeAnswer } from "@/lib/consent/state";
import type { IntroDecision } from "./decision";

/**
 * Startet das Intro erst nach bestätigtem Alter. Vorher darf `decide()` nicht laufen,
 * weil es den Marker «gesehen» setzt.
 * Das Cookie allein genügt nicht: zweiter Tab oder Cache können HTML mit offener Abfrage
 * zeigen, obwohl das Cookie «adult» sagt. Darum zusätzlich `isGateOpen()`.
 * `begin(age)`: «adult» entscheidet, sobald die Abfrage zu ist; `null` und «minor»
 * warten auf eine Meldung «adult». Entschieden wird höchstens einmal.
 */
export function createIntroStarter(opts: {
  /** Setzt den Marker «gesehen»! */
  decide: () => IntroDecision;
  onAgeChange: (cb: (age: AgeAnswer) => void) => () => void;
  isGateOpen: () => boolean;
  onGateChange: (cb: () => void) => () => void;
  onPlay: () => void;
  /** Räumt den Deckel vor der Hydration weg. */
  onSkip: () => void;
}) {
  let settled = false;
  let lastAge: AgeAnswer = null;
  let unsubAge: (() => void) | null = null;
  let unsubGate: (() => void) | null = null;

  const settle = () => {
    settled = true;
    if (unsubAge !== null) {
      unsubAge();
      unsubAge = null;
    }
    if (unsubGate !== null) {
      unsubGate();
      unsubGate = null;
    }
  };

  const tryStart = () => {
    if (settled) return;
    // Noch nicht aufrufen, sonst gälte das Intro als gesehen.
    if (lastAge !== "adult") return;
    // Kurz nach dem Klick oder wenn HTML und Cookie auseinanderlaufen. Den Weckruf
    // liefert `onGateChange`.
    if (opts.isGateOpen()) return;
    settle();
    if (opts.decide() === "play") {
      opts.onPlay();
    } else {
      opts.onSkip();
    }
  };

  return {
    begin(age: AgeAnswer) {
      lastAge = age;
      tryStart();
      if (!settled && unsubAge === null) {
        unsubAge = opts.onAgeChange((next) => {
          lastAge = next;
          tryStart();
        });
        unsubGate = opts.onGateChange(tryStart);
      }
    },
    dispose: settle,
  };
}

/* «Läuft das Intro gerade?» ConsentGate.tsx hält so lange den Cookie-Hinweis zurück. */

let introActive = false;
const introActiveListeners = new Set<() => void>();

/** Nur IntroOverlay.tsx schreibt hier. */
export function setIntroActive(active: boolean): void {
  if (introActive === active) return;
  introActive = active;
  // Kopie: ein Listener darf sich beim Aufruf abbestellen.
  for (const listener of [...introActiveListeners]) listener();
}

/** Für useSyncExternalStore; auf dem Server immer false. */
export function isIntroActive(): boolean {
  return introActive;
}

export function subscribeIntroActive(listener: () => void): () => void {
  introActiveListeners.add(listener);
  return () => {
    introActiveListeners.delete(listener);
  };
}

export function resetIntroActiveForTests(): void {
  introActive = false;
  introActiveListeners.clear();
}

/* «Steht die Altersabfrage vor dem Besucher?» Anfangs `false`, damit das Intro ohne
   Abfrage sofort spielen kann. */

let ageGateOpen = false;
const ageGateListeners = new Set<() => void>();

/** Nur ConsentGate.tsx schreibt hier. */
export function setAgeGateOpen(open: boolean): void {
  if (ageGateOpen === open) return;
  ageGateOpen = open;
  for (const listener of [...ageGateListeners]) listener();
}

export function isAgeGateOpen(): boolean {
  return ageGateOpen;
}

export function subscribeAgeGateOpen(listener: () => void): () => void {
  ageGateListeners.add(listener);
  return () => {
    ageGateListeners.delete(listener);
  };
}

export function resetAgeGateOpenForTests(): void {
  ageGateOpen = false;
  ageGateListeners.clear();
}
