import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CheckoutLayout from "@/app/checkout/layout";
import KontoRootLayout from "@/app/konto/layout";
import { REPLAY_BLOCK_CLASS, SESSION_RECORDING_PRIVACY } from "./replay-privacy";

/** Zugesagt in der Datenschutzerklärung (Ziffer 7). */

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function pagesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...pagesUnder(p));
    else if (name === "page.tsx") out.push(relative(ROOT, p).split(sep).join("/"));
  }
  return out;
}

describe("Sitzungsaufzeichnung: keine angezeigten Personendaten", () => {
  it("nutzt genau die Klasse, die PostHog für Aufzeichnung UND Autocapture kennt", () => {
    // Autocapture prüft fest auf «ph-no-capture»; eine eigene Klasse schaltete nur die
    // Aufzeichnung ab.
    expect(REPLAY_BLOCK_CLASS).toBe("ph-no-capture");
    expect(SESSION_RECORDING_PRIVACY).toEqual({
      maskAllInputs: true,
      blockClass: "ph-no-capture",
    });
  });

  it("posthog.init übernimmt diese Einstellungen", () => {
    const client = readFileSync(join(ROOT, "lib/analytics/client.ts"), "utf8");
    expect(client).toContain("session_recording: { ...SESSION_RECORDING_PRIVACY }");
  });

  it.each([
    ["Kasse und Bestellbestätigung", CheckoutLayout],
    ["Kundenkonto", KontoRootLayout],
  ])("%s: alles liegt im ausgeblendeten Bereich", (_name, Layout) => {
    const html = renderToStaticMarkup(
      createElement(Layout, null, createElement("p", null, "Anna Muster, Bahnhofstrasse 1")),
    );
    expect(html).toBe(
      '<div class="ph-no-capture" style="display:contents"><p>Anna Muster, Bahnhofstrasse 1</p></div>',
    );
  });

  it("die Seiten mit Personendaten liegen unter diesen Layouts", () => {
    // Zieht eine dieser Seiten um, fällt sie aus dem Schutz des Layouts. Dann schlägt
    // dieser Test an.
    const pages = [...pagesUnder(join(ROOT, "app/checkout")), ...pagesUnder(join(ROOT, "app/konto"))];
    expect(pages).toEqual(
      expect.arrayContaining([
        "app/checkout/page.tsx",
        "app/checkout/bestellung/[id]/page.tsx",
        "app/konto/(bereich)/page.tsx",
        "app/konto/(bereich)/adressen/page.tsx",
        "app/konto/(bereich)/profil/page.tsx",
        "app/konto/(bereich)/bestellungen/page.tsx",
      ]),
    );
  });
});
