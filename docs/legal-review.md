# Rechtliche Durchsicht der Shop-Texte (jibbit.ch)

Durchsicht vom 21. September 2026, Stände nachgetragen bis Dezember 2026. Geprüft: AGB,
Impressum, Datenschutzerklärung, Widerrufsrecht, Rückgabe & Reklamation
(`/service/rueckgabe`), Preis- und Versandangaben.

> **Kein Anwaltsgutachten.** Sorgfältige, aber nicht-anwaltliche Prüfung anhand des
> Gesetzestexts. Wo eine Einschätzung unsicher ist, steht das dabei.

Grundlagen: OR (SR 220), UWG (SR 241, insb. Art. 3 Abs. 1 lit. s und Art. 8), DSG
(SR 235.1) mit DSV, Preisbekanntgabeverordnung PBV (SR 942.211), MWSTG (SR 641.20),
Tabakproduktegesetz TabPG (SR 818.32), Produktehaftpflichtgesetz PrHG (SR 221.112.944).

## Offene Punkte

### B2: Altersprüfung nur durch Selbstdeklaration (mittel)
AGB Ziffer 3 und die Altersabfrage verlassen sich auf einen Klick. Das TabPG verbietet die
Abgabe von Tabak- und gleichgestellten Produkten an Minderjährige und stellt Anforderungen
an den Onlinehandel. Ob Zigarettenpapier, Filter und Grinder darunterfallen, konnte nicht
verbindlich geklärt werden. Falls ja, genügt die Selbstdeklaration voraussichtlich nicht.
**Vorschlag:** Einordnung beim BAG oder beim kantonalen Lebensmittelinspektorat (Zürich)
schriftlich anfragen; je nach Antwort Altersprüfung bei der Zustellung oder in der Kasse.

### B4: PostHog, US-Mutterhaus (tief)
Die Datenschutzerklärung nennt den Sitz in den USA und die Speicherung in der EU, aber nicht,
dass US-Behörden zugreifen könnten. DSG Art. 16 f., Art. 19 Abs. 4.
**Vorschlag:** «Ein Zugriff durch US-Behörden auf die in der EU gespeicherten Daten kann
nicht vollständig ausgeschlossen werden.»

### B5: Aufbewahrung der Server-Logs (tief)
Für IP-Adressen und Zugriffsdaten fehlt eine Frist. DSG Art. 6 Abs. 4, Art. 19.
**Vorschlag** (Ziffer 8): «Server-Logdaten löschen wir spätestens nach [30] Tagen, sofern sie
nicht zur Aufklärung eines Sicherheitsvorfalls gebraucht werden.» Tatsächliche Frist beim
Hosting nachsehen.

### B9: Kundenkonto in den AGB nicht geregelt (tief)
Die Kasse verlangt ein Konto (`CHECKOUT_REQUIRE_ACCOUNT`), die AGB sagen das nicht. UWG
Art. 3 Abs. 1 lit. s Ziff. 2.
**Vorschlag** (Ziffer 4): «Für eine Bestellung brauchst du ein Kundenkonto. Du kannst es
jederzeit löschen lassen, soweit keine gesetzliche Aufbewahrungspflicht entgegensteht.»

### AGB Ziffer 7: Zahlungsarten (tief, neu im Dezember 2026)
Ziffer 7 nennt TWINT, Kreditkarte und PostFinance. Apple Pay und Google Pay sind seit
23.09.2026 aktiv und stehen auf `/service/zahlungsarten`, aber nicht in den AGB.

## Zu beachten bei Änderungen

### B7: `valueAddedTaxIncluded: true` im JSON-LD
Das Feld heisst wörtlich «MWST inbegriffen», gemeint ist «es kommt nichts dazu». Für Google
ist das der richtige Wert, die Seite selbst sagt korrekt «keine Mehrwertsteuer». Belassen.

### B8: MWST und Handelsregister ab CHF 100 000 Umsatz
jibbit ist nicht mehrwertsteuerpflichtig (MWSTG Art. 10 Abs. 2 lit. a) und nicht im
Handelsregister. Darum steht nirgends «inkl. MWST», keine UID und keine MWST-Nummer.
Ab CHF 100 000 Umsatz werden beide Pflichten fällig (OR Art. 931 Abs. 1). Dann: UID ins
Impressum, Preise auf «inkl. MWST», AGB Ziffer 5, Zahlungsarten, Footer und Kasse anpassen.

