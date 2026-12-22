/**
 * Wann PostHog laden und senden darf:
 * 1. Ohne Einwilligung wird das Skript nicht einmal geladen.
 * 2. Ein Widerruf wirkt sofort, auch wenn das Skript gerade lädt.
 * 3. Ohne Schlüssel passiert nichts, auch kein Fehler.
 */

/** Nur das Nötige, damit Tests einen Ersatz hineingeben können. */
export interface AnalyticsClientLike {
  capture(event: string, properties?: Record<string, unknown>): unknown;
  opt_in_capturing(): void;
  opt_out_capturing(): void;
  has_opted_out_capturing(): boolean;
  startSessionRecording?(): void;
  stopSessionRecording?(): void;
}

export interface AnalyticsGate {
  setConsent(allowed: boolean): Promise<void>;
  /** Ohne Einwilligung oder Schlüssel wirkungslos. */
  capture(event: string, properties?: Record<string, unknown>): void;
  isActive(): boolean;
}

/** Für Ereignisse, während das Skript noch lädt. */
const MAX_QUEUE = 20;

export function createAnalyticsGate(options: {
  key: string | null;
  /** Wird höchstens einmal gerufen. */
  load: () => Promise<AnalyticsClientLike>;
}): AnalyticsGate {
  const { key, load } = options;

  let client: AnalyticsClientLike | null = null;
  let loading: Promise<void> | null = null;
  let allowed = false;
  let queue: Array<{ event: string; properties?: Record<string, unknown> }> =
    [];

  function start(c: AnalyticsClientLike): void {
    // posthog-js merkt sich einen früheren Widerruf selbst.
    if (c.has_opted_out_capturing()) c.opt_in_capturing();
    c.startSessionRecording?.();
  }

  function stop(c: AnalyticsClientLike): void {
    c.stopSessionRecording?.();
    c.opt_out_capturing();
  }

  function flush(c: AnalyticsClientLike): void {
    const pending = queue;
    queue = [];
    for (const e of pending) c.capture(e.event, e.properties);
  }

  async function setConsent(next: boolean): Promise<void> {
    allowed = next;

    if (!key) return;

    if (!next) {
      queue = [];
      if (client) stop(client);
      return;
    }

    if (client) {
      start(client);
      flush(client);
      return;
    }

    if (!loading) {
      loading = load()
        .then((c) => {
          client = c;
          // Während des Ladens kann ein Widerruf gekommen sein.
          if (allowed) {
            start(c);
            flush(c);
          } else {
            queue = [];
            stop(c);
          }
        })
        .catch(() => {
          // Adblocker, offline oder CSP: kein Grund für eine Fehlermeldung.
          queue = [];
        })
        .finally(() => {
          loading = null;
        });
    }
    await loading;
  }

  function capture(
    event: string,
    properties?: Record<string, unknown>,
  ): void {
    if (!allowed || !key) return;
    if (client) {
      client.capture(event, properties);
      return;
    }
    if (queue.length < MAX_QUEUE) queue.push({ event, properties });
  }

  return {
    setConsent,
    capture,
    isActive: () => allowed && client !== null,
  };
}
