import { NextResponse } from "next/server";
import { resolveTenantForHost } from "@/lib/tenant/resolve-tenant";
import {
  encodeMediaKey,
  parseMediaPath,
  resolveImageContentType,
} from "@/lib/media";

/**
 * Bildproxy: `/media/<host>/<key>` -> `<backendUrl>/static/<key>`. Das Backend ist in
 * der Regel nicht öffentlich erreichbar (lib/media.ts).
 * Der Host steht im PFAD, weil `next/image` relative Pfade intern ohne jeden Header
 * aufruft (next/dist/server/image-optimizer.js). `next dev` zeigt das Problem nicht,
 * erst der Produktionsserver.
 * Der Pfad wählt nur aus bekannten Mandanten. Nie eine Zieladresse annehmen (`?src=`):
 * das wäre ein offener Proxy ins interne Netz (SSRF).
 */
export const runtime = "nodejs";

/**
 * Vertretbar, weil Medusas Dateischlüssel einen Zeitstempel tragen: ein neues Bild hat
 * eine neue Adresse.
 */
const CACHE_CONTROL = "public, max-age=31536000, immutable";

function notFound() {
  return new NextResponse("Not Found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;

  const parsed = parseMediaPath(path);
  if (!parsed) return notFound();

  const tenant = await resolveTenantForHost(parsed.host);
  if (!tenant) return notFound();

  // `parsed.key` ist geprüfter Klartext. Genau einmal kodieren, das Backend dekodiert
  // auch genau einmal.
  const staticPath = `/static/${encodeMediaKey(parsed.key)}`;
  const upstream = `${tenant.backendUrl.replace(/\/+$/, "")}${staticPath}`;

  // Zweite Sicherung: `fetch` normalisiert `/a/../b`. Verändert sich dabei etwas, zeigt
  // die Adresse nicht dorthin, wo sie soll.
  try {
    if (!new URL(upstream).pathname.endsWith(staticPath)) return notFound();
  } catch {
    return notFound();
  }

  let response: Response;
  try {
    response = await fetch(upstream, {
      // Cookies und Auth-Header absichtlich nicht weiterreichen.
      headers: { accept: request.headers.get("accept") ?? "image/*" },
      cache: "no-store",
    });
  } catch {
    // 404 statt 500, dann fehlt nur dieses eine Bild.
    return notFound();
  }

  if (!response.ok || !response.body) return notFound();

  // Nicht einfach den Header des Backends übernehmen: für `.avif` meldet es
  // `application/octet-stream` (lib/media.ts, `resolveImageContentType`).
  const contentType = resolveImageContentType(
    response.headers.get("content-type"),
    parsed.key,
  );
  if (!contentType) return notFound();

  const headers = new Headers({
    "content-type": contentType,
    "cache-control": CACHE_CONTROL,
    "x-content-type-options": "nosniff",
  });
  const length = response.headers.get("content-length");
  if (length) headers.set("content-length", length);

  return new NextResponse(response.body, { status: 200, headers });
}
