# Adressen, Weiterleitungen und Sitemap

Umsetzung: `proxy.ts`, `lib/seo/legacy-redirects.ts`, `lib/seo/canonical-path.ts`,
`lib/seo/category-url.ts`, `app/sitemap.ts`, `lib/seo/sitemap.ts`. Tests jeweils daneben,
dazu `e2e/routing.spec.ts`. Recherche vom September 2026.

## Entscheide

1. **Produkte:** `/products/<handle>`, flach, ohne Kategorie und ohne ID. Wechselt ein
   Produkt die Kategorie, bleibt die Adresse.
2. **Kategorien:** `/kategorie/<handle>` mit eigenem Titel, Text und FAQ. Die alte Form
   `/?kategorie=<handle>` antwortet mit 301.
3. **Keine Stichwörter in Adressen nachrüsten.** Laut Google haben sie «hardly any effect
   beyond appearing in breadcrumbs» ([Starter Guide][starter]). Jede Umbenennung kostet
   eine Weiterleitung und Wochen der Neubewertung. Geändert wird nur, was falsch ist.
4. **Alte Adressen in einem Sprung mit 301** auf die passende Seite, nicht gesammelt auf
   die Startseite (Google wertet das als Soft 404). Mindestens ein Jahr halten, besser
   dauerhaft ([Site move][move]).
5. **Nur Kampagnenparameter wandern mit** (`utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid`,
   `msclkid`), als Erlaubnisliste. Odoos Parameter fallen weg.
6. **Kein Sperren von Parametern in der robots.txt.** Google rät davon ab, und eine
   gesperrte alte Adresse könnte ihr 301 nicht zeigen. Die Suche bleibt crawlbar, damit
   ihr `noindex` gelesen wird ([Canonicalization][canon]).
7. **Kein hreflang:** der Shop ist einsprachig. Alte Sprachpfade (`/en/…`, `/fr_CH/…`)
   führen auf die deutsche Seite.
8. **Eine Schreibweise:** gross geschriebene `/products/…` gehen mit 301 auf klein, ein
   Schrägstrich am Ende mit 308 weg (Next). Canonicals tragen nie Parameter.

## Alte Odoo-Adressen

Odoo löste Produkte nur über die ID am Ende auf (`/shop/<slug>-<id>`), deshalb läuft auch
die Zuordnung über die ID. Sie steht in `lib/seo/legacy-redirects.data.json`, gespiegelt in
`data/odoo-redirects.json` im Backend-Repo: **beide gemeinsam ändern**. Erfasst sind alle
37 IDs und 485 Pfade aus dem Search-Console-Export vom 29.09.2026
(`lib/seo/legacy-paths.fixture.json`, jeder Pfad ist ein Testfall).

| Alte Adresse | Antwort |
|---|---|
| `/shop/<slug>-<id>` | 301 auf Produkt oder Kategorie, unbekannte ID auf `/` |
| `/shop`, `/shop/page/<n>`, `?search=`, `?order=` | 301 auf `/` |
| `/contactus` | 301 auf `/service/kontakt` |
| `/about-us`, `/website/info` | 301 auf `/impressum` |
| `/web/login` | 301 auf `/konto/anmelden` |
| `/terms` | **200** mit dem Inhalt von `/agb`: war im Merchant Center als Rückgaberichtlinie hinterlegt. Erst umleiten, wenn dort `/service/rueckgabe` steht |
| `/shop/cart`, `/shop/checkout` …, übriges `/web/…`, `/website/…`, `/blog…` | 410, weil es keine Entsprechung gibt |
| `www.jibbit.ch/…` | 301 auf `jibbit.ch`. Braucht DNS, Zertifikat, nginx-`server_name` und `aliases` in `STATIC_TENANTS` |

Aus Titelvergleich geschlossen, vom Betreiber nie ausdrücklich bestätigt: ID 3
(`ocb-black-premium-rolls-slim`), 2 (`raw-black-classic-king-size-slim`), 54
(`purize-xtra-slim-6mm`), 36 (`purize-super-slim-white-5mm`).

## Einen Handle ändern oder ein Produkt löschen

Medusa legt keine Weiterleitung an. Im selben Zug nachziehen:

1. `lib/seo/handle-redirects.data.json`: alter Handle → heutiger Handle (301).
2. `lib/seo/legacy-redirects.data.json` und `data/odoo-redirects.json` im Backend-Repo,
   falls eine Odoo-ID auf den Handle zeigt.
3. `lib/seo/staging-handles.fixture.json` und die Tests, die den Handle nennen.

Wird ein alter Handle neu vergeben, muss seine Zeile aus `handle-redirects.data.json`
heraus, sonst ist das neue Produkt nicht erreichbar. `tools/smoke.mjs` prüft diese Liste
nicht. Handles ohne `&` und Umlaute wählen.

## Sitemap

`/sitemap.xml` entsteht je Anfrage und enthält Startseite, Rechtliches, Service,
Kategorien und alle veröffentlichten Produkte samt Bildern. Nicht enthalten sind
Weiterleitungen, `/terms`, `/suche`, `/checkout`, `/konto` und Varianten-Adressen.

- **Leer auf Staging ist Absicht** (`SITE_INDEXABLE`, siehe README).
- Ist das Backend weg, antwortet sie mit 500 statt ohne Produkte: Google behält dann den
  letzten Stand.
- `lastmod` steht nur an Produkten (`updated_at`). Google nutzt es nur, wenn es stimmt.
  Preis und Bestand liegen in Medusa in eigenen Modulen und bewegen `updated_at` nicht;
  das Datum ist also nie zu neu, kann aber zu alt sein.
- Grenzen: 50 000 Adressen, 1000 Bilder je Adresse ([Sitemaps][sm], [Bilder][img]).

## Prüfen

    npm run smoke -- --base-url=https://jibbit.ch --require-sitemap
    curl -sI "https://jibbit.ch/fr_CH/shop/purize-super-slim-white-50er-pack-5mm-36?search=filter"

Der zweite Befehl muss `301` und
`location: https://jibbit.ch/products/purize-super-slim-white-5mm` liefern, ein Sprung und
kein Parameter. Der Smoke-Test prüft jede Odoo-ID, den Feed und die Sitemap.

**Search Console:** Die Property ist eine Domain-Property und deckt `www` ab. Die Sitemap
ist unter `https://jibbit.ch/sitemap.xml` eingereicht. Kein Adressänderungs-Tool, die
Domain bleibt. Nach dem Umschalten vier bis acht Wochen *Indexierung → Seiten* ansehen:
«Seite mit Weiterleitung» steigt wie erwartet, «404» und «Soft 404» zeigen fehlende
Zuordnungen. Eigene Links (Unternehmensprofil, soziale Profile, Lieferanten) direkt auf
die neuen Adressen setzen.

[starter]: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
[canon]: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
[move]: https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
[sm]: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
[img]: https://developers.google.com/search/docs/crawling-indexing/sitemaps/image-sitemaps
