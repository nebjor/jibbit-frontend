import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

/**
 * Vertragstests auf dem QUELLTEXT (vitest läuft in Node, ohne React —
 * dasselbe Muster wie ShopTrust.test.ts). Die Logik dahinter (Prüfung,
 * Meldungen, «alles ausverkauft?») testen lib/ausverkauft-anfrage/validate.test.ts
 * und lib/stock.test.ts; hier geht es um Aufbau und Barrierefreiheit.
 */

function read(rel: string): string {
  return readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8")
}

const tsx = read("./AusverkauftAnfrage.tsx")
const action = read("../lib/ausverkauft-anfrage/actions.ts")
const code = tsx.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")
const actionCode = action.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")

describe("AusverkauftAnfrage — Aufbau", () => {
  it("ist eine Client-Komponente und schickt per Server Action", () => {
    expect(tsx.startsWith('"use client"')).toBe(true)
    expect(code).toMatch(/useActionState[\s\S]*ausverkauftAnfrageSenden/)
    expect(action.startsWith('"use server"')).toBe(true)
  })

  it("Einstieg «Nachbestellung anfragen», Absenden «Unverbindlich bestellen», Hinweis aufs Nichtbezahlen", () => {
    // «Derzeit ausverkauft» steht schon in der Verfügbarkeitszeile der Seite.
    expect(code).not.toContain("ausverkauft.")
    expect(code).toMatch(/>\s*Nachbestellung anfragen\s*</)
    expect(code).toMatch(/>\s*Unverbindlich bestellen\s*</)
    expect(code).toContain("{HINWEIS_UNVERBINDLICH}")
  })

  it("nach dem Versand: Formular und Knöpfe weg, nur der Dank im Live-Bereich", () => {
    expect(code).toMatch(/!fertig && !offen &&/)
    expect(code).toMatch(/!fertig && offen &&/)
    expect(code).toMatch(/role="status" aria-live="polite"/)
    expect(code).toMatch(/fertig \?[\s\S]*\{MELDUNG_DANKE\}/)
  })

  it("Variantenwahl nur bei mehreren Varianten, sonst ein verstecktes Feld", () => {
    expect(code).toMatch(/mehrere \?[\s\S]*<select[\s\S]*name="varianteId"[\s\S]*:\s*\(\s*<input type="hidden" name="varianteId"/)
  })

  it("E-Mail-Feld nur ohne Anmeldung, Pflicht, und der Knopf wartet auf eine gültige Adresse", () => {
    expect(code).toMatch(/angemeldet \?[\s\S]*Kontos[\s\S]*:\s*\([\s\S]*name="email"/)
    expect(code).toMatch(/const emailOk = angemeldet \|\| emailGueltig\(email\)/)
    expect(code).toMatch(/disabled=\{!bereit \|\| pending\}/)
  })

  it("jedes sichtbare Feld hat ein Label", () => {
    for (const id of ["anfrage-variante", "anfrage-menge", "anfrage-email"]) {
      expect(code).toContain(`htmlFor="${id}"`)
      expect(code).toContain(`id="${id}"`)
    }
  })

  it("Honigtopf wie beim Produktwunsch: unsichtbar, nicht per Tab erreichbar", () => {
    expect(code).toMatch(/aria-hidden="true"[\s\S]*name="website"[\s\S]*tabIndex=\{-1\}/)
  })

  it("die Server Action schickt angemeldet das Token mit, nie die Adresse ins Log", () => {
    expect(actionCode).toMatch(/token \? bearer\(token\) : \{\}/)
    expect(actionCode).toMatch(/angemeldet: Boolean\(token\)/)
    expect(actionCode).not.toMatch(/console\./)
  })
})
