import { describe, expect, it } from "vitest"
import {
  MELDUNG_ANMELDUNG,
  MELDUNG_DANKE,
  MELDUNG_EMAIL_FEHLT,
  MELDUNG_EMAIL_UNGUELTIG,
  MELDUNG_FEHLER,
  MELDUNG_MENGE,
  MELDUNG_NEU_LADEN,
  MELDUNG_VARIANTE,
  MELDUNG_WIEDER_DA,
  MELDUNG_ZU_VIELE,
  MENGE_MAX,
  emailGueltig,
  meldungFuerStatus,
  mengeAusEingabe,
  mengeEingabe,
  pruefeAnfrage,
} from "./validate"

const gast = { angemeldet: false }
const konto = { angemeldet: true }
const basis = { produktId: "prod_01HABC", varianteId: "variant_01HXYZ", menge: "30", email: " kunde@example.ch " }

describe("pruefeAnfrage", () => {
  it("Gast: nimmt eine gültige Anfrage an und trimmt die Adresse", () => {
    expect(pruefeAnfrage(basis, gast)).toEqual({
      art: "ok",
      payload: { product_id: "prod_01HABC", variant_id: "variant_01HXYZ", menge: 30, email: "kunde@example.ch" },
    })
  })

  it("Gast: E-Mail ist Pflicht und muss stimmen", () => {
    expect(pruefeAnfrage({ ...basis, email: "  " }, gast)).toEqual({
      art: "ungueltig",
      fieldErrors: { email: MELDUNG_EMAIL_FEHLT },
    })
    expect(pruefeAnfrage({ ...basis, email: "kein-at" }, gast)).toEqual({
      art: "ungueltig",
      fieldErrors: { email: MELDUNG_EMAIL_UNGUELTIG },
    })
  })

  it("angemeldet: keine E-Mail nötig, und eine mitgeschickte wird verworfen", () => {
    expect(pruefeAnfrage({ ...basis, email: "" }, konto)).toEqual({
      art: "ok",
      payload: { product_id: "prod_01HABC", variant_id: "variant_01HXYZ", menge: 30 },
    })
    const r = pruefeAnfrage({ ...basis, email: "fremd@example.ch" }, konto)
    expect(r.art === "ok" && "email" in r.payload).toBe(false)
  })

  it("Menge 1–100, nur ganze Zahlen", () => {
    for (const menge of ["0", "101", "1.5", "-3", "abc", "", undefined, 5]) {
      const r = pruefeAnfrage({ ...basis, menge }, gast)
      expect(r).toEqual({ art: "ungueltig", fieldErrors: { menge: MELDUNG_MENGE } })
    }
    expect(pruefeAnfrage({ ...basis, menge: String(MENGE_MAX) }, gast).art).toBe("ok")
    expect(pruefeAnfrage({ ...basis, menge: "1" }, gast).art).toBe("ok")
  })

  it("weist fremde IDs ab", () => {
    expect(pruefeAnfrage({ ...basis, varianteId: "" }, gast)).toEqual({
      art: "ungueltig",
      fieldErrors: { variante: MELDUNG_VARIANTE },
    })
    expect(pruefeAnfrage({ ...basis, produktId: "prod_<x>" }, gast)).toEqual({
      art: "ungueltig",
      fieldErrors: { produkt: MELDUNG_NEU_LADEN },
    })
  })

  it("Honigtopf gefüllt: Spam, egal was sonst drinsteht", () => {
    expect(pruefeAnfrage({ ...basis, website: "http://spam.example" }, gast)).toEqual({ art: "spam" })
    expect(pruefeAnfrage({ website: "x" }, gast)).toEqual({ art: "spam" })
    expect(pruefeAnfrage({ ...basis, website: "  " }, gast).art).toBe("ok")
  })
})

describe("emailGueltig", () => {
  it("schaltet den Knopf nur bei einer brauchbaren Adresse frei", () => {
    expect(emailGueltig("kunde@example.ch")).toBe(true)
    expect(emailGueltig("  kunde@example.ch  ")).toBe(true)
    for (const s of ["", "   ", "kunde", "kunde@", "kunde@example", "a b@example.ch", "a".repeat(250) + "@x.ch"]) {
      expect(emailGueltig(s)).toBe(false)
    }
  })
})

describe("mengeAusEingabe / mengeEingabe", () => {
  it("liest nur ganze Zahlen im Bereich", () => {
    expect(mengeAusEingabe("12")).toBe(12)
    expect(mengeAusEingabe(" 7 ")).toBe(7)
    expect(mengeAusEingabe("0")).toBeNull()
    expect(mengeAusEingabe("101")).toBeNull()
    expect(mengeAusEingabe(12)).toBeNull()
  })

  it("lässt im Feld nur Ziffern stehen", () => {
    expect(mengeEingabe("1a2")).toBe("12")
    expect(mengeEingabe("007")).toBe("7")
    expect(mengeEingabe("12345")).toBe("123")
    expect(mengeEingabe("")).toBe("")
  })
})

describe("meldungFuerStatus", () => {
  it("übersetzt die Antworten des Backends", () => {
    expect(meldungFuerStatus(429)).toBe(MELDUNG_ZU_VIELE)
    expect(meldungFuerStatus(409)).toBe(MELDUNG_WIEDER_DA)
    expect(meldungFuerStatus(404)).toBe(MELDUNG_NEU_LADEN)
    expect(meldungFuerStatus(400)).toBe(MELDUNG_NEU_LADEN)
    expect(meldungFuerStatus(401)).toBe(MELDUNG_ANMELDUNG)
    expect(meldungFuerStatus(502)).toBe(MELDUNG_FEHLER)
    expect(meldungFuerStatus(undefined)).toBe(MELDUNG_FEHLER)
  })

  it("hat den verlangten Dankestext", () => {
    expect(MELDUNG_DANKE).toBe("Danke für deine Nachricht – wir melden uns bei dir!")
  })
})
