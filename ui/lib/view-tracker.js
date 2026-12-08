/**
 * Ansichts-Zähler (seit 04.12.2026): wie oft und wann zuletzt ein Detail-Sheet geöffnet war.
 *
 * Lokal in localStorage `discovery_views`, seit 08.12.2026 zusätzlich im Blob `views` abgeglichen
 * (`initViewSync`): Web-App, Handy und APK zeigen dasselbe gesehen/ungesehen. Zusammenführen je Titel:
 * höchste Anzahl, jüngster Zeitpunkt (kein Löschen, daher ohne Sperre unkritisch).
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
    schedulePush();
    onCount?.(k);
  }, MIN_MS);
}

/** Sheet geschlossen: eine laufende, noch nicht gezählte Öffnung verfällt. */
export function viewEnd() {
  if (timer) clearTimeout(timer);
  timer = null; current = null;
}

/* ── Abgleich über den Blob `views` (seit 08.12.2026) ─────────────────────────── */
let sync = null;      // { client, onChange }
let pushTimer = null, busy = null;

/** Führt `remote` in den lokalen Stand ein. Gibt { changedLocal, remoteBehind } zurück. */
export function mergeViews(local, remote) {
  let changedLocal = false, remoteBehind = false;
  for (const [k, r] of Object.entries(remote ?? {})) {
    if (!Array.isArray(r)) continue;
    const l = local[k];
    if (!l) { local[k] = [r[0], r[1]]; changedLocal = true; continue; }
    const n = Math.max(l[0], r[0]), t = Math.max(l[1], r[1]);
    if (n !== l[0] || t !== l[1]) { local[k] = [n, t]; changedLocal = true; }
    if (n !== r[0] || t !== r[1]) remoteBehind = true;
  }
  for (const k of Object.keys(local)) if (!remote || !(k in remote)) remoteBehind = true;
  return { changedLocal, remoteBehind };
}

async function roundTrip(forceWrite = false) {
  if (!sync) return;
  if (busy) return busy;
  busy = (async () => {
    try {
      const doc = await sync.client.readBlob('views');
      const s = load();
      const { changedLocal, remoteBehind } = mergeViews(s, doc?.views);
      if (changedLocal) { save(); sync.onChange?.(); }
      if (remoteBehind || forceWrite) {
        await sync.client.writeBlob('views', { ...(doc ?? {}), blob_type: 'views', updated_at: new Date().toISOString(), views: s });
      }
    } catch (err) {
      console.warn('[views] Abgleich:', err.message);
    } finally { busy = null; }
  })();
  return busy;
}

function schedulePush() {
  if (!sync) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => roundTrip(), 4000);
}

/** Startet den Abgleich: einmal sofort, dann bei jeder Rückkehr in die App (Tab/App wieder sichtbar). */
export function initViewSync(client, onChange) {
  if (!client || sync) return;
  sync = { client, onChange };
  roundTrip();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') roundTrip();
    else if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; roundTrip(); }
  });
}
