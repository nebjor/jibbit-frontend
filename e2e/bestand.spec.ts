import { test, expect } from "./fixtures";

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
  await expect(page.getByRole("button", { name: "Ich will das wieder" })).toBeVisible();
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
const DANKE = "Danke, wir sind informiert und kümmern uns um Nachschub";

test("Interesse an Ausverkauftem: ein Klick, danach steht der Dank im gesperrten Knopf", async ({ page, request }) => {
  const gemeldet = async () =>
    ((await (await request.get(`${BACKEND}/e2e/ausverkauft-anfrage`)).json()) as { anfragen: unknown[] }).anfragen;
  const vorher = (await gemeldet()).length;

  await page.goto(`/products/${leer.handle}`);
  await page.getByRole("button", { name: "Ich will das wieder" }).click();
  await expect(page.getByRole("button", { name: DANKE })).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: DANKE })).toHaveCount(1);

  const neu = (await gemeldet()).slice(vorher);
  expect(neu.length).toBeGreaterThan(0);
  // Nur der Artikel, nichts zur Person.
  for (const a of neu) expect(a).toEqual({ product_id: "prod_purizextra" });
});