### B10: «Wir teilen das Paketporto»
Der Hinweis lautet «Wir teilen das Paketporto (9.–) mit dir: du zahlst nur CHF 4.50»
(`components/ShippingSplitNote.tsx`). **Nicht** «4.50 statt 9.–»: CHF 9.00 war bis 21.09.2026
der Versandpreis, ein Vergleich mit dem eigenen früheren Preis ist nur befristet zulässig
(PBV Art. 16 f., UWG Art. 3 Abs. 1 lit. g). Der heutige Satz gilt unbefristet, solange das
Porto wirklich CHF 9.00 kostet (`SHIPPING.postage`).

### Texte, die überall gleich lauten müssen
- **Rückgabe** (AGB Ziffer 9/10, Widerrufsrecht, Rückgabeseite, FAQ,
  `MerchantReturnNotPermitted` im JSON-LD): keine Rückgabe bei Sinneswandel, Kulanz im
  Einzelfall ohne Anspruch, geöffnete Verbrauchsartikel ausgeschlossen, keine
  Erstattungsfrist. Widersprüche verletzen UWG Art. 3 Abs. 1 lit. b.
- **Kontakt:** überall `info@jibbit.ch`. Das Postfach muss gelesen werden: UWG Art. 3 Abs. 1
  lit. s Ziff. 1 und DSG Art. 19 Abs. 2 lit. a verlangen eine funktionierende Adresse.
- **Preisversprechen:** keine Superlative ohne Beleg (UWG Art. 3 Abs. 1 lit. e).

## Erledigt, mit Begründung der heutigen Fassung

| Punkt | Heutige Fassung | Grund |
|---|---|---|
| A1, AGB 4 | Bezahlter Betrag wird bei einer Ablehnung umgehend erstattet | Bezahlt wird vor dem Vertragsschluss. UWG Art. 8, Art. 3 Abs. 1 lit. b |
| A2, AGB 6 | Kein Schadenersatz bei Verzögerung, «soweit gesetzlich zulässig» | Ausschluss für Absicht und grobe Fahrlässigkeit ist nichtig. OR Art. 100 Abs. 1 |
| A3, AGB 6 | Transportgefahr trägt jibbit bis zur Zustellung | Gesetzlich ginge sie mit Übergabe an die Post über (OR Art. 185 Abs. 2); die Rückgabeseite verspricht mehr. Entscheid Joris, 21.09.2026 |
| A4, AGB 11 | Produktehaftpflicht und Personenschäden vorbehalten | PrHG Art. 8 |
| A5, Widerruf 3 | Gewährleistung zwei Jahre, «wir schränken sie nicht ein» | «Lässt sich nicht wegbedingen» war falsch. OR Art. 199, 210; UWG Art. 8 |
| A6, AGB 5 | Endpreise in CHF, keine MWST erhoben oder ausgewiesen | PBV Art. 3 f. Im Medusa-Admin darf die Region CH keinen Steuersatz haben |
| B1, AGB 4 | Bestellbestätigung geht per E-Mail raus (seit 21.12.2026, `order-placed.ts` im Backend) | UWG Art. 3 Abs. 1 lit. s Ziff. 4 |
| B3, Datenschutz 5/6 | Infomaniak Network SA, Genf, als Hosting- und E-Mail-Anbieter genannt | DSG Art. 19 Abs. 2 lit. c, Abs. 4 |
| B6, Zahlungsarten | Apple Pay und Google Pay genannt, Samsung Pay gestrichen | Nur nennen, was bei zahls.ch aktiv ist. UWG Art. 3 Abs. 1 lit. b |

## Geprüft und in Ordnung

- **Impressum:** Name, Einzelunternehmen, Postadresse, E-Mail, Telefon (UWG Art. 3 Abs. 1
  lit. s Ziff. 1).
- **AGB 4:** Bestellschritte, Korrekturmöglichkeit, Vertragsschluss (Ziff. 2 und 3).
- **AGB 10:** zwei Jahre ab Ablieferung (OR Art. 210), Mängelrüge «möglichst bald» (OR
  Art. 201), keine Verkürzung (OR Art. 210 Abs. 4).
- **AGB 14:** Schweizer Recht, CISG ausgeschlossen, Gerichtsstand Winterthur mit Vorbehalt
  zwingender Gerichtsstände (ZPO Art. 32).
- **Widerrufsrecht 1:** OR Art. 40a ff. gilt für Haustür- und Telefongeschäfte, nicht für den
  Onlinekauf.
- **Datenschutz:** Verantwortlicher, Zwecke, Empfänger, Ausland, Aufbewahrung nach OR
  Art. 958f, Rechte nach DSG Art. 25, 28 und 32, Einwilligung und Widerruf, EDÖB.
- **Preisangaben:** Endpreise in CHF, Versandkosten vor Abschluss und im Warenkorb sichtbar.
