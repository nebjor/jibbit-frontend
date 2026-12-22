/**
 * Takt, in dem die Rückkehrseite nach der Bestellung fragt. TWINT bestätigt oft erst
 * nach Sekunden: zuerst dicht nachfragen, dann seltener weiter. Nach gut drei Minuten
 * ist Schluss; der Webhook schliesst die Bestellung auch ohne offenes Fenster ab.
 */

export const FAST_ATTEMPTS = 8;
export const FAST_DELAY_MS = 2_500;

export const SLOW_ATTEMPTS = 22;
export const SLOW_DELAY_MS = 8_000;

/** `attempt` beginnt bei 1; der erste Versuch wartet nicht. */
export function delayBeforeAttempt(attempt: number): number {
  if (attempt <= 1) return 0;
  return attempt <= FAST_ATTEMPTS ? FAST_DELAY_MS : SLOW_DELAY_MS;
}

export const TOTAL_ATTEMPTS = FAST_ATTEMPTS + SLOW_ATTEMPTS;

/** Ab hier steht «dauert länger», gefragt wird weiter. */
export const PATIENCE_AFTER = FAST_ATTEMPTS;
