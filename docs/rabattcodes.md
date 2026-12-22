# Rabattcodes

In der Kasse gibt es unter «Deine Bestellung» ein Feld für Rabattcodes. Den
Rabatt rechnet Medusa, der Shop zeigt ihn nur an.

## Code «einmal pro Konto» anlegen

Admin → Promotions → Code anlegen, **nicht** automatisch, und einer Kampagne
zuordnen. Budget der Kampagne:

| Feld | Wert |
|---|---|
| Typ | Nutzung pro Attribut (`use_by_attribute`) |
| Attribut | Kundin (`customer_id`) |
| Limit | 1 |

## Wie die Grenze wirkt

- Gezählt wird beim **Abschluss** der Bestellung, nicht beim Einlösen. Wer den
  Warenkorb verlässt, verliert den Code nicht.
- Vor dem Einlösen ordnet der Shop den Warenkorb dem Konto zu
  (`loeseCodeEin` in `lib/checkout/server.ts`). Ohne Anmeldung gibt es keinen
  Rabatt.
- Direkt vor der Zahlung rechnet der Shop neu (`codePruefen`). Wurde der Code
  inzwischen mit einem anderen Warenkorb benutzt, fällt er weg, und die Kasse
  zeigt zuerst das neue Total.
- Restfall: Startet jemand auf zwei Geräten **gleichzeitig** die Zahlung mit
  demselben Code und bezahlt beide, lehnt Medusa die zweite Bestellung ab. Die
  Zahlung ist dann bei zahls.ch zu prüfen und zurückzuerstatten.
- Eine stornierte Bestellung gibt den Code nicht wieder frei.
- Die Grenze gilt pro Konto, nicht pro Person: Mit einer zweiten E-Mail-Adresse
  lässt sich ein zweites Konto anlegen.
