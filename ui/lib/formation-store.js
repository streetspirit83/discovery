/**
 * Gespeicherte Chartformation aus dem Nachtlauf (seit 31.12.2026, tools/formations/run.mjs) — reine Logik.
 *
 * Der Lauf rechnet `chartPatterns` aus vollen Tageskerzen und legt je Titel nur das Ergebnis als `formation` ab (unter 2 KB statt rund 20 KB Kerzen):
 *   { v, date: letzter Kerzentag, src: 'yahoo'|'twelvedata', at, close, best: null | { key, kind, name, state, dir, ago, tone, head, rank, goal, hit, vol, hi, lo, up, down, atr, trend },
 *     lines: [{ role, pts: [[Tag, Preis]] }], ref: [[Tag, Schluss]] } — Preise in der Währung der Kerzen.
 * `ref` = je zehn Schlusskurse am Anfang und am Ende der Formation; daraus misst die Kartengrafik den Umrechnungsfaktor zu ihrer eigenen Kursreihe.
 * `formationOf` nimmt die jüngere Quelle: eigene Kerzen (Detail-Sheet war offen) oder den Nachtlauf. Bei gleichem Tag gewinnen die Kerzen.
 */
import { chartPatterns, patternsOf, CP } from './chart-patterns.js?v=20261231zc';

export const FO_VERSION = 1;
const KEYS = ['key', 'kind', 'name', 'state', 'dir', 'ago', 'tone', 'head', 'rank', 'goal', 'hit', 'vol'];
const r6 = (v) => (typeof v === 'number' ? Number(v.toPrecision(6)) : v), day = (d) => String(d).slice(0, 10);

/** @param bars [{ date, high, low, close, volume }] @returns Feld `formation` · null bei zu wenig Kerzen */
export function packFormation(bars, { sma200 = null, src = 'yahoo', at = new Date().toISOString() } = {}) {
  const r = chartPatterns(bars, { sma200 });
  if (!r) return null;
  const n = bars.length - 1, x = r.best, out = { v: FO_VERSION, date: day(bars[n].date), src, at, close: r6(bars[n].close), best: null };
  if (!x) return out;
  out.best = Object.fromEntries(KEYS.map((k) => [k, r6(x[k] ?? null)]));
  // Marken beider Seiten für die Szenarien (lib/formation-scenarios.js), auch solange die Formation im Aufbau ist.
  Object.assign(out.best, { hi: r6(x.hi), lo: r6(x.lo), up: r6(x.target?.up ?? null), down: r6(x.target?.down ?? null), atr: r6(r.atr), trend: x.trend ?? null });
  const D = (i) => day(bars[Math.max(0, Math.min(n, Math.round(i)))].date);
  // Offene Formation: Grenzen bis zur letzten Kerze verlängern, wie `formLines`.
  const reach = (l) => { if (!l || x.state !== 'forming') return l; const [[i, p], [j, q]] = l; return j >= n || j === i ? l : [[i, p], [n, p + ((q - p) * (n - i)) / (j - i)]]; };
  const thin = (l) => (l && l.length > 14 ? l.filter((_, i) => i % Math.ceil(l.length / 12) === 0 || i === l.length - 1) : l);
  const L = [['pole', x.pole], ['poly', x.poly], ['curve', thin(x.curve)], ['handle', x.handle], ['upper', reach(x.upper)], ['lower', reach(x.lower)], ['rim', x.rim ? [[x.from, x.rim], [n, x.rim]] : null]];
  out.lines = L.filter(([, l]) => l?.length > 1).map(([role, l]) => ({ role, pts: l.map(([i, p]) => [D(i), r6(p)]) }));
  const from = Math.max(0, x.from), seg = bars.slice(from);
  out.ref = (seg.length > 20 ? [...seg.slice(0, 10), ...seg.slice(-10)] : seg).map((b) => [day(b.date), r6(b.close)]);
  return out;
}

/** Maßgebliche Formation: { best, date, close, stored: Feld | null } · null ohne aktuelle Daten. */
export function formationOf(c, now = Date.now()) {
  const own = patternsOf(c), last = own ? c.swing_analysis.ohlc.at(-1) : null, s = c?.formation;
  const ok = s?.v === FO_VERSION && s.date && (now - Date.parse(`${s.date}T00:00:00Z`)) / 864e5 <= CP.freshDays;
  if (own && (!ok || day(last.date) >= s.date)) return { best: own.best, date: day(last.date), close: last.c, stored: null };
  return ok ? { best: s.best, date: s.date, close: s.close, stored: s } : null;
}
