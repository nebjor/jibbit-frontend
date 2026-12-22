import { INTRO_FAILSAFE_MS, INTRO_SESSION_KEY } from "@/lib/intro/timings";
import { readConsentCookies } from "@/lib/consent/server";
import { IntroOverlay } from "./IntroOverlay";
import "./intro-global.css";

/**
 * Intro beim ersten Besuch. Zeiten: lib/intro/timings.ts, Overlay: IntroOverlay.tsx.
 * Es wartet auf die Altersabfrage und gilt vorher nicht als gesehen
 * (lib/intro/starter.ts); danach kommt der Cookie-Hinweis.
 * Das Inline-Script verhindert, dass die Startseite vor der Hydration aufblitzt: es
 * prüft dasselbe wie lib/intro/decision.ts und setzt nur ein Attribut, den Deckel malt
 * intro-global.css. Übernimmt React nie, räumt die Notbremse ihn weg
 * (INTRO_FAILSAFE_MS).
 * Der Server rendert das Script nur bei schon bestätigtem Alter; sonst deckt die
 * Altersabfrage die Seite ab. Ohne JavaScript erscheint einfach die Seite.
 */
const PRE_SCRIPT =
  `(function(){try{` +
  `if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;` +
  `if(window.sessionStorage.getItem(${JSON.stringify(INTRO_SESSION_KEY)}))return;` +
  `var d=document.documentElement;d.setAttribute("data-jibbit-intro","");` +
  `window.__jibbitIntroFailsafe=window.setTimeout(function(){d.removeAttribute("data-jibbit-intro");},${INTRO_FAILSAFE_MS});` +
  `}catch(e){}})();`;

export async function HomeIntro() {
  const { age } = await readConsentCookies();
  return (
    <>
      {age === "adult" ? (
        <script dangerouslySetInnerHTML={{ __html: PRE_SCRIPT }} />
      ) : null}
      <IntroOverlay />
    </>
  );
}
