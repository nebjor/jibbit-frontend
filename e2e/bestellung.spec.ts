import { test, expect, AGE_COOKIE, CONSENT_COOKIE, SHOP, consentCookieValue } from "./fixtures";
import type { APIRequestContext, Page } from "@playwright/test";

/**
 * Die Bezahlseite von zahls.ch lässt sich nicht nachspielen. Die Bestellung entsteht
 * darum direkt im Mock-Backend, der Browser öffnet nur die Bestätigung.
 * Google Kundenrezensionen darf nur auf jibbit.ch laden. Der Testmandant heisst
 * test.jibbit.ch und hat eine Merchant-ID; geprüft wird, dass trotz Einwilligung NICHTS
 * an Google geht.
 */

const BACKEND_URL = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 9100}`;

async function placeOrder(
  request: APIRequestContext,
  { pickup = false }: { pickup?: boolean } = {},
): Promise<string> {
  const headers = { "x-publishable-api-key": "pk_e2e" };
  const { cart } = await (await request.post(`${BACKEND_URL}/store/carts`, { headers })).json();

  await request.post(`${BACKEND_URL}/store/carts/${cart.id}/line-items`, {
    headers,
    data: { variant_id: "var_raw_ruby", quantity: 1 },
  });
  await request.post(`${BACKEND_URL}/store/carts/${cart.id}`, {
    headers,
    data: {
      email: "kundin@example.ch",
      // Bei Abholung ist die Lieferadresse der Laden (lib/checkout/pickup.ts).
      shipping_address: pickup
        ? {
            first_name: "Jana",
            last_name: "Muster",
            address_1: "Unterwegli 1",
            address_2: "Abholung im Laden",
            postal_code: "8404",
            city: "Winterthur",
            country_code: "ch",
            phone: "076 414 08 90",
          }
        : {
            first_name: "Jana",
            last_name: "Muster",
            address_1: "Musterweg 1",
            postal_code: "8001",
            city: "Zürich",
            country_code: "ch",
          },
      metadata: { pickup },
    },
  });
  if (pickup) {
    await request.post(`${BACKEND_URL}/store/carts/${cart.id}/shipping-methods`, {
      headers,
      data: { option_id: "so_pickup", data: { pickup: true } },
    });
  }

  const completed = await (
    await request.post(`${BACKEND_URL}/store/carts/${cart.id}/complete`, { headers })
  ).json();
  expect(completed.type).toBe("order");
  return completed.order.id as string;
}

function watchGoogleRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (req) => {
    if (/google\.com|gstatic\.com|googleapis\.com/.test(req.url())) seen.push(req.url());
  });
  return seen;
}

test("zeigt Bestellnummer, Artikel und Adresse", async ({ page, request }) => {
  const orderId = await placeOrder(request);

  await page.goto(`/checkout/bestellung/${orderId}`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Danke — das ist bestellt." }),
  ).toBeVisible();
  await expect(page.getByText("kundin@example.ch")).toBeVisible();
  await expect(page.getByText(SHOP.ashtray.title)).toBeVisible();
  await expect(page.getByText("8001 Zürich")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lieferadresse" })).toBeVisible();
});

test("Abholung im Laden: zeigt Abholort und Zeiten statt einer Lieferadresse", async ({
  page,
  request,
}) => {
  const orderId = await placeOrder(request, { pickup: true });

  await page.goto(`/checkout/bestellung/${orderId}`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Danke — das ist bestellt." }),
  ).toBeVisible();
  await expect(page.getByText(/holst sie bei uns im Laden ab/)).toBeVisible();
  const info = page.getByTestId("pickup-info");
  await expect(info).toContainText("Abholung im Laden");
  await expect(info).toContainText("Unterwegli 1");
  await expect(info).toContainText("8404 Winterthur");
  await expect(info).toContainText("Mo–Fr 09:00–17:00");
  await expect(page.getByRole("heading", { name: "Lieferadresse" })).toHaveCount(0);
  // Die Zeile heisst «Abholung» und kostet CHF 0.00.
  await expect(page.getByText("Abholung", { exact: true })).toBeVisible();
  await expect(page.getByText(/Paket unterwegs/)).toHaveCount(0);
});

test("lädt Googles Opt-in-Modul NICHT auf dem Staging-Mandanten — auch mit Einwilligung", async ({
  page,
  context,
  request,
  baseURL,
}) => {
  // Mit Einwilligung sperrt nur noch die Domain.
  await context.addCookies([
    { name: AGE_COOKIE, value: "18plus", url: baseURL! },
    { name: CONSENT_COOKIE, value: consentCookieValue(true), url: baseURL! },
  ]);
  const orderId = await placeOrder(request);
  const google = watchGoogleRequests(page);

  await page.goto(`/checkout/bestellung/${orderId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Danke — das ist bestellt." }),
  ).toBeVisible();
  // Das Skript käme erst NACH der Hydration, darum warten.
  await page.waitForLoadState("networkidle");

  expect(google).toEqual([]);
  expect(await page.locator("script[src*='apis.google.com']").count()).toBe(0);
  expect(await page.evaluate(() => typeof window.renderOptIn)).toBe("undefined");
});

test("lädt ohne Einwilligung keine Drittskripte", async ({ page, request }) => {
  // Die Fixture steht auf «nur notwendige».
  const orderId = await placeOrder(request);
  const google = watchGoogleRequests(page);

  await page.goto(`/checkout/bestellung/${orderId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Danke — das ist bestellt." }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");

  expect(google).toEqual([]);
  expect(await page.locator("script[src*='apis.google.com']").count()).toBe(0);
});
