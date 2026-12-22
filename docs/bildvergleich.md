# Bildvergleich

`e2e/bildvergleich.spec.ts` vergleicht sieben Ansichten (Startseite, Kategorie, Produkt lieferbar und ausverkauft,
Warenkorb, Kasse, Bestellbestätigung) auf Handy und Desktop mit den Bildern in `e2e/referenzbilder/`.

## Die CI ist rot, weil ein Bild abweicht

Im Lauf unter «Artifacts» liegt `bildvergleich-…` mit drei Bildern je Ansicht: `expected` (vorher), `actual` (jetzt) und
`diff` (Unterschiede rot).

- **Nicht gewollt:** Ursache im Code beheben.
- **Gewollt:** Actions → «Referenzbilder erneuern» → *Run workflow* → den Branch des Pull Requests wählen. Der Workflow
  checkt die neuen Bilder auf dem Branch ein und startet die CI neu. Die Bilder sind dann im Pull Request zu prüfen.

## Warum nur in der CI

Der Shop benutzt die Schriften des Betriebssystems. Auf Windows und macOS sieht jede Seite etwas anders aus; dort werden
diese Tests übersprungen.

Eingefroren sind Countdown, Enddatum der Aktion, Bestellnummer und das Jahr in der Fusszeile. Kommt ein neuer Wert dazu,
der von der Uhr abhängt, gehört er in `einfrieren()`.
