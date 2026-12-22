import type { Page } from "@playwright/test";
import { test, expect, SHOP, addToCart, chf, registerAccount, uniqueEmail } from "./fixtures";

/**
 * Bildvergleich der wichtigsten Ansichten. Erneuern und Hintergrund:
 * docs/bildvergleich.md
 */

// Die Schriften kommen vom Betriebssystem; nur Linux passt zu den Referenzbildern.
test.skip(process.platform !== "linux", "Referenzbilder gelten nur für die CI-Umgebung.");

const BACKEND_URL = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;

/** Alles, was von Uhr oder Reihenfolge der Tests abhängt, auf feste Werte. */
async function einfrieren(page: Page) {
  await page.evaluate(() => {
    for (const bild of document.images) bild.loading = "eager";
  });
  // Erst warten, dann die Uhr anhalten: sonst bleibt die Ladeanimation von
  // MediaImage stehen, weil React das fertige Bild nicht mehr übernimmt.
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.clock.pauseAt(Date.now() + 1_000);

  await page.evaluate(() => {
    const feste: [RegExp, string][] = [
      [/^noch \d.*$/, "noch 23 h 12 min"],
      [/^Nur bis .*$/, "Nur bis 1. Januar, 12:00 Uhr"],
      [/^© \d{4}/, "© 2026"],
      [/^Bestellung \d+$/, "Bestellung 1"],
    ];
    for (const el of document.querySelectorAll("p, span")) {
      if (el.children.length) continue;
      const text = el.textContent ?? "";
      const treffer = feste.find(([muster]) => muster.test(text));
      if (treffer) el.textContent = text.replace(...treffer);
    }
    window.scrollTo(0, 0);
  });
  await page.mouse.move(0, 0);
}

async function vergleiche(page: Page, name: string, { fullPage = true } = {}) {
  await einfrieren(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage });
}

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test("Bild: Startseite", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("aktion-restzeit")).toBeVisible();
  await vergleiche(page, "startseite");
});

test("Bild: Kategorie", async ({ page }) => {
  await page.goto("/kategorie/filter-tips");
  await expect(page.getByTestId("aktion-restzeit")).toBeVisible();
  await vergleiche(page, "kategorie");
});

test("Bild: Produkt lieferbar", async ({ page }) => {
  await page.goto(`/products/${SHOP.papers.handle}`);
  await expect(page.getByTestId("aktion-restzeit")).toBeVisible();
  await vergleiche(page, "produkt-lieferbar");
});

test("Bild: Produkt ausverkauft", async ({ page }) => {
  await page.goto("/products/purize-xtra-slim-6mm");
  await expect(page.getByTestId("aktion-restzeit")).toBeVisible();
  await vergleiche(page, "produkt-ausverkauft");
});

test("Bild: Warenkorb", async ({ page }) => {
  await page.goto(`/products/${SHOP.ashtray.handle}`);
  await addToCart(page, chf(SHOP.ashtray.price));
  await vergleiche(page, "warenkorb", { fullPage: false });
});

test("Bild: Kasse", async ({ page }) => {
  await registerAccount(page, uniqueEmail());
  await page.goto(`/products/${SHOP.ashtray.handle}`);
  const drawer = await addToCart(page, chf(SHOP.ashtray.price));
  await drawer.getByRole("link", { name: "Zur Kasse" }).click();

  await page.getByLabel(/^E-Mail/).fill("kundin@example.ch");
  await page.getByLabel(/^Vorname/).fill("Jana");
  await page.getByLabel(/^Nachname/).fill("Muster");
  await page.getByLabel(/^Strasse und Nummer/).fill("Musterweg 1");
  await page.getByLabel(/^PLZ/).fill("8001");
  await page.getByLabel(/^Ort/).fill("Zürich");
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByRole("button", { name: /Jetzt kaufen · CHF\s*31\.50/ })).toBeEnabled();
  await vergleiche(page, "kasse");
});

test("Bild: Bestellbestätigung", async ({ page, request }) => {
  const headers = { "x-publishable-api-key": "pk_e2e" };
  const post = async (pfad: string, data = {}) =>
    (await request.post(`${BACKEND_URL}/store/carts${pfad}`, { headers, data })).json();
  const { cart } = await post("");
  await post(`/${cart.id}/line-items`, { variant_id: "var_raw_ruby", quantity: 1 });
  await post(`/${cart.id}`, {
    email: "kundin@example.ch",
    shipping_address: {
      first_name: "Jana",
      last_name: "Muster",
      address_1: "Musterweg 1",
      postal_code: "8001",
      city: "Zürich",
      country_code: "ch",
    },
  });
  await post(`/${cart.id}/shipping-methods`, { option_id: "so_swiss_standard" });
  const { order } = await post(`/${cart.id}/complete`);

  await page.goto(`/checkout/bestellung/${order.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Danke — das ist bestellt.");
  await vergleiche(page, "bestellbestaetigung");
});
