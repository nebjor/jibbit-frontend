# Google-Bewertungen im Shop

Drei Bausteine, zwei verschiedene Bewertungen:

| | Google-Unternehmensprofil | Google Kundenrezensionen (Merchant Center) |
|---|---|---|
| Was | Bewertung des Ladens auf Google Maps | Shopbewertung aus Umfragen nach Online-Bestellungen |
| Im Shop | Zeile im Shop-Kopf, Zahl live von Google | Umfrage nach der Bestellung, später das Store Widget |
| Code | `components/ShopTrust.tsx`, `lib/trust.ts`, `lib/google-profil.ts` | `components/GoogleKundenrezensionen*.tsx`, `lib/google-kundenrezensionen/` |

Alle Bausteine hängen am Schalter `features.googleReviews` in `shop.config.ts`.

**Kein `aggregateRating` im JSON-LD.** Googles Richtlinie verbietet, von Google erhobene
Bewertungen als eigene strukturierte Daten auszuzeichnen. Tests halten das fest.

## 1. Umfrage nach der Bestellung

Auf der Bestätigungsseite fragt Googles Fenster, ob die Kundin den Shop nach der Lieferung
bewerten will. Sagt sie ja, schreibt Google ihr nach dem voraussichtlichen Lieferdatum.

Übergeben werden Merchant-ID, Bestellnummer, E-Mail, Lieferland, Lieferdatum und die GTINs
der Artikel (`payload.ts`). Das Lieferdatum nimmt das obere Ende der Lieferfrist in
Werktagen: eine Umfrage vor dem Paket gibt schlechte Bewertungen. Feiertage werden nicht
gerechnet. Mit GTIN fragt Google zusätzlich nach dem Produkt.

Das Skript wird **nur geladen, wenn alles zutrifft:**

1. `GOOGLE_KUNDENREZENSIONEN_MERCHANT_ID` ist gesetzt.
2. Die Domain ist `jibbit.ch`. Auf `test.jibbit.ch` würden sonst Testbestellungen zu echten
   Umfragen.
3. Die Analyse-Einwilligung ist erteilt. Das Google-Skript setzt Cookies und erhält die
   E-Mail-Adresse. Umfang der Einwilligung geändert heisst `CONSENT_VERSION` in
   `lib/consent/state.ts` erhöhen, damit alle neu gefragt werden.
4. Bestelldatum und E-Mail sind da.

### Einrichten

1. Merchant Center → Einstellungen → Add-ons → «Google Kundenrezensionen» hinzufügen, unter
   «Meine Add-ons» die Vereinbarung unterzeichnen.
2. Merchant-ID in die `.env` des Backend-Repos; beim Dienst `storefront` muss sie unter
   `environment:` stehen.
3. `jibbit.ch` muss im Merchant Center bestätigt und beansprucht sein.

### Testen

Google hat keinen Testmodus, und auf Staging lädt absichtlich nichts (das prüft
`e2e/bestellung.spec.ts`). In der Produktion: eine echte Bestellung mit «Alle akzeptieren»,
in den DevTools muss `apis.google.com/js/platform.js?onload=renderOptIn` geladen werden und
Googles Fenster erscheinen. Bleibt es weg: die vier Bedingungen der Reihe nach prüfen, dazu
das Serverlog (`[kundenrezensionen] … nicht gesetzt`).

## 2. Store Widget (Abzeichen)

Schwebendes Google-Abzeichen unten links (`merchantwidget.js`), standardmässig **aus**. Es
braucht dieselben Bedingungen 1–3 und zusätzlich `GOOGLE_KUNDENREZENSIONEN_BADGE=1`. Mobil
hält es Abstand zur fixen Kaufleiste, weil Google verlangt, dass es nicht verdeckt wird.

**Erst einschalten, wenn das Merchant Center eine Shopbewertung ausweist:** ab rund 100
Rezensionen in 24 Monaten je Land, für Sterne in Anzeigen mindestens 3,5 im Schnitt. Vorher
zeigt das Abzeichen «nicht verfügbar». Einschalten heisst Variable setzen und neu starten.
Fällt die Bewertung unter die Schwelle, wieder auf `0`.

## 3. Zeile im Shop-Kopf

`ShopTrust` zeigt «★★★★★ 5.0 bei Google · 26 Bewertungen» mit Link aufs Profil und daneben
drei Fakten (Versand aus der Schweiz, Gratisversand, sichere Zahlung). Jeder Text ist eine
Zusage, steht nur in `lib/trust.ts` und ist dort an seine Quelle gebunden.

**Im Code steht keine Zahl.** Sie kommt serverseitig von der Places API (New) und wird sechs
Stunden zwischengespeichert:

- Ohne Schlüssel oder Place-ID: «Bewertungen auf Google» ohne Zahl.
- API-Fehler nach einem erfolgreichen Abruf: der letzte gute Wert bleibt stehen.
- API-Fehler ohne früheren Abruf: Zeile ohne Zahl.

### Einrichten

1. Google Cloud Console → Projekt mit Abrechnung → «Places API (New)» aktivieren (nicht die
   alte ohne «New»).
2. API-Schlüssel erstellen und auf «Places API (New)» einschränken, wenn möglich auch auf die
   IP des Servers. Er wird nur serverseitig benutzt.
3. Place-ID suchen: `GOOGLE_PLACES_API_KEY=<Schlüssel> npm run google-profil:place-id`. Die
   Kennung aus der Maps-Adresse (`/g/…`) ist keine Place-ID.
4. `GOOGLE_PLACES_API_KEY` und `GOOGLE_PLACE_ID` in die `.env` des Backend-Repos, unter
   `environment:` des Dienstes `storefront` aufführen, neu starten.
5. Prüfen: Sterne und Zahl im Shop-Kopf, `data-trust-source="places"` im HTML.

Kosten: rund vier Abrufe am Tag, innerhalb des Freikontingents.

## Quellen

[Einrichten](https://support.google.com/merchants/answer/7124319) ·
[Opt-in-Modul](https://support.google.com/merchants/answer/7106244) ·
[Produktrezensionen](https://support.google.com/merchants/answer/14632920) ·
[Shopbewertungen](https://support.google.com/merchants/answer/190657) ·
[Store Widget](https://support.google.com/merchants/answer/7105655)
