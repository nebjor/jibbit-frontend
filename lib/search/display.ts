/**
 * Entfernt die Marke am Anfang des Titels, wenn sie in der Zeile schon steht: so bleibt
 * auch auf schmalen Bildschirmen sichtbar, was die Produkte unterscheidet. Nie leer.
 */
export function displayTitle(title: string, brand: string): string {
  const t = title.trim();
  const b = brand.trim();
  if (!b) return t;
  if (t.length <= b.length) return t;
  if (t.slice(0, b.length).toLowerCase() !== b.toLowerCase()) return t;

  // Nur als ganzes Wort: «OCB » oder «OCB-», nicht «OCBx».
  const rest = t.slice(b.length);
  if (!/^[\s\-–—:·]/.test(rest)) return t;

  const stripped = rest.replace(/^[\s\-–—:·]+/, "");
  return stripped.length > 0 ? stripped : t;
}
