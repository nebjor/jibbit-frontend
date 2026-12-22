/**
 * Macht aus Backend-Bildadressen Pfade der eigenen Domain (`/media/<host>/<key>`,
 * app/media/[...path]/route.ts).
 * Nötig, weil die Backend-Adresse ein Docker-Name sein kann und `next/image` seine
 * erlaubten Hosts beim Build festlegt. Eine Wildcard dort wäre ein offener Bildproxy.
 * Erkannt wird am Segment `/static/`, nicht am Vergleich mit `tenant.backendUrl`: Medusa
 * speichert beim Upload die öffentliche Adresse, die Mandantenkonfiguration nennt die
 * interne.
 */

/** Muss zu app/media/[...path] passen. */
export const MEDIA_PREFIX = "/media";

const STATIC_SEGMENT = "/static/";

/**
 * Jedes Segment wird genau einmal dekodiert, dann geprüft und beim Ausgeben genau einmal
 * kodiert. Geprüft wird also immer der Klartext, der beim Backend ankommt.
 * Abgelehnt werden: Anfang ohne Buchstabe oder Ziffer (`..`, `.env`), Schrägstriche,
 * Steuer- und Bidi-Zeichen und verbliebene Prozentfolgen (doppelte Kodierung).
 * Leerzeichen, Klammern und Umlaute sind erlaubt, weil Medusa den Dateinamen des Uploads
 * übernimmt.
 */
const SEGMENT_START = /^[\p{L}\p{N}]/u;
const FORBIDDEN_IN_SEGMENT = /[/\\\p{C}\p{Zl}\p{Zp}]/u;
const PERCENT_SEQUENCE = /%[0-9A-Fa-f]{2}/;

const MAX_SEGMENT_LENGTH = 255;
const MAX_KEY_LENGTH = 1024;

/**
 * Der local-Provider legt private Dateien im selben Verzeichnis ab und kennzeichnet sie
 * nur mit diesem Präfix (@medusajs/file-local).
 */
const PRIVATE_PREFIX = "private-";

function checkSegment(plain: string): string | null {
  if (!plain || plain.length > MAX_SEGMENT_LENGTH) return null;
  if (!SEGMENT_START.test(plain)) return null;
  if (FORBIDDEN_IN_SEGMENT.test(plain)) return null;
  if (PERCENT_SEQUENCE.test(plain)) return null;
  if (plain.startsWith(PRIVATE_PREFIX)) return null;

  return plain;
}

/**
 * Kommt kodiert (Medusa) oder roh. Lässt sich ein Segment nicht dekodieren (`100%
 * Hanf.webp`), gilt es als roh.
 */
function decodeSegment(segment: string): string | null {
  if (!segment.includes("%")) return checkSegment(segment);

  try {
    return checkSegment(decodeURIComponent(segment));
  } catch {
    return checkSegment(segment);
  }
}

/** Segmentweise: zusammengefügt würde ein kodiertes `%2F` zum echten Pfadtrenner. */
function toKey(
  segments: string[],
  read: (segment: string) => string | null,
): string | null {
  const plain: string[] = [];
  for (const segment of segments) {
    const checked = read(segment);
    if (checked === null) return null;
    plain.push(checked);
  }

  const key = plain.join("/");
  return key && key.length <= MAX_KEY_LENGTH ? key : null;
}

/**
 * `encodeURIComponent` lässt `!'()*` stehen; die Adresse landet auch in XML, TSV und
 * `srcset`.
 */
function encodeSegment(plain: string): string {
  return encodeURIComponent(plain).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Die einzige Stelle, an der kodiert wird. */
export function encodeMediaKey(key: string): string {
  return key.split("/").map(encodeSegment).join("/");
}

/**
 * Dateischlüssel als Klartext, oder `null`, wenn die Adresse kein Medusa-Upload oder
 * unsicher ist.
 */
export function toMediaKey(url: string): string | null {
  if (!url) return null;

  const path = url.split(/[?#]/, 1)[0];
  // Im rohen Pfad: ein kodiertes `%2Fstatic%2F` ist kein Pfadsegment.
  const at = path.indexOf(STATIC_SEGMENT);
  if (at === -1) return null;

  return toKey(path.slice(at + STATIC_SEGMENT.length).split("/"), decodeSegment);
}

/** Steht im Pfad und wird deshalb so streng geprüft wie der Schlüssel. */
const SAFE_HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;

export interface MediaSrc {
  src: string;
  /**
   * `true`, wenn das Bild nicht über den eigenen Proxy läuft: der Optimizer lehnte es
   * mangels `remotePatterns` ab.
   */
  unoptimized: boolean;
}

/**
 * `host` wandert in den Pfad, weil der Bildproxy ihn nicht aus dem Header lesen kann
 * (app/media/[...path]/route.ts).
 */
export function toMediaSrc(url: string, host: string): MediaSrc {
  const key = toMediaKey(url);
  return key && SAFE_HOST.test(host)
    ? {
        src: `${MEDIA_PREFIX}/${host}/${encodeMediaKey(key)}`,
        unoptimized: false,
      }
    : { src: url, unoptimized: true };
}

export interface MediaPath {
  host: string;
  /** Klartext, für eine Adresse durch `encodeMediaKey` schicken. */
  key: string;
}

/**
 * Gegenstück zu `toMediaSrc`. Next hat die Segmente schon einmal dekodiert; hier nicht
 * noch einmal, sonst würde aus `%252E` ein gültiger Name.
 */
export function parseMediaPath(segments: string[]): MediaPath | null {
  const [host, ...rest] = segments;
  if (!host || !SAFE_HOST.test(host) || !rest.length) return null;

  const key = toKey(rest, checkSegment);
  return key ? { host, key } : null;
}

export const ALLOWED_IMAGE_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/avif",
  "image/gif",
] as const;

/** SVG fehlt absichtlich: es kann Skripte enthalten. */
const TYPE_BY_EXTENSION: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  avif: "image/avif",
  gif: "image/gif",
};

const UNKNOWN_TYPES = ["", "application/octet-stream"];

/**
 * Medusa liefert `/static` über `express.static` aus, dessen Typtabelle `.avif` nicht
 * kennt. Sagt das Backend «weiss nicht» (octet-stream oder nichts), entscheidet deshalb
 * die Dateiendung. Einen konkreten anderen Typ (text/html, svg) überstimmt sie nie.
 * Eine falsche Endung ist unkritisch: die Antwort trägt `nosniff`, und `next/image`
 * prüft die Bytes selbst.
 */
export function resolveImageContentType(
  upstreamType: string | null | undefined,
  key: string,
): string | null {
  const declared = (upstreamType ?? "").split(";")[0].trim().toLowerCase();

  if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(declared)) {
    return declared;
  }
  if (!UNKNOWN_TYPES.includes(declared)) return null;

  const dot = key.lastIndexOf(".");
  if (dot === -1) return null;
  return TYPE_BY_EXTENSION[key.slice(dot + 1).toLowerCase()] ?? null;
}
