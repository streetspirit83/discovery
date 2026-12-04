/**
 * Ansichts-Zähler (seit 04.12.2026): wie oft und wann zuletzt ein Detail-Sheet geöffnet war.
 *
 * Nur auf dem Gerät (localStorage `discovery_views`), kein Blob: Web-App, Handy und APK zählen getrennt.
 * Gezählt wird eine Öffnung erst, wenn das Sheet mindestens `MIN_MS` offen war (versehentliches Antippen
 * und schnelles Durchwischen zählen nicht). Schlüssel = Symbol:Börse, damit ein Titel nach dem Verschieben
 * zwischen den Buckets seine Historie behält.
 *
 * Stufen für die Liste (`seenState`): 'never' (nie geöffnet) · 'stale' (zuletzt vor mehr als `STALE_DAYS`)
 * · 'seen'. Die Tabelle tönt die ersten beiden (`row-unseen`, `row-stale`).
 */
import { normalizeExchange } from './exchange-map.js';

const KEY = 'discovery_views';
export const MIN_MS = 3000;
export const STALE_DAYS = 30;
const DAY = 86400000;

let store = null;   // { "SYM:EXCH": [count, lastTs] }
function load() {
  if (store) return store;
  try { store = JSON.parse(localStorage.getItem(KEY) ?? '{}') || {}; } catch { store = {}; }
  return store;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {}
}

export const viewKey = (c) => c?.symbol ? `${String(c.symbol).toUpperCase()}:${normalizeExchange(c.exchange ?? '') || ''}` : null;

/** { n, last } oder null (nie gezählt). */
export function viewInfo(c) {
  const k = viewKey(c);
  const v = k ? load()[k] : null;
  return v ? { n: v[0], last: v[1] } : null;
}

export function seenState(c, now = Date.now()) {
  const v = viewInfo(c);
  if (!v) return 'never';
  return now - v.last > STALE_DAYS * DAY ? 'stale' : 'seen';
}

let timer = null, current = null;
/** Sheet zeigt jetzt `c` (Öffnen oder Wischen zum Nachbarn). Zählt nach MIN_MS, falls noch derselbe Titel. */
export function viewStart(c, onCount) {
  viewEnd();
  const k = viewKey(c);
  if (!k) return;
  current = k;
  timer = setTimeout(() => {
    timer = null;
    if (current !== k) return;
    const s = load();
    const v = s[k] ?? [0, 0];
    s[k] = [v[0] + 1, Date.now()];
    save();
    onCount?.(k);
  }, MIN_MS);
}

/** Sheet geschlossen: eine laufende, noch nicht gezählte Öffnung verfällt. */
export function viewEnd() {
  if (timer) clearTimeout(timer);
  timer = null; current = null;
}
