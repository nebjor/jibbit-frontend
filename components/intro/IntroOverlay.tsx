"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Logo } from "@/components/Logo";
import { PixelJoint } from "@/components/PixelJoint";
import { createIntroMachine } from "@/lib/intro/machine";
import {
  decideIntro,
  markIntroDone,
  type IntroStorage,
} from "@/lib/intro/decision";
import {
  createIntroStarter,
  isAgeGateOpen,
  setIntroActive,
  subscribeAgeGateOpen,
} from "@/lib/intro/starter";
import { onAgeAnswerChange, readAgeAnswer } from "@/lib/consent/client";
import { INTRO_TIMINGS, type IntroPhase } from "@/lib/intro/timings";
import { SmokeCloud, type SmokeState } from "./SmokeCloud";
import styles from "./IntroOverlay.module.css";

/**
 * Setzt je Phase nur `data-phase` (lib/intro/machine.ts), die Bewegung macht das CSS.
 * Klick, Taste, Mausrad oder Wischen brechen sofort ab. Enter, Leertaste, Escape und Tab
 * werden abgefangen, damit sie nicht die Seite darunter treffen; Kürzel mit Ctrl, Cmd
 * oder Alt bleiben dem Browser.
 */

const TIMING_VARS = {
  "--t-joint-in": `${INTRO_TIMINGS.jointIn}ms`,
  "--t-smoke-grow": `${INTRO_TIMINGS.smokeGrow}ms`,
  "--t-logo-reveal": `${INTRO_TIMINGS.logoReveal}ms`,
  "--t-logo-hold": `${INTRO_TIMINGS.logoHold}ms`,
  "--t-logo-flight": `${INTRO_TIMINGS.logoFlight}ms`,
} as CSSProperties;

function smokeStateFor(phase: IntroPhase): SmokeState {
  switch (phase) {
    case "smokeGrow":
      return "grow";
    case "logoReveal":
      return "fade";
    case "logoHold":
    case "logoFlight":
      return "gone";
    default:
      return "hidden";
  }
}

function clearFailsafeTimer() {
  const w = window as unknown as { __jibbitIntroFailsafe?: number };
  if (w.__jibbitIntroFailsafe !== undefined) {
    window.clearTimeout(w.__jibbitIntroFailsafe);
    delete w.__jibbitIntroFailsafe;
  }
}

function clearPreIntroCover() {
  clearFailsafeTimer();
  document.documentElement.removeAttribute("data-jibbit-intro");
}

export function IntroOverlay() {
  const [phase, setPhase] = useState<IntroPhase | null>(null);
  const [flightTransform, setFlightTransform] = useState<string | null>(null);
  const machineRef = useRef<ReturnType<typeof createIntroMachine> | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let reduced = false;
    try {
      reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      reduced = false;
    }
    // Schon der ZUGRIFF auf window.sessionStorage kann werfen (private Fenster,
    // Cookie-Blocker).
    let storage: IntroStorage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }

    let machine: ReturnType<typeof createIntroMachine> | null = null;

    const skip = () => machine?.skip();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (["Enter", " ", "Escape", "Tab"].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
      }
      skip();
    };

    // Auch am normalen Ende abhängen: ein verbliebener Capture-Listener stähle der Seite
    // die Tastatur.
    function removeListeners() {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    }

    // Läuft synchron im Klick auf die Altersbestätigung: der Deckel muss stehen, bevor
    // React die Abfrage entfernt.
    const startIntro = () => {
      // Übernimmt vom Inline-Script (HomeIntro.tsx).
      clearFailsafeTimer();
      document.documentElement.setAttribute("data-jibbit-intro", "");
      setIntroActive(true);

      machine = createIntroMachine({
        onPhase: setPhase,
        onDone: () => {
          markIntroDone();
          removeListeners();
          clearPreIntroCover();
          setPhase(null);
          setIntroActive(false);
        },
      });
      machineRef.current = machine;

      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("wheel", skip, { passive: true });
      window.addEventListener("touchmove", skip, { passive: true });

      machine.start();
    };

    const starter = createIntroStarter({
      decide: () => decideIntro({ prefersReducedMotion: reduced, storage }),
      onAgeChange: onAgeAnswerChange,
      // Das Cookie allein genügt nicht (lib/intro/starter.ts).
      isGateOpen: isAgeGateOpen,
      onGateChange: subscribeAgeGateOpen,
      onPlay: startIntro,
      // Falls das Inline-Script den Deckel schon gesetzt hat.
      onSkip: clearPreIntroCover,
    });
    starter.begin(readAgeAnswer());

    return () => {
      starter.dispose();
      removeListeners();
      machine?.dispose();
      machine = null;
      machineRef.current = null;
      clearPreIntroCover();
      setIntroActive(false);
    };
  }, []);

  // FLIP: Ist- und Zielrechteck messen, nur die Differenz animieren.
  useEffect(() => {
    if (phase !== "logoFlight") return;
    const target = document.querySelector("[data-intro-logo-target]");
    const measured = (target?.firstElementChild ??
      target) as HTMLElement | null;
    const flying = logoRef.current;
    if (!measured || !flying) return;
    const to = measured.getBoundingClientRect();
    const from = flying.getBoundingClientRect();
    // Ziel ohne Layout: dann fliegt nichts.
    if (to.width === 0 || from.width === 0) return;
    const scale = to.width / from.width;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    setFlightTransform("translate(" + dx + "px, " + dy + "px) scale(" + scale + ")");
  }, [phase]);

  if (phase === null) return null;

  return (
    <div
      className={styles.overlay}
      data-phase={phase}
      style={TIMING_VARS}
      aria-hidden="true"
      onPointerDown={() => machineRef.current?.skip()}
    >
      <div className={styles.bg} />
      {/* Das Logo liegt UNTER der Wolke. */}
      <div className={styles.logoLayer}>
        <div
          ref={logoRef}
          className={styles.logoBox}
          style={flightTransform ? { transform: flightTransform } : undefined}
        >
          <Logo size="lg" />
        </div>
      </div>
      <div className={styles.jointLayer}>
        <PixelJoint variant="loading" px={3} />
      </div>
      <SmokeCloud state={smokeStateFor(phase)} />
    </div>
  );
}
