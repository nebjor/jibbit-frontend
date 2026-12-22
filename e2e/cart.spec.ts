import { test, expect, SHOP, chf } from "./fixtures";

const { papers } = SHOP;

test("Hinzufügen öffnet die Schublade mit der Summe der gewählten Stufe", async ({
  page,
}) => {
  await page.goto(`/products/${papers.handle}`);
  await page.getByRole("button", { name: new RegExp(papers.tierLabel) }).click();
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();

  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText(`${papers.tierQuantity} Artikel`);
  await expect(drawer).toContainText(chf(papers.lineTotal));
  await expect(drawer).toContainText(chf(SHOP.shippingRate));
  await expect(drawer).toContainText(chf(SHOP.checkoutTotal));
});

test("Die Mengenknöpfe ändern um 1 und rechnen neu", async ({ page }) => {
  await page.goto(`/products/${papers.handle}`);
  await page.getByRole("button", { name: new RegExp(papers.tierLabel) }).click();
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  await expect(page.getByRole("dialog", { name: "Warenkorb" })).toContainText(
    `${papers.tierQuantity} Artikel`,
  );

  // Nach dem Neuladen arbeitet nichts mehr am Warenkorb.
  await page.reload();
  await page.getByRole("button", { name: "Warenkorb öffnen" }).click();

  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  const more = drawer.getByRole("button", { name: `Menge von ${papers.title} erhöhen` });
  const less = drawer.getByRole("button", {
    name: `Menge von ${papers.title} verringern`,
  });

  // Um 1, nicht um die Stufe.
  await more.click();
  await expect(drawer).toContainText(`${papers.tierQuantity + 1} Artikel`);
  await expect(less).toBeEnabled();
  await less.click();
  await expect(drawer).toContainText(`${papers.tierQuantity} Artikel`);
  await expect(drawer).toContainText(chf(papers.lineTotal));

  // 24 -> 23 verlässt den Stufenpreis, die Zeile bleibt.
  await less.click();
  await expect(drawer).toContainText(`${papers.tierQuantity - 1} Artikel`);
  await expect(drawer).toContainText(chf("44.85")); // 23 x 1.95 (Stufe ab 10)
});

test("Öffnen und Schliessen verschieben den Seiteninhalt nicht", async ({ page }) => {
  await page.goto("/");
  const logo = page.getByRole("link", { name: "jibbit — Startseite" });
  const before = await logo.boundingBox();

  await page.getByRole("button", { name: "Warenkorb öffnen" }).click();
  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toBeVisible();
  // Die Scrollleiste ist weg, der Inhalt darf nicht springen.
  expect(await logo.boundingBox()).toEqual(before);
  const lock = await page.evaluate(() => ({
    overflow: document.body.style.overflow,
    gap: window.innerWidth - document.documentElement.clientWidth,
    padding: document.body.style.paddingRight,
  }));
  expect(lock.overflow).toBe("hidden");
  expect(lock.gap).toBe(0);

  // Bleibt für die Animation kurz im DOM.
  await page.getByRole("button", { name: "Schliessen", exact: true }).click();
  await expect(page.locator('[data-state="closed"][inert]')).toHaveCount(1);
  await expect(drawer).toHaveCount(0);
  expect(await logo.boundingBox()).toEqual(before);
  expect(
    await page.evaluate(() => [
      document.body.style.overflow,
      document.body.style.paddingRight,
    ]),
  ).toEqual(["", ""]);
});

test("Ein leerer Warenkorb sagt es und verlinkt zurück in den Shop", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Warenkorb öffnen" }).click();

  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toContainText("Noch nix drin.");
  await expect(drawer.getByRole("link", { name: "Zum Shop" })).toBeVisible();
});

test("Getippte Menge unter der Stufe: Stufenpreis darunter, Warenkorb erhält die Menge", async ({
  page,
}) => {
  await page.goto(`/products/${papers.handle}`);
  const input = page.getByLabel("Menge", { exact: true });

  // Stufe «ab 10»: 23 × 1.95 = 44.85.
  await input.fill("23");
  await expect(page.getByRole("button", { name: /In den Warenkorb/ })).toContainText("23 × 1.95");
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toContainText("23 Artikel");
  await expect(drawer).toContainText(chf("44.85"));
  await page.keyboard.press("Escape");

  // Stufe «24er Display»: 24 × 1.60 = 38.40. Im Warenkorb danach 23 + 24 = 47 Artikel.
  await input.fill("24");
  await expect(page.getByRole("button", { name: /In den Warenkorb/ })).toContainText("24 × 1.60");
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  await expect(drawer).toContainText("47 Artikel");
});

test("Erster Kauf in frischer Sitzung: Mengenknöpfe sind ohne Schliessen bedienbar", async ({
  page,
  request,
}) => {
  // Das erste Hinzufügen setzt das Cookie, Next rendert danach die Seite neu. Mit
  // langsamem Backend dauert das Sekunden; die Knöpfe dürfen darauf nicht warten.
  const backend = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;
  await request.post(`${backend}/__slow-reads`, { data: { ms: 4000 } });
  try {
    await page.goto(`/products/${papers.handle}`);
    await page.getByRole("button", { name: new RegExp(papers.tierLabel) }).click();
    await page.getByRole("button", { name: /In den Warenkorb/ }).click();

    const drawer = page.getByRole("dialog", { name: "Warenkorb" });
    await expect(drawer).toContainText(`${papers.tierQuantity} Artikel`);
    const more = drawer.getByRole("button", { name: `Menge von ${papers.title} erhöhen` });
    const remove = drawer.getByRole("button", { name: /Entfernen/ });

    // Absichtlich ohne Neuladen und Schliessen.
    await expect(more).toBeEnabled({ timeout: 2500 });
    await expect(remove).toBeEnabled({ timeout: 2500 });
    await more.click();
    await expect(drawer).toContainText(`${papers.tierQuantity + 1} Artikel`);
    await expect(drawer).toBeVisible();
  } finally {
    await request.post(`${backend}/__slow-reads`, { data: { ms: 0 } });
  }
});

test("Wer nach dem Hinzufügen gleich weiterklickt, behält den Artikel — auch bei langsamem Backend", async ({
  page,
}) => {
  await page.goto(`/products/${papers.handle}`);
  let unterwegs = 0;
  await page.route("**/products/**", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    unterwegs++;
    await new Promise((r) => setTimeout(r, 1500));
    unterwegs--;
    await route.continue();
  });
  await page.getByRole("button", { name: new RegExp(papers.tierLabel) }).click();
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await drawer.getByRole("button", { name: "Schliessen", exact: true }).click();
  await expect(drawer).toBeHidden();
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(/\/$/);
  expect(unterwegs).toBe(1);

  await expect(page.getByRole("button", { name: "Warenkorb öffnen" })).toContainText(
    String(papers.tierQuantity),
  );
});
