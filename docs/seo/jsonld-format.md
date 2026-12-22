# Strukturierte Daten (JSON-LD) der Produktseiten

Umsetzung: `lib/seo/jsonld.ts`; die Tests daneben prüfen die Regeln unten. Ansehen:
`npm run seo:probe -- --full <url>`. Recherche vom September 2026, Zitate wörtlich aus den
Seiten unten.

## Form

- **Eine Packung:** `Product` mit einem `Offer`.
- **Mehrere Packungen** (Einzeln, Display, Box): `ProductGroup` mit einem `Product` je
  Packung in `hasVariant`, `variesBy: size`. Jede Packung hat eigene Kennung, GTIN,
  eigenes Bild und eine Adresse `?variant=<Medusa-ID>`, die sie serverseitig vorwählt.
- **Organisation** (im Layout, nur auf jibbits eigener Domain mit Anbieterangaben): trägt
  Rückgabe- und Versandregel; die Angebote verweisen per `@id` darauf.

`@id`s: Produkt `…#product`, Packung `…#variant-<id>`, Angebot `…#offer-<id>`.

## Warum so

1. **Kein `AggregateOffer`.** «Don't use AggregateOffer to describe a set of product
   variants» (G-SNIP). Empfohlen ist `ProductGroup` (G-VAR).
2. **GTIN steht am `Product`**, nicht am `Offer`, in der genauesten Form (`gtin13` …).
3. **`variesBy` ist bei Google eine geschlossene Liste.** Die Packungseinheit passt nur auf
   `size`. Displays sind Hersteller-Gebinde, kein `multipack`.
4. **Google liest genau einen aktiven Preis.** `Offer.price` ist der Preis für ein Stück.
   Mengenrabatte stehen erst ab der zweiten Stufe als `UnitPriceSpecification` mit
   `eligibleQuantity`; Google übergeht sie, schema.org sieht sie so vor.
5. **«Statt»-Preise** brauchen `priceType: StrikethroughPrice`, anderes liest Google nicht.
6. **Rückgabe:** `MerchantReturnNotPermitted`, weil jibbit keine Rückgabe bei Sinneswandel
   gewährt. Das Markup ist die schwächste Quelle: Feed und Einstellungen im Merchant
   Center oder in der Search Console gehen vor und müssen dasselbe sagen.
7. **Versand** steht an der Organisation (zwei Fenster, unter und ab CHF 69, die sich nicht
   überlappen dürfen: Google nimmt sonst den tieferen Preis) und am Angebot.
8. **Abholung:** Google kennt dafür kein Markup. Wir geben `availableDeliveryMethod` an
   (andere Leser verstehen es), und die Organisation ist auch ein `Store` mit
   Öffnungszeiten, solange `PICKUP.hours` gesetzt ist.
9. **`hasAdultConsideration`** bleibt, obwohl Google nur `SexualContentConsideration`
   auswertet.
10. **Kein `aggregateRating` und kein `review`.** Von Google erhobene Bewertungen dürfen
    nicht als eigene ausgezeichnet werden (`docs/google-kundenrezensionen.md`).
11. **`valueAddedTaxIncluded: true`** heisst hier «es kommt nichts dazu». jibbit ist nicht
    mehrwertsteuerpflichtig (`docs/legal-review.md`, B7).
12. **Varianten-Adresse mit ID statt Titel:** Titel werden im Admin umbenannt, IDs nicht. Eine
    ausverkaufte Packung wird trotzdem gezeigt, die Adresse soll halten, was sie verspricht.
13. **`sku` und `productGroupID`** müssen gleich lauten wie `id` und `item_group_id` im
    Merchant-Feed. `sku` ist die Artikelnummer, ohne sie die Varianten-ID.

**Tabakzubehör:** Google lässt Blättchen und Filter weder in Händlereinträgen noch in
Shopping-Kacheln zu («Rolling papers, pipes, tobacco filters», MC-TOB). Das Markup hilft
trotzdem: organische Suche, andere Suchmaschinen und das übrige Sortiment.

## Offen

- **GTINs** je Packung pflegen.
- **Logo** (mindestens 112 × 112 px) fehlt an der Organisation.
- **Grundpreis am Display** («CHF 1.20 / Stk.») wird absichtlich nicht ausgezeichnet: Google
  verlangte dafür den aktiven Preis in der `priceSpecification` statt an `Offer.price`.
- **Fremde Mandanten:** Ihre Angebote verweisen auf `#returnpolicy`, das nur auf jibbits
  Domain definiert ist.
- **Profil-Link** (`hasMap`, `sameAs`) zum Google-Unternehmensprofil fehlt.

Prüfen: https://validator.schema.org und https://search.google.com/test/rich-results, je
einmal mit einer Produktadresse und einer `?variant=`-Adresse. In der Search Console
«Händlereinträge» und «Produkt-Snippets» ansehen.

## Quellen

| Kürzel | Seite |
|---|---|
| G-ML | https://developers.google.com/search/docs/appearance/structured-data/merchant-listing |
| G-VAR | https://developers.google.com/search/docs/appearance/structured-data/product-variants |
| G-SNIP | https://developers.google.com/search/docs/appearance/structured-data/product-snippet |
| G-RET | https://developers.google.com/search/docs/appearance/structured-data/return-policy |
| G-SHIP | https://developers.google.com/search/docs/appearance/structured-data/shipping-policy |
| G-ORG | https://developers.google.com/search/docs/appearance/structured-data/organization |
| MC-TOB | https://support.google.com/merchants/answer/12079603 |
| MC-MULTI | https://support.google.com/merchants/answer/6324488 |
| MC-SIZE | https://support.google.com/merchants/answer/6324492 |
| S-PG, S-EQ | https://schema.org/ProductGroup, https://schema.org/eligibleQuantity |
