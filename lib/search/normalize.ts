/**
 * Gleiche Umformung für Katalog und Anfrage, damit sie nie einen Treffer verhindert.
 * «grösse» und «groesse» werden beide zu «grosse», Ziffern und Buchstaben getrennt
 * («6mm» -> 6, mm), Dezimalkommas zu Punkten, Bindestriche trennen Wörter.
 * Bekannter Preis: ae/oe/ue fallen auch in «blue» zusammen. Das passiert auf beiden
 * Seiten und erweitert Treffer nur leicht.
 */

export function foldText(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/ß/g, "ss")
      // NFKD zerlegt diese nicht:
      .replace(/ø/g, "o")
      .replace(/æ/g, "a")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      // groesse -> grosse, zubehoer -> zubehor.
      .replace(/ae/g, "a")
      .replace(/oe/g, "o")
      .replace(/ue/g, "u")
      // 5,9 -> 5.9
      .replace(/(\d),(\d)/g, "$1.$2")
  );
}

/** Der Punkt überlebt nur in Zahlen («5.9»). */
export function tokenize(input: string): string[] {
  return foldText(input)
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .split(/[^a-z0-9.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
}
