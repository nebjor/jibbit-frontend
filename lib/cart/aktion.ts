/**
 * Medusa rechnet automatische Rabatte nur beim SCHREIBEN. Ein älterer Warenkorb bekäme
 * die Aktion nie, und einer aus der Aktion behielte sie nach deren Ende. Darum hier der
 * Vergleich in beide Richtungen.
 * Aktionen auf ein Teilsortiment zählen nur beim Entfernen: ob sie passen, weiss Medusa.
 * Der Marker in `metadata` hält den geprüften Stand fest und verhindert Schleifen.
 */

import type { Aktion } from "@/lib/aktionen";

export const AKTION_MARKER = "aktion_geprueft";
/** Nur zur Fehlersuche. */
export const AKTION_MARKER_ZEIT = "aktion_geprueft_am";

export interface AktionCartLike {
  items?: readonly unknown[] | null;
  promotions?: readonly { code?: string | null; is_automatic?: boolean | null }[] | null;
  metadata?: Record<string, unknown> | null;
  completed_at?: string | Date | null;
}

export interface AktionEntscheid {
  nachziehen: boolean;
  /** Stand der Aktionen für den Marker, z. B. «EROEFFNUNG20@2026-10-30T…» oder «-». */
  stand: string;
}

function laeuft(a: Aktion, jetzt: number): boolean {
  const ab = a.giltAb ? Date.parse(a.giltAb) : null;
  const bis = a.giltBis ? Date.parse(a.giltBis) : null;
  if (ab !== null && !Number.isNaN(ab) && ab > jetzt) return false;
  if (bis !== null && !Number.isNaN(bis) && bis <= jetzt) return false;
  return true;
}

export function pruefeAktion(
  cart: AktionCartLike,
  aktionen: readonly Aktion[],
  jetzt: number,
): AktionEntscheid {
  const aktiv = aktionen.filter((a) => laeuft(a, jetzt));
  const stand = aktiv.length
    ? aktiv
        .map((a) => `${a.code}@${a.giltAb ?? ""}`)
        .sort()
        .join(",")
    : "-";

  if (!cart.items?.length || cart.completed_at) return { nachziehen: false, stand };

  // Manuelle Codes (is_automatic === false) gehen uns nichts an.
  const imWarenkorb = new Set(
    (cart.promotions ?? [])
      .filter((p) => p?.code && p.is_automatic !== false)
      .map((p) => p.code as string),
  );
  const aktiveCodes = new Set(aktiv.map((a) => a.code));
  const ganzesSortiment = aktiv.filter((a) => a.aufArtikel && !a.nurTeilsortiment);

  const fehlt = ganzesSortiment.some((a) => !imWarenkorb.has(a.code));
  const abgelaufen = [...imWarenkorb].some((code) => !aktiveCodes.has(code));
  if (!fehlt && !abgelaufen) return { nachziehen: false, stand };

  if (cart.metadata?.[AKTION_MARKER] === stand) return { nachziehen: false, stand };

  return { nachziehen: true, stand };
}
