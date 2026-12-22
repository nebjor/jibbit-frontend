/**
 * Suche ohne Server: der Katalog ist klein, darum liegt der Index im Browser.
 * Güte je Treffer: exakt 1.0; Präfix 0.75 + 0.25·len(q)/len(t); unscharf 0.75 −
 * 0.2·Fehler; unscharfer Präfix 0.55 − 0.2·Fehler. Mal Feldgewicht: Marke 4, Titel 3,
 * Untertitel 1.5, Kategorie 1.2, Beschreibung 1. Mal 1.15, wenn das erste Wort von Marke
 * oder Titel trifft.
 * Jedes Wort der Anfrage muss irgendwo treffen. Bei Gleichstand gewinnt der kürzere
 * Titel, dann das Alphabet.
 * Erlaubte Tippfehler: bis 3 Zeichen keiner, 4 bis 6 einer, ab 7 zwei.
 */

import { tokenize } from "./normalize";

/** Klein halten: der ganze Katalog geht so mit jeder Seite an den Browser. */
export interface SearchDoc {
  id: string;
  handle: string;
  title: string;
  brand: string;
  subtitle: string;
  category: string;
  /** Nur durchsucht, nie angezeigt. */
  description: string;
  /** Preis der günstigsten Variante. */
  price: number;
  currency: string;
}

interface IndexedField {
  tokens: string[];
  /** Benachbarte Wörter zusammengeschrieben («zig» + «zag»), damit auch «zigzag» trifft. */
  joined: string[];
  weight: number;
  firstTokenBonus: number;
}

interface IndexedDoc {
  doc: SearchDoc;
  fields: IndexedField[];
}

export interface SearchIndex {
  docs: IndexedDoc[];
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
}

const FIELDS: {
  key: keyof Pick<
    SearchDoc,
    "brand" | "title" | "subtitle" | "category" | "description"
  >;
  weight: number;
  firstTokenBonus: number;
}[] = [
  { key: "brand", weight: 4, firstTokenBonus: 1.15 },
  { key: "title", weight: 3, firstTokenBonus: 1.15 },
  { key: "subtitle", weight: 1.5, firstTokenBonus: 1 },
  { key: "category", weight: 1.2, firstTokenBonus: 1 },
  { key: "description", weight: 1, firstTokenBonus: 1 },
];

/** Einmal je Katalog, nicht je Tastendruck. */
export function buildIndex(docs: SearchDoc[]): SearchIndex {
  return {
    docs: docs.map((doc) => ({
      doc,
      fields: FIELDS.map((f) => {
        const tokens = tokenize(doc[f.key]);
        const joined: string[] = [];
        for (let i = 0; i < tokens.length - 1; i++) {
          joined.push(tokens[i] + tokens[i + 1]);
        }
        return {
          tokens,
          joined,
          weight: f.weight,
          firstTokenBonus: f.firstTokenBonus,
        };
      }).filter((f) => f.tokens.length > 0),
    })),
  };
}

export function maxEditsFor(len: number): number {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  return 2;
}

/** Damerau-Levenshtein mit Obergrenze: liefert `cap + 1`, sobald sie überschritten ist. */
export function editDistance(a: string, b: string, cap: number): number {
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > cap) return cap + 1;
  if (al === 0) return bl;
  if (bl === 0) return al;

  let prevPrev: number[] = [];
  let prev: number[] = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    const curr: number[] = new Array(bl + 1);
    curr[0] = i;
    let rowMin = i;
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prevPrev[j - 2] + 1);
      }
      curr[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > cap) return cap + 1;
    prevPrev = prev;
    prev = curr;
  }
  return prev[bl];
}

const HAS_DIGIT = /\d/;

/** 0 = kein Treffer; Werte siehe oben. */
export function matchToken(q: string, t: string): number {
  if (q === t) return 1;
  // Zahlen nur exakt: «6mm» darf nicht «65stk» treffen und «5.9» nicht «59».
  if (HAS_DIGIT.test(q) || HAS_DIGIT.test(t)) return 0;
  if (t.startsWith(q)) return 0.75 + 0.25 * (q.length / t.length);

  const cap = maxEditsFor(q.length);
  if (cap === 0) return 0;

  const d = editDistance(q, t, cap);
  if (d <= cap) return 0.75 - 0.2 * d;

  // Mitten im Wort UND vertippt («aschanb…»): mit dem gekürzten Wort vergleichen.
  if (t.length > q.length + cap) {
    const dp = editDistance(q, t.slice(0, q.length), cap);
    if (dp <= cap) return 0.55 - 0.2 * dp;
  }
  return 0;
}

export function search(
  index: SearchIndex,
  rawQuery: string,
  limit = Infinity,
): SearchHit[] {
  const qTokens = tokenize(rawQuery);
  if (qTokens.length === 0) return [];

  const hits: SearchHit[] = [];

  for (const entry of index.docs) {
    let total = 0;
    let allMatched = true;

    for (const q of qTokens) {
      let best = 0;
      for (const field of entry.fields) {
        const { tokens, joined, weight, firstTokenBonus } = field;
        for (let i = 0; i < tokens.length; i++) {
          const m = matchToken(q, tokens[i]);
          if (m > 0) {
            const s = m * weight * (i === 0 ? firstTokenBonus : 1);
            if (s > best) best = s;
          }
        }
        // Das Paar beginnt beim ersten Wort und bekommt dessen Bonus.
        for (let i = 0; i < joined.length; i++) {
          const m = matchToken(q, joined[i]);
          if (m > 0) {
            const s = m * weight * (i === 0 ? firstTokenBonus : 1);
            if (s > best) best = s;
          }
        }
      }
      if (best === 0) {
        allMatched = false;
        break;
      }
      total += best;
    }

    if (allMatched) hits.push({ doc: entry.doc, score: total });
  }

  hits.sort(
    (a, b) =>
      b.score - a.score ||
      a.doc.title.length - b.doc.title.length ||
      a.doc.title.localeCompare(b.doc.title, "de-CH"),
  );

  return hits.length > limit ? hits.slice(0, limit) : hits;
}
