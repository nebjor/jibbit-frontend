"use client";

/**
 * Einwilligung im Browser. Analysewerkzeuge brauchen genau `isAnalyticsAllowed()` und
 * `onConsentChange()` (Erteilen UND Widerruf).
 * Die Cookies sind absichtlich nicht httpOnly, weil dieser Code sie liest, und ohne
 * `Domain` (Mandantentrennung).
 */

import { SHOP } from "@/shop.config";
import {
  AGE_COOKIE,
  AGE_COOKIE_MAX_AGE,
  CONSENT_COOKIE,
  CONSENT_COOKIE_MAX_AGE,
  CONSENT_VERSION,
  isAnalyticsAllowed as decide,
  parseAgeAnswer,
  parseConsent,
  serializeAgeAnswer,
  serializeConsent,
  type AgeAnswer,
  type ConsentDecision,
} from "./state";

/** Detail: ConsentDecision oder null. */
export const CONSENT_CHANGED_EVENT = `${SHOP.id}:consent-changed`;
/** Vom Link «Cookie-Einstellungen» im Footer. */
export const CONSENT_OPEN_EVENT = `${SHOP.id}:consent-open`;
/** Detail: AgeAnswer. Für das Startseiten-Intro, das erst nach «adult» starten darf. */
export const AGE_CHANGED_EVENT = `${SHOP.id}:age-changed`;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split("; ")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq) === name) return part.slice(eq + 1);
  }
  return null;
}

function writeCookie(name: string, value: string, maxAge?: number): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  const age = maxAge === undefined ? "" : `; max-age=${maxAge}`;
  // Kein `Domain`, siehe oben.
  document.cookie = `${name}=${value}; path=/${age}; samesite=lax${secure}`;
}

export function readAgeAnswer(): AgeAnswer {
  return parseAgeAnswer(readCookie(AGE_COOKIE));
}

export function writeAgeAnswer(answer: "adult" | "minor"): void {
  // «Nein» gilt nur für die Sitzung: wer sich vertippt oder volljährig wiederkommt, soll
  // nicht ein Jahr ausgesperrt sein.
  writeCookie(
    AGE_COOKIE,
    serializeAgeAnswer(answer),
    answer === "adult" ? AGE_COOKIE_MAX_AGE : undefined,
  );
  dispatchAgeChanged(answer);
}

export function clearAgeAnswer(): void {
  writeCookie(AGE_COOKIE, "", 0);
  dispatchAgeChanged(null);
}

function dispatchAgeChanged(age: AgeAnswer): void {
  window.dispatchEvent(
    new CustomEvent<AgeAnswer>(AGE_CHANGED_EVENT, { detail: age }),
  );
}

/** Gibt die Abmeldefunktion zurück. */
export function onAgeAnswerChange(cb: (age: AgeAnswer) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<AgeAnswer>).detail);
  window.addEventListener(AGE_CHANGED_EVENT, handler);
  return () => window.removeEventListener(AGE_CHANGED_EVENT, handler);
}

export function getConsent(): ConsentDecision | null {
  return parseConsent(readCookie(CONSENT_COOKIE));
}

export function isAnalyticsAllowed(): boolean {
  return decide(getConsent());
}

/** Auch ein Nein wird gespeichert, sonst käme der Hinweis bei jedem Besuch. */
export function writeConsent(analytics: boolean): ConsentDecision {
  const decision: ConsentDecision = {
    v: CONSENT_VERSION,
    analytics,
    ts: new Date().toISOString(),
  };
  writeCookie(
    CONSENT_COOKIE,
    serializeConsent(analytics, new Date(decision.ts)),
    CONSENT_COOKIE_MAX_AGE,
  );
  window.dispatchEvent(
    new CustomEvent<ConsentDecision | null>(CONSENT_CHANGED_EVENT, {
      detail: decision,
    }),
  );
  return decision;
}

/**
 * Beim Widerruf muss ein laufendes Werkzeug sofort stoppen. Gibt die Abmeldefunktion
 * zurück.
 */
export function onConsentChange(
  cb: (consent: ConsentDecision | null) => void,
): () => void {
  const handler = (e: Event) =>
    cb((e as CustomEvent<ConsentDecision | null>).detail);
  window.addEventListener(CONSENT_CHANGED_EVENT, handler);
  return () => window.removeEventListener(CONSENT_CHANGED_EVENT, handler);
}

/** Der Widerruf muss so leicht sein wie das Erteilen. */
export function openConsentSettings(): void {
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
}

export function onConsentSettingsOpen(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(CONSENT_OPEN_EVENT, handler);
  return () => window.removeEventListener(CONSENT_OPEN_EVENT, handler);
}
