import { describe, expect, it } from "vitest";
import { eingeloesteCodes, normalisiereCode, rabattLabel } from "./rabattcode";

describe("normalisiereCode", () => {
  it("macht Grossbuchstaben und entfernt Leerzeichen", () => {
    expect(normalisiereCode("  jibbit 20 ")).toBe("JIBBIT20");
  });

  it("lehnt Leeres, Sonderzeichen, Überlänge und Nicht-Text ab", () => {
    for (const x of ["", "   ", "<b>", "A/../B", "A".repeat(41), null, undefined, 20, ["A"]]) {
      expect(normalisiereCode(x)).toBeNull();
    }
  });
});

describe("eingeloesteCodes", () => {
  it("nennt nur von Hand eingelöste Codes", () => {
    expect(
      eingeloesteCodes({
        promotions: [
          { code: "EROEFFNUNG20", is_automatic: true },
          { code: "JIBBIT20", is_automatic: false },
          { code: null, is_automatic: false },
        ],
      }),
    ).toEqual(["JIBBIT20"]);
    expect(eingeloesteCodes({})).toEqual([]);
  });
});

describe("rabattLabel", () => {
  it("nennt den Code, sonst die Aktion", () => {
    expect(rabattLabel(["JIBBIT20"])).toBe("Rabatt mit Code JIBBIT20 (bereits abgezogen)");
    expect(rabattLabel([])).toBe("Aktionsrabatt (bereits abgezogen)");
  });
});
