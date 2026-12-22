import { defineConfig } from "@playwright/test";

/**
 * Läuft gegen einen PRODUKTIONS-Build und e2e/mock-backend. In der Entwicklung fiele ein
 * kaputtes Backend still auf Beispieldaten zurück, und die Tests blieben grün.
 * Der Mandant heisst test.jibbit.ch, hört aber auf localhost: so sind die alten Adressen
 * prüfbar, ohne die echte Seite anzufragen.
 */

const APP_PORT = Number(process.env.E2E_PORT ?? 3100);
const BACKEND_PORT = Number(process.env.E2E_BACKEND_PORT ?? 9100);

export const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

const STATIC_TENANTS = JSON.stringify([
  {
    id: "e2e",
    host: "127.0.0.1",
    backendUrl: BACKEND_URL,
    publishableKey: "pk_e2e",
    theme: {
      storeName: "jibbit",
      domain: "test.jibbit.ch",
      themeColor: "#F6F5F3",
    },
  },
]);

const appEnv = {
  NODE_ENV: "production",
  HOSTNAME: "127.0.0.1",
  PORT: String(APP_PORT),
  STATIC_TENANTS,
  SITE_INDEXABLE: "true",
  CHECKOUT_REQUIRE_ACCOUNT: "true",
  LOCAL_TENANT_ENABLED: "false",
  POSTHOG_KEY: "",
  // Absichtlich GESETZT: e2e/bestellung.spec.ts prüft damit die Sperre nach Domain,
  // nicht bloss eine fehlende Variable.
  GOOGLE_KUNDENREZENSIONEN_MERCHANT_ID: "5618479597",
  // Die Bewertung kommt aus dem Mock-Backend, nicht von Google.
  GOOGLE_PLACES_API_KEY: "e2e-key",
  GOOGLE_PLACE_ID: "e2e-place",
  GOOGLE_PLACES_ENDPOINT: `${BACKEND_URL}/places/v1/places/`,
  E2E_BACKEND_PORT: String(BACKEND_PORT),
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Der zweite Versuch dient nur der Diagnose (Trace). Ein Test, der erst dann klappt,
  // macht den Lauf trotzdem rot.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 60_000,
  // Absichtlich grosszügig: Warenkorb und Kasse laufen über Server Actions und brauchen
  // auf einem vollen CI-Rechner einige Sekunden.
  expect: { timeout: 20_000 },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: {
        browserName: "chromium",
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "desktop",
      use: {
        browserName: "chromium",
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: [
    {
      command: "node e2e/mock-backend/server.mjs",
      url: `${BACKEND_URL}/health`,
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
      env: { E2E_BACKEND_PORT: String(BACKEND_PORT) },
    },
    {
      command: "node e2e/start-app.mjs",
      url: `${BASE_URL}/healthz`,
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
      timeout: 120_000,
      env: appEnv,
    },
  ],
});
