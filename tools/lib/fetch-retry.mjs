/**
 * fetch mit Wiederholung für die Backend-Aufrufe der Actions (Auto-Rotation, Monitor-Bericht).
 *
 * Anlass: Am 19.12.2026 brach die Auto-Rotation nach 0,1 s mit „fetch failed“ ab; ein
 * einzelner Netzaussetzer kostete den ganzen Tageslauf. Regeln:
 *   - Verbindung kam nicht zustande (DNS, refused, Connect-Timeout): immer wiederholen,
 *     der Server hat nichts gesehen.
 *   - Sonstiger Netzfehler oder 502/503/504: nur wiederholen, wenn `idempotent` – ein
 *     Lesen oder ein Schreiben, das bei zweimaliger Ausführung dasselbe Ergebnis hat.
 *     Verschieben oder Anhängen könnte sonst doppelt laufen.
 * Standard: 3 Versuche, Pausen 5 s und 15 s.
 */

const CONNECT_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT']);
const RETRY_STATUS = new Set([502, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Kam die Verbindung gar nicht zustande? Dann ist jede Wiederholung sicher. */
export function isConnectError(err) {
  const code = err?.cause?.code ?? err?.code;
  return CONNECT_CODES.has(code);
}

export async function fetchRetry(url, opts = {}, {
  idempotent = false, waits = [5000, 15000], label = '', log = console.warn, sleepFn = sleep, fetchFn = fetch,
} = {}) {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= waits.length;
    try {
      const res = await fetchFn(url, opts);
      if (!idempotent || !RETRY_STATUS.has(res.status) || last) return res;
      log(`↻ ${label || url}: HTTP ${res.status}, neuer Versuch in ${waits[attempt] / 1000} s`);
    } catch (err) {
      if (last || !(idempotent || isConnectError(err))) throw err;
      log(`↻ ${label || url}: ${err.message}${err.cause?.code ? ` (${err.cause.code})` : ''}, neuer Versuch in ${waits[attempt] / 1000} s`);
    }
    await sleepFn(waits[attempt]);
  }
}

/** Ops des Storage-Backends, die man gefahrlos wiederholen kann. */
export const IDEMPOTENT_OPS = new Set(['read', 'read_ls_history', 'write', 'bulk_update_candidates', 'update_candidate']);
