# jibbit-frontend

Der Onlineshop von **jibbit.ch**: Next.js (App Router), TypeScript, CSS Modules.
Produkte, Warenkorb, Kasse und Konten kommen aus einem **Medusa-v2**-Backend
(Repo `jibbit-backend`), bezahlt wird über zahls.ch. Sprache de-CH, Währung CHF.

<img width="1865" height="990" alt="Startseite von jibbit.ch" src="https://github.com/user-attachments/assets/8c766587-7f93-4ef4-b681-56adb356dd54" />

## Starten

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:8000
```

Der Port 8000 ist Absicht: Medusas CORS-Voreinstellung erwartet den Shop dort.
Ohne `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` oder ohne erreichbares Backend zeigt der
Dev-Server einen Beispielkatalog (`lib/mock-catalog.ts`), in Produktion nie.
Alle Umgebungsvariablen sind in `.env.example` erklärt.

## Prüfen

| Befehl | Was |
|---|---|
| `npm run typecheck`, `npm run lint` | Typen, ESLint |
| `npm test` | Unit-Tests (vitest), ohne Server |
| `npm run build && npm run test:e2e` | Playwright, mobil und Desktop, gegen den Produktions-Build und ein nachgebautes Backend (`e2e/mock-backend`). Einmalig vorher: `npx playwright install chromium` |
| `npm run smoke -- --base-url=https://test.jibbit.ch` | Prüft eine laufende Umgebung, liest nur |
| `npm run seo:probe -- <url>` | Zeigt das JSON-LD einer beliebigen Seite |

Die CI (`.github/workflows/ci.yml`) lässt alles ausser Smoke und Probe bei jedem Pull
Request laufen und baut das Docker-Image. Auf `main` landet es in der
GitHub-Registry, der Server lädt es von dort (`scripts/deploy.sh` im Backend-Repo).

## Was wo liegt

```
shop.config.ts     alles, was nur an diesem Shop hängt (Firma, Versand, Schalter)
proxy.ts           läuft vor jeder Anfrage: Mandant, alte Adressen, Noindex
app/               Seiten und Routen; tokens.css = alle Farben, Schriften, Abstände
app/actions/       Server Actions für Warenkorb und Kasse
components/        Oberfläche; Unterordner: account, analytics, checkout, consent, intro, search
lib/
  data.ts          einzige Stelle, die Katalogdaten holt
  adapters.ts      Medusa-Daten -> eigene Typen (types.ts)
  medusa.ts        ein Medusa-Client je Mandant
  cart/  checkout/ auth/           Warenkorb, Kasse, Kundenkonto
  consent/  analytics/             Einwilligung, PostHog
  seo/                             JSON-LD, Sitemap, Merchant-Feed, Weiterleitungen
  content/  search/  intro/  tenant/  produktwunsch/  ausverkauft-anfrage/
e2e/               Playwright-Tests
tools/, scripts/   Werkzeuge, die man von Hand startet
```

## Regeln

- **Medusa nie direkt aus einer Komponente aufrufen**, immer über `lib/data.ts` oder eine
  Server Action. Publishable Key und Backend-URL dürfen nicht in den Browser.
- **Preise nie durch 100 teilen.** Medusa v2 liefert Dezimalzahlen: `27` ist CHF 27.00.
- **Warenkorbpreise nie selbst rechnen.** Es gilt Medusas `item_total` (brutto);
  `item_subtotal` ist netto. `lib/pricing.ts` ist nur für die Produktseite.
- **Vorhandene Warenkorbzeilen immer auf die Gesamtmenge setzen**, nie eine Menge
  dazulegen: Medusa behält sonst den Staffelpreis der Teilmenge (`lib/cart/plan.ts`).
- **Kein «aktueller Mandant» auf Modulebene.** Ein Prozess kann mehrere Shops bedienen;
  jeder Zwischenspeicher ist nach Mandant getrennt. Der Mandant kommt aus dem `Host`,
  ein unbekannter Host bekommt 404.
- **Farben nur in `app/tokens.css`**, bzw. je Shop über `theme.tokens`. Rot
  (`--c-accent`) ist für Preise und die eine Hauptaktion je Ansicht reserviert.
- **Versandpreise** in `shop.config.ts` müssen mit `swiss-shipping` in der
  `medusa-config.ts` des Backends übereinstimmen.

`@medusajs/*` sind in der `package.json` auf Tarball-Adressen der offiziellen Registry
festgelegt, weil npm den Scope beim Einrichten mit 429 abwies. Beim Aktualisieren reicht
eine gewöhnliche Versionsangabe.

## Suchmaschinen: `SITE_INDEXABLE`

> **Die sichere Voreinstellung ist NOINDEX.** Nur mit `SITE_INDEXABLE=true` darf ein
> Deployment in Suchmaschinen erscheinen. Fehlt der Wert in der Produktion, verschwindet
> der Shop still aus Google; auf Staging (`test.jibbit.ch`) muss er fehlen.

Ohne den Schalter kommen `X-Robots-Tag: noindex, nofollow`, ein entsprechendes Meta-Tag,
eine leere `sitemap.xml` und eine `robots.txt` ohne Sitemap. Ein `Disallow` steht dort
absichtlich nicht: ein gesperrter Crawler sähe das Noindex nie. Der Wert wird zur
Laufzeit gelesen, ein Neustart genügt. Er gehört in die `.env` des Backend-Repos und
dort unter `environment:` des Dienstes `storefront`. Prüfen:

```bash
docker compose logs storefront | grep "\[seo\]"
curl -sI https://jibbit.ch/ | grep -i x-robots     # Produktion: keine Ausgabe
curl -s  https://jibbit.ch/robots.txt              # Produktion: Zeile «Sitemap:»
```

`/_next/static/*`, `/favicon.ico` und `/healthz` laufen nicht durch den Proxy und tragen
den Header nicht. Seiten mit eigenen `robots`-Metadaten müssen `robotsMetadata()` benutzen.

## Dokumente

| Datei | Inhalt |
|---|---|
| [`docs/shop-config.md`](docs/shop-config.md) | Shop-Konfiguration, Schalter, zweiten Shop einrichten |
| [`docs/legal-review.md`](docs/legal-review.md) | Rechtliche Durchsicht der Texte, offene Punkte |
| [`docs/rabattcodes.md`](docs/rabattcodes.md) | Rabattcode «einmal pro Konto» anlegen |
| [`docs/google-kundenrezensionen.md`](docs/google-kundenrezensionen.md) | Google-Bewertungen: Umfrage, Abzeichen, Zeile im Shop-Kopf |
| [`docs/seo/url-structure.md`](docs/seo/url-structure.md) | Adressen, Weiterleitungen vom alten Shop, Sitemap |
| [`docs/seo/merchant-feed.md`](docs/seo/merchant-feed.md) | Produktdatei fürs Google Merchant Center |
| [`docs/seo/jsonld-format.md`](docs/seo/jsonld-format.md) | Strukturierte Daten der Produktseiten |
