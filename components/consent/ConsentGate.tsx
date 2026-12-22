"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import {
  overlayStep,
  type AgeAnswer,
  type ConsentDecision,
} from "@/lib/consent/state";
import {
  clearAgeAnswer,
  onConsentSettingsOpen,
  writeAgeAnswer,
  writeConsent,
} from "@/lib/consent/client";
import {
  isIntroActive,
  setAgeGateOpen,
  subscribeIntroActive,
} from "@/lib/intro/starter";
import { useScrollLock } from "../useScrollLock";
import { AgeGate } from "./AgeGate";
import { ConsentBanner } from "./ConsentBanner";

/**
 * Zuerst die Altersabfrage, dann das Intro (nur Startseite), dann der Cookie-Hinweis;
 * nie zwei übereinander.
 * Der Anfangszustand kommt aus den Cookies vom Server, darum blitzt nichts auf.
 */
export function ConsentGate({
  initialAge,
  initialConsent,
}: {
  initialAge: AgeAnswer;
  initialConsent: ConsentDecision | null;
}) {
  const [age, setAge] = useState<AgeAnswer>(initialAge);
  const [consent, setConsent] = useState<ConsentDecision | null>(
    initialConsent,
  );
  /** Ohne Entscheidung geschlossen: gilt nur für diese Seitenansicht, kein Cookie. */
  const [dismissed, setDismissed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(
    () =>
      onConsentSettingsOpen(() => {
        if (age === "adult") setSettingsOpen(true);
      }),
    [age],
  );

  // Auf dem Server immer false. Im Browser startet das Intro im selben Klick wie die
  // Altersbestätigung, der Hinweis blitzt darum nicht auf.
  const introActive = useSyncExternalStore(
    subscribeIntroActive,
    isIntroActive,
    () => false,
  );

  const step = settingsOpen ? "consent-banner" : overlayStep(age, consent);
  const showBanner =
    step === "consent-banner" && (settingsOpen || !dismissed) && !introActive;
  const showGate = step === "age-gate";

  useScrollLock(showGate || showBanner);

  // Meldet dem Intro, ob die Altersabfrage sichtbar ist. Das Cookie genügt nicht: es
  // kann vom HTML abweichen (zweiter Tab, Cache), dann liefe das Intro über der offenen
  // Abfrage.
  // Absichtlich ein Layout-Effekt: er läuft, bevor IntroOverlay beim Mounten liest.
  useLayoutEffect(() => {
    setAgeGateOpen(showGate);
    return () => setAgeGateOpen(false);
  }, [showGate]);

  const confirmAge = useCallback(() => {
    writeAgeAnswer("adult");
    setAge("adult");
  }, []);

  const declineAge = useCallback(() => {
    writeAgeAnswer("minor");
    setAge("minor");
  }, []);

  const resetAge = useCallback(() => {
    clearAgeAnswer();
    setAge(null);
  }, []);

  const decide = useCallback((analytics: boolean) => {
    setConsent(writeConsent(analytics));
    setSettingsOpen(false);
  }, []);

  const closeWithoutDecision = useCallback(() => {
    setSettingsOpen(false);
    setDismissed(true);
  }, []);

  if (showGate) {
    return (
      <AgeGate
        declined={age === "minor"}
        onConfirm={confirmAge}
        onDecline={declineAge}
        onReset={resetAge}
      />
    );
  }

  if (showBanner) {
    return (
      <ConsentBanner
        mode={settingsOpen ? "settings" : "initial"}
        currentAnalytics={consent === null ? null : consent.analytics}
        onAcceptAll={() => decide(true)}
        onNecessaryOnly={() => decide(false)}
        onClose={closeWithoutDecision}
      />
    );
  }

  return null;
}
