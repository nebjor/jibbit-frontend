import { test, expect, SHOP, chf, registerAccount, uniqueEmail } from "./fixtures";

/** JIBBIT20 im Mock-Backend: 20 %, einmal pro Konto, gezählt beim Abschluss. */
const { papers } = SHOP;
const BACKEND = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;

async function zurKasse(page: import("@playwright/test").Page) {
  await page.goto(`/products/${papers.handle}`);
  await page.getByRole("button", { name: new RegExp(papers.tierLabel) }).click();
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toContainText(chf(papers.lineTotal));
  await drawer.getByRole("link", { name: "Zur Kasse" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kasse" })).toBeVisible();
}

test("Rabattcode: einlösen, entfernen, bestellen — und nur einmal pro Konto", async ({ page, context, request }) => {
  const email = uniqueEmail();
  await registerAccount(page, email);
  await zurKasse(page);

  const summary = page.getByRole("complementary", { name: "Bestellübersicht" });
  const feld = summary.getByLabel("Rabattcode", { exact: true });
  const einloesen = summary.getByRole("button", { name: "Einlösen" });
  await expect(einloesen).toBeDisabled();

  await feld.fill("QUATSCH");
  await einloesen.click();
  await expect(summary.getByText(/Diesen Rabattcode gibt es nicht/)).toBeVisible();

  await feld.fill("jibbit20");
  await einloesen.click();
  await expect(summary.getByText("Rabatt mit Code JIBBIT20 (bereits abgezogen)")).toBeVisible();
  await expect(summary).toContainText(chf((Number(papers.lineTotal) * 0.2).toFixed(2)));

  await summary.getByRole("button", { name: "Rabattcode JIBBIT20 entfernen" }).click();
  await expect(feld).toBeVisible();
  await expect(summary.getByText(/bereits abgezogen/)).toHaveCount(0);

  await feld.fill("JIBBIT20");
  await einloesen.click();
  await expect(summary.getByText("Rabatt mit Code JIBBIT20 (bereits abgezogen)")).toBeVisible();

  await page.getByLabel(/^E-Mail/).fill(email);
  await page.getByLabel(/^Vorname/).fill("Jana");
  await page.getByLabel(/^Nachname/).fill("Muster");
  await page.getByLabel(/^Strasse und Nummer/).fill("Unterwegli 1");
  await page.getByLabel(/^PLZ/).fill("8404");
  await page.getByLabel(/^Ort/).fill("Winterthur");
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByRole("button", { name: /Jetzt kaufen/ })).toBeEnabled();
  await expect(summary.getByText("Rabatt mit Code JIBBIT20 (bereits abgezogen)")).toBeVisible();

  // Der Produktions-Build nimmt keine Bestellung ohne Zahlung an: den Abschluss
  // macht der Test deshalb direkt am Mock-Backend, wie nach der Bezahlseite.
  const cartId = (await context.cookies()).find((c) => c.name === "jibbit_cart_id")?.value;
  const res = await request.post(`${BACKEND}/store/carts/${cartId}/complete`);
  expect((await res.json()).type).toBe("order");

  // Zweite Bestellung mit demselben Konto: kein Rabatt mehr.
  await zurKasse(page);
  await feld.fill("JIBBIT20");
  await einloesen.click();
  await expect(summary.getByText(/Du hast ihn schon benutzt/)).toBeVisible();
  await expect(summary.getByText(/bereits abgezogen/)).toHaveCount(0);
});
