import { test, expect, registerAccount, uniqueEmail } from "./fixtures";

/**
 * Bestand im Shop. Die Fixtures stehen in e2e/mock-backend/catalog.mjs:
 *   - Kailar:  Bestandsführung an, 7 Stück, Stufen ab 1 und ab 10
 *   - PURIZE:  Bestandsführung an, 0 Stück
 * Alle übrigen Produkte führen keinen Bestand (unbegrenzt).
 */
const knapp = { handle: "kailar-filter-5-9mm-65stk-weiss", title: "Kailar Filter 5.9 mm, 65 Stk. weiss" };
const leer = { handle: "purize-xtra-slim-6mm", title: "PURIZE XTRA Slim Aktivkohlefilter 6 mm" };

test("Stufe über dem Bestand ist gesperrt und nennt den Grund", async ({ page }) => {
  await page.goto(`/products/${knapp.handle}`);

  const tiers = page.getByRole("group", { name: "Menge wählen" });
  const zehn = tiers.getByRole("button", { name: /10 Stück/ });
  await expect(zehn).toBeDisabled();
  await expect(zehn).toHaveAttribute("title", "Nur noch 7 Stück verfügbar");
  await expect(zehn).toHaveAccessibleName(/Nur noch 7 Stück verfügbar/);
  await expect(page.getByText("Nur noch 7 verfügbar")).toBeVisible();
});

test("Die Mengeneingabe wird auf den Bestand gekappt", async ({ page }) => {
  await page.goto(`/products/${knapp.handle}`);
  const input = page.getByLabel("Menge", { exact: true });
  const plus = page.getByRole("button", { name: "Menge erhöhen" });

  await input.fill("50");
  await expect(input).toHaveValue("7");
  await expect(plus).toBeDisabled();

  await input.fill("6");
  await expect(plus).toBeEnabled();
  await plus.click();
  await expect(input).toHaveValue("7");
  await expect(plus).toBeDisabled();
});

test("Im Warenkorb endet das «+» beim Bestand", async ({ page }) => {
  await page.goto(`/products/${knapp.handle}`);
  await page.getByLabel("Menge", { exact: true }).fill("50");
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();

  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toContainText("7 Artikel");
  await expect(
    drawer.getByRole("button", { name: `Menge von ${knapp.title} erhöhen` }),
  ).toBeDisabled();
  await expect(drawer.getByRole("link", { name: "Zur Kasse" })).toBeVisible();
});

test("Ausverkaufte Produkte lassen sich nicht bestellen", async ({ page }) => {
  await page.goto(`/products/${leer.handle}`);
  // Statt der gesperrten Kaufbox steht die unverbindliche Anfrage.
  await expect(page.getByRole("button", { name: "Nachbestellung anfragen" })).toBeVisible();
  await expect(page.getByRole("button", { name: /in den warenkorb/i })).toHaveCount(0);
  // Keine Versandangaben neben «Derzeit ausverkauft».
  const zeile = page.locator("[data-testid^='delivery-line']:visible");
  await expect(zeile).toHaveText("Derzeit ausverkauft");
});

test("Ausverkaufte Kachel: ausgegraut mit Schriftzug, lieferbare ohne", async ({ page }) => {
  await page.goto("/");
  const kachel = (handle: string) => page.locator(`article:has(a[href="/products/${handle}"])`).first();
  await expect(kachel(leer.handle).getByText("Ausverkauft", { exact: true })).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
  const alle = await page.locator("article").count();
  expect(await page.locator("article").getByText("Ausverkauft", { exact: true }).count()).toBeLessThan(alle);
});

const BACKEND = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;
const DANKE = "Danke für deine Nachricht – wir melden uns bei dir!";

type Anfrage = { product_id: string; variant_id?: string; menge: number; email?: string; angemeldet: boolean };

async function anfragen(request: import("@playwright/test").APIRequestContext) {
  const res = await request.get(`${BACKEND}/e2e/ausverkauft-anfrage`);
  return ((await res.json()) as { anfragen: Anfrage[] }).anfragen;
}

test("Nachbestell-Anfrage als Gast: erst mit gültiger E-Mail, danach nur noch der Dank", async ({ page, request }) => {
  const email = uniqueEmail();
  await page.goto(`/products/${leer.handle}`);
  const box = page.getByRole("region", { name: "Nachbestellung anfragen" });
  await box.getByRole("button", { name: "Nachbestellung anfragen" }).click();

  await expect(box.getByText(/du bezahlst jetzt nichts/i)).toBeVisible();
  const senden = box.getByRole("button", { name: "Unverbindlich bestellen" });
  await box.getByLabel(/Menge/).fill("12");
  await expect(senden).toBeDisabled();
  await box.getByLabel(/E-Mail/).fill("kunde@");
  await expect(senden).toBeDisabled();
  await box.getByLabel(/E-Mail/).fill(email);
  await expect(senden).toBeEnabled();
  await senden.click();

  await expect(box.getByText(DANKE)).toBeVisible();
  await expect(box.getByRole("button")).toHaveCount(0);
  await expect(box.getByLabel(/Menge/)).toHaveCount(0);

  const meine = (await anfragen(request)).filter((a) => a.email === email);
  expect(meine).toHaveLength(1);
  expect(meine[0]).toMatchObject({ product_id: "prod_purizextra", menge: 12, angemeldet: false });
});

test("Nachbestell-Anfrage angemeldet: kein E-Mail-Feld, die Adresse kommt aus dem Konto", async ({ page, request }, info) => {
  await registerAccount(page, uniqueEmail());
  await page.goto(`/products/${leer.handle}`);
  const box = page.getByRole("region", { name: "Nachbestellung anfragen" });
  await box.getByRole("button", { name: "Nachbestellung anfragen" }).click();
  await expect(box.getByLabel(/E-Mail/)).toHaveCount(0);

  // Eigene Menge je Projekt: beide laufen gegen dasselbe Mock-Backend.
  const menge = info.project.name === "mobile" ? 41 : 42;
  await box.getByLabel(/Menge/).fill(String(menge));
  await box.getByRole("button", { name: "Unverbindlich bestellen" }).click();
  await expect(box.getByText(DANKE)).toBeVisible();

  const meine = (await anfragen(request)).filter((a) => a.menge === menge);
  expect(meine.length).toBeGreaterThan(0);
  expect(meine[0].angemeldet).toBe(true);
  expect(meine[0].email).toBeUndefined();
});
