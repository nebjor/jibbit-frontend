import { test as base, expect, type BrowserContext, type Locator, type Page } from "@playwright/test";

/**
 * `test` beginnt nach Altersabfrage, Cookie-Hinweis und Intro, sonst wartete jeder Test
 * auf die Animation. Diese drei prüft consent.spec.ts.
 */

export const AGE_COOKIE = "jibbit_alterscheck";
export const CONSENT_COOKIE = "jibbit_cookie_consent";
const INTRO_SESSION_KEY = "jibbit-intro-seen";

// Muss CONSENT_VERSION in lib/consent/state.ts entsprechen, sonst kommt der Hinweis
// wieder.
const CONSENT_VERSION = 2;

export function consentCookieValue(analytics: boolean): string {
  return encodeURIComponent(
    JSON.stringify({ v: CONSENT_VERSION, analytics, ts: "2026-01-01T00:00:00.000Z" }),
  );
}

const CONSENT_VALUE = consentCookieValue(false);

async function skipIntro(context: BrowserContext) {
  await context.addInitScript((key: string) => {
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Wirft der Speicher, gibt es ohnehin kein Intro.
    }
  }, INTRO_SESSION_KEY);
}

/** Hat beide Fragen schon beantwortet. */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({ context, baseURL }, provide) => {
    await context.addCookies([
      {
        name: AGE_COOKIE,
        value: "18plus",
        url: baseURL!,
      },
      {
        name: CONSENT_COOKIE,
        value: CONSENT_VALUE,
        url: baseURL!,
      },
    ]);
    await skipIntro(context);
    await provide(context);
  },
});

/** Ohne Cookies, aber auch ohne Intro. */
export const firstVisit = base.extend<{ context: BrowserContext }>({
  context: async ({ context }, provide) => {
    await skipIntro(context);
    await provide(context);
  },
});

export { expect };

/** Was e2e/mock-backend/catalog.mjs ausliefert. */
export const SHOP = {
  productCount: 5,
  papers: {
    handle: "ocb-premium-kss-papers-mit-filter",
    title: "OCB Premium King Size Slim mit Filter",
    singlePrice: "2.20",
    tierLabel: "24er Display",
    tierPrice: "1.60",
    tierQuantity: 24,
    lineTotal: "38.40",
  },
  ashtray: {
    handle: "raw-kristallglas-aschenbecher-ruby",
    title: "RAW Kristallglas Aschenbecher Ruby",
    price: "27.00",
    compareAt: "29.00",
  },
  mate: {
    handle: "original-mate",
    title: "Original Mate",
    label: "Grösse",
    sizes: ["100 g", "250 g", "500 g", "1 kg"],
    prices: { "100 g": "6.90", "250 g": "14.90", "1 kg": "49.00" },
  },
  shippingRate: "4.50",
  checkoutTotal: "42.90",
} as const;

export const LEGAL_PATHS = [
  "/impressum",
  "/agb",
  "/datenschutz",
  "/widerrufsrecht",
  "/service/kontakt",
  "/service/versand",
  "/service/zahlungsarten",
  "/service/rueckgabe",
  "/service/faq",
];

/** Das Leerzeichen zwischen CHF und Betrag hängt von der Sprache ab. */
export function chf(amount: string): RegExp {
  return new RegExp(`CHF\\s*${amount.replace(".", "\\.")}`);
}

/**
 * Wartet, bis der Artikel wirklich im Warenkorb liegt. Ein `page.goto` direkt nach dem
 * Klick bricht die Server Action ab, und ihr Cookie fehlt. `expected` muss ein Text
 * sein, der erst NACH dem Hinzufügen erscheint.
 */
export async function addToCart(page: Page, expected: string | RegExp): Promise<Locator> {
  await page.getByRole("button", { name: /In den Warenkorb/ }).click();
  const drawer = page.getByRole("dialog", { name: "Warenkorb" });
  await expect(drawer).toContainText(expected);
  return drawer;
}

/** Jeder Lauf legt eigene Konten an. */
export function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@jibbit.test`;
}

export const TEST_PASSWORD = "e2e-passwort-2026";

export async function registerAccount(
  page: Page,
  email: string,
  next?: string,
): Promise<void> {
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  await page.goto(`/konto/registrieren${query}`);
  await page.getByLabel("Vorname (optional)").fill("Jana");
  await page.getByLabel("Nachname (optional)").fill("Muster");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(TEST_PASSWORD);
  await page.getByLabel("Passwort wiederholen").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Konto anlegen" }).click();
  // Auf die Weiterleitung warten, sonst fehlt das Sitzungscookie womöglich noch.
  await page.waitForURL((url) => !url.pathname.startsWith("/konto/registrieren"));
}
