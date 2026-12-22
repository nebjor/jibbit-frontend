/**
 * Für Docker und Überwachung. Ohne Mandant, weil der Container 127.0.0.1 abfragt.
 * Fragt absichtlich weder Backend noch Control Plane: sonst startete Docker den Shop
 * neu, wenn etwas anderes ausfällt.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response("ok", {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
