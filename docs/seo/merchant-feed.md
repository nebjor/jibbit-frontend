# Google-Merchant-Center-Feed: `/merchant-feed.tsv`

Umsetzung: `app/merchant-feed.tsv/route.ts` (Route) und `lib/seo/merchant-feed.ts`
(Zeilen, Tests daneben). Eine Zeile je Variante, Tabulator-getrennt, live aus Medusa, eine
Stunde zwischengespeichert. Ist das Backend weg, antwortet die Route mit **503**, nie mit
einem leeren Feed. Auch auf Staging abrufbar.

**Feed und JSON-LD müssen dasselbe sagen**, sonst lehnt Google ab. Beide nutzen dieselben
Helfer aus `lib/seo/jsonld.ts`; ein Test vergleicht sie Zeile für Zeile.

## Spalten

| Attribut | Quelle |
|---|---|
| `id` | `variant.sku`, ohne SKU die Medusa-Varianten-ID. Gleich `sku` im JSON-LD |
| `title` | Produkttitel; bei mehreren Varianten `Titel – Variante`, ≤ 150 Zeichen |
| `description` | Beschreibung, sonst Untertitel, sonst Titel, ≤ 5000 Zeichen |
| `link` | Eine Variante: `/products/<handle>`. Mehrere: mit `?variant=<id>`, weil Google Preis und Bild der Zeile gegen genau diese Seite prüft |
| `canonical_link` | immer `/products/<handle>` |
| `image_link` | erstes Bild der Variante über den eigenen Bildproxy; ohne Bild leer |
| `availability` | `in_stock` / `out_of_stock`, dieselbe Regel wie auf der Produktseite |
| `price` | Preis für Menge 1, `12.34 CHF` |
| `brand` | `metadata.brand`, sonst der Hersteller aus `lib/placeholder.ts`, mit dem der Titel **beginnt**, sonst leer. Google: «When in doubt don't provide a brand» |
| `gtin` | `ean`, `upc` oder `barcode`, nur mit gültiger Prüfziffer |
| `identifier_exists` | `yes` mit Marke oder GTIN, sonst leer. **Nie `no`**: Markenartikel haben eine GTIN, auch wenn sie noch fehlt |
| `item_group_id`, `size` | Handle bzw. Variantentitel, nur bei mehreren Varianten |
| `shipping` | `CH:4.50 CHF:1:3:1:3` (Land, Preis, Bearbeitung und Transport in Werktagen), ab CHF 69 je Packung `CH:0.00 CHF`. Die Kopfzeile nennt die Unterattribute |
| `free_shipping_threshold` | `CH:69.00 CHF` |
| `google_product_category` | Papers und Filter 600 (Rauchzubehör), Aschenbecher 4082, sonst leer |
| `product_type` | Name der Shop-Kategorie |
| `condition` | `new` |
| `color`, `material` | aus Produktoption bzw. Materialfeld, sonst leer |
| `custom_label_0` | erwartete Einordnung nach Googles Richtlinie: `tabakzubehoer-papers`, `tabakzubehoer-filter`, `zubehoer-unkritisch` |
| `custom_label_1` | `einzeln` / `display` / `box` aus `metadata.pack_type` |

Absichtlich nicht dabei: `sale_price` (Streichpreise sind nach Googles Regeln nicht
belegt), `multipack` (gilt nur für vom Händler gebündelte Packungen, Displays sind
Hersteller-Gebinde mit eigener GTIN), Grundpreise (Medusa kennt die Inhaltsmenge nicht).

**Richtlinie:** Blättchen und Filter gelten bei Google als Tabakzubehör und sind in
Anzeigen und kostenlosen Einträgen nicht zugelassen ([Gefährliche Produkte][pol]).
Aschenbecher sind nicht genannt. Alle Produkte stehen trotzdem wahrheitsgemäss im Feed;
Ablehnungen dafür sind zu erwarten.

## Einrichtung im Merchant Center

1. **Website** `jibbit.ch` bestätigen und beanspruchen.
2. **Produkte → Datenquellen → Produktquelle hinzufügen → Datei über URL abrufen:**
   `https://jibbit.ch/merchant-feed.tsv`, täglich, ohne Anmeldung, Land Schweiz, Sprache
   Deutsch, Währung CHF.
3. **Versand** im Konto gleich hinterlegen wie im Shop: CHF 4.50, gratis ab CHF 69,
   Bearbeitung und Transport je 1–3 Werktage. Die Angabe im Feed schlägt die des Kontos.
4. **Rückgabe:** «Keine Rückgabe», Adresse `https://jibbit.ch/service/rueckgabe`. Die
   gesetzliche Gewährleistung ist keine Rückgabe im Sinn von Google.
5. **Automatische Artikelaktualisierungen** für Preis und Verfügbarkeit eingeschaltet
   lassen; Google liest dafür das JSON-LD der Produktseite.
6. Nach dem ersten Abruf **Behebung erforderlich** ansehen, besonders die Spalte
   `shipping`. Die Schreibweise mit benannten Unterattributen ist nicht gegen ein Konto
   geprüft; Rückfall wäre `CH:::4.50 CHF` ohne Klammern in der Kopfzeile.

Findet Google Produkte zusätzlich selbst auf der Website, gewinnt bei gleicher Kennung die
Datei. Produkte verfallen 30 Tage nach der letzten Aktualisierung.

## Datenpflege im Admin

- **Marke, Beschreibung und GTIN** pflegen; die Rückfälle im Feed sind ein Notbehelf.
  `npm run smoke` zählt die leeren Felder und meldet Preise von 0.00.
- Ein neuer Hersteller braucht `metadata.brand` oder einen Eintrag in `lib/placeholder.ts`.
- Stand September 2026 aufgefallen und noch zu prüfen: `silikon-dose-22-mm` ohne Preis,
  Artikelnummer und Kategorie; bei `raw-black-classic-king-size-slim` hat die Box
  `pack_type` `single`.

Quellen: [Produktdatenspezifikation][spec], [shipping][ship],
[free_shipping_threshold][fst], [canonical_link][canon], [brand][brand],
[Strukturierte Daten][sd], [Automatisch gefundene Produkte][auto], [Ablauf][exp].

[pol]: https://support.google.com/merchants/answer/6150004
[spec]: https://support.google.com/merchants/answer/7052112
[ship]: https://support.google.com/merchants/answer/6324484
[fst]: https://support.google.com/merchants/answer/14768922
[canon]: https://support.google.com/merchants/answer/9340054
[brand]: https://support.google.com/merchants/answer/6324351
[sd]: https://support.google.com/merchants/answer/7331077
[auto]: https://support.google.com/merchants/answer/12158480
[exp]: https://support.google.com/merchants/answer/6324499
