import { afterEach, describe, expect, it, vi } from "vitest";
import { generateMetadata } from "./page";

/**
 * Ein `robots` der Seite ERSETZT das des Layouts; ein festes `index: true` höbe die
 * Sperre auf Staging auf.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Impressum-Metadaten", () => {
  it("indexierbar: index, nofollow — wie bisher", () => {
    vi.stubEnv("SITE_INDEXABLE", "true");
    expect(generateMetadata().robots).toEqual({ index: true, follow: false });
  });

  it("gesperrt: die Seite hebt die Sperre nicht auf", () => {
    vi.stubEnv("SITE_INDEXABLE", undefined);
    expect(generateMetadata().robots).toEqual({ index: false, follow: false });
  });
});
