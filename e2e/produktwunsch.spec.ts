import type { APIRequestContext, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/**
 * «Fehlt etwas, was du suchst?» über den Produkten jeder Liste.
 * Das Mock-Backend nimmt den Wunsch wie die echte Route an (204) und gibt ihn
 * über /e2e/produktwunsch zurück.
 */

const BACKEND = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;

type Wunsch = { wunsch: string; email?: string; kontext: Record<string, string> };

async function empfangen(request: APIRequestContext) {
  const res = await request.get(`${BACKEND}/e2e/produktwunsch`);
  return ((await res.json()) as { wuensche: Wunsch[] }).wuensche;
}

const box = (page: Page) =>
  page.getByRole("region", { name: "Fehlt etwas, was du suchst?" });

/** Klappt das Formular auf und gibt den Block zurück. */
async function oeffnen(page: Page) {
  const b = box(page);
  await b.getByRole("button", { name: "Schreib uns" }).click();
  await expect(b.getByLabel("Nachricht")).toBeVisible();
  return b;
}

/** Steht der Block genau einmal da, vor der ersten Produktkachel? */
const vorDenProdukten = (page: Page) =>
  page.evaluate(() => {
    const bloecke = document.querySelectorAll('section[aria-label="Fehlt etwas, was du suchst?"]');
    const erste = document.querySelector("main article") ?? document.querySelector("article");
    return Boolean(
      bloecke.length === 1 &&
        erste &&
        bloecke[0].compareDocumentPosition(erste) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

for (const pfad of ["/", "/kategorie/papers", "/suche?q=papers"]) {
  test(`Block steht zugeklappt über den Produkten: ${pfad}`, async ({ page }) => {
    await page.goto(pfad);
    const b = box(page);
    await expect(b).toBeVisible();
    await expect(b.getByRole("button", { name: "Schreib uns" })).toHaveAttribute("aria-expanded", "false");
    await expect(b.getByLabel("Nachricht")).toBeHidden();
    expect(await vorDenProdukten(page)).toBe(true);
    // Mittig, und niedrig genug, dass die Produkte im ersten Bildschirm bleiben.
    const knopf = (await b.getByRole("button", { name: "Schreib uns" }).boundingBox())!;
    const titel = (await b.getByRole("heading").boundingBox())!;
    const links = Math.min(knopf.x, titel.x);
    const rechts = Math.max(knopf.x + knopf.width, titel.x + titel.width);
    expect(Math.abs((links + rechts) / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(8);
    expect((await b.boundingBox())!.height).toBeLessThanOrEqual(100);
  });
}

test("Block steht auch bei null Treffern, nach dem Hinweis", async ({ page }) => {
  await page.goto("/suche?q=zzzzqqqq");
  const hinweis = page.getByRole("heading", { name: "Keine Treffer" });
  await expect(hinweis).toBeVisible();
  await expect(box(page)).toBeVisible();
  expect((await box(page).boundingBox())!.y).toBeGreaterThan((await hinweis.boundingBox())!.y);
});

test("Auf- und Zuklappen: Fokus im ersten Feld, Text bleibt erhalten", async ({ page }) => {
  await page.goto("/kategorie/papers");
  const b = await oeffnen(page);
  await expect(b.getByLabel(/E-Mail/)).toBeFocused();
  const schliessen = b.getByRole("button", { name: "Schliessen" });
  await expect(schliessen).toHaveAttribute("aria-expanded", "true");
  const ziel = await schliessen.getAttribute("aria-controls");
  await expect(page.locator(`#${ziel}`)).toBeVisible();

  await b.getByLabel("Nachricht").fill("Angefangener Text");
  await schliessen.click();
  await expect(b.getByLabel("Nachricht")).toBeHidden();
  await oeffnen(page);
  await expect(b.getByLabel("Nachricht")).toHaveValue("Angefangener Text");
});

test("Wunsch senden: Erfolgsmeldung, Kontext kommt im Backend an", async ({ page, request }) => {
  await page.goto("/kategorie/papers");
  const b = await oeffnen(page);

  await b.getByLabel("Nachricht").fill("Hanfblättchen King Size");
  await b.getByLabel(/E-Mail/).fill("kunde@example.ch");
  await b.getByRole("button", { name: "Absenden" }).click();

  await expect(b.getByText("Danke! Wir melden uns, falls wir es aufnehmen.")).toBeVisible();
  // Es bleibt nur der Dank: Formular, Titelzeile und Knopf sind weg.
  await expect(b.getByText("Danke! Wir melden uns, falls wir es aufnehmen.")).toBeFocused();
  await expect(b.getByRole("button")).toHaveCount(0);
  await expect(b.getByRole("textbox")).toHaveCount(0);

  const alle = await empfangen(request);
  const mein = alle.find((w) => w.wunsch === "Hanfblättchen King Size");
  expect(mein).toBeTruthy();
  expect(mein?.email).toBe("kunde@example.ch");
  expect(mein?.kontext.kategorie).toBe("Papers");
  expect(mein?.kontext.url).toContain("/kategorie/papers");
});

test("Wunsch aus der Suche trägt den Suchbegriff", async ({ page, request }) => {
  await page.goto("/suche?q=drehmaschine");
  const b = await oeffnen(page);
  await b.getByLabel("Nachricht").fill("Drehmaschine aus Metall");
  await b.getByRole("button", { name: "Absenden" }).click();
  await expect(b.getByText("Danke! Wir melden uns, falls wir es aufnehmen.")).toBeVisible();

  const mein = (await empfangen(request)).find((w) => w.wunsch === "Drehmaschine aus Metall");
  expect(mein?.kontext.suche).toBe("drehmaschine");
  expect(mein?.email).toBeUndefined();
});

test("Leerer Wunsch wird abgewiesen und nicht gesendet", async ({ page, request }) => {
  // Eindeutige Adresse als Marke: die Projekte laufen parallel gegen dasselbe Mock-Backend.
  const marke = `leer-${Date.now()}@example.ch`;
  await page.goto("/kategorie/papers");
  const b = await oeffnen(page);

  await b.getByLabel("Nachricht").fill("   ");
  await b.getByLabel(/E-Mail/).fill(marke);
  await b.getByRole("button", { name: "Absenden" }).click();

  await expect(b.getByText("Bitte beschreibe kurz, welches Produkt dir fehlt.")).toBeVisible();
  await expect(b.getByLabel("Nachricht")).toHaveAttribute("aria-invalid", "true");
  expect((await empfangen(request)).some((w) => w.email === marke)).toBe(false);
});

test("Zweiter Wunsch innerhalb einer Minute wird im Browser gebremst", async ({ page, request }) => {
  await page.goto("/kategorie/papers");
  const b = await oeffnen(page);
  await b.getByLabel("Nachricht").fill("Erster Wunsch für die Bremse");
  await b.getByRole("button", { name: "Absenden" }).click();
  await expect(b.getByText("Danke! Wir melden uns, falls wir es aufnehmen.")).toBeVisible();

  // Auch nach dem Neuladen: der Zeitpunkt liegt in localStorage.
  await page.reload();
  await oeffnen(page);
  await b.getByLabel("Nachricht").fill("Zweiter Wunsch für die Bremse");
  await b.getByRole("button", { name: "Absenden" }).click();
  await expect(b.getByText("Du hast gerade schon einen Wunsch geschickt. Bitte warte eine Minute.")).toBeVisible();
  await expect(b.getByLabel("Nachricht")).toHaveValue("Zweiter Wunsch für die Bremse");

  const alle = await empfangen(request);
  expect(alle.some((w) => w.wunsch === "Zweiter Wunsch für die Bremse")).toBe(false);
});
