/**
 * LS-Kurse für die Tagesbewegung im Briefing (seit 28.12.2026, Vorgabe David): gebündelt und nach und nach.
 *
 * Abruf: Netlify-Funktion `ls-quotes`, `LSD.size` Titel je Paket. Das erste Paket läuft allein und enthält aus jeder Gruppe die wichtigsten Titel (`loadOrder`:
 * Depot, Auge, dann Börsenwert, reihum je Gruppe), damit nach ein bis zwei Sekunden jede Zeile etwas zeigt. Danach `LSD.parallel` Pakete gleichzeitig.
 *
 * `chg` = LS-Kurs gegen den LS-Schluss des Vortags in EUR, also samt Wechselkurs und ausserbörslicher Bewegung.
 * `x`   = (chg − Median der eigenen Titel derselben Region) ÷ ATR in %, für die Ausreisser (dyn-groups.js). Volumen kennt LS nicht, „Trends jetzt“ bleibt bei TradingView.
 *
 * Gemerkt wird je Gerät nur { at, day, t: { Schlüssel: chg·100 } } (`LSD.key`): Beim nächsten Öffnen steht der letzte Stand sofort da, ein früherer desselben
 * Tages (ab `LSD.gapMs`) ist der blasse Vergleichsstrich.
 */
import { setItemSafe } from './safe-storage.js?v=20261225b';

export const LSD = { key: 'discovery_dyn_ls', size: 48, parallel: 3, gapMs: 45 * 60e3, fresh: 15 * 60e3, minRegion: 10 };
const US = new Set(['NASDAQ', 'NYSE', 'AMEX']);
const num = (v) => (Number.isFinite(v) ? v : null);
const med = (a) => { const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Reihum je Gruppe, innerhalb der Gruppe nach `rank` (hoch zuerst). */
export function loadOrder(list, groupOf, rank) {
  const by = new Map();
  for (const p of [...list].sort((a, b) => rank(b) - rank(a))) { const g = groupOf(p) ?? ''; (by.get(g) ?? by.set(g, []).get(g)).push(p); }
  const cols = [...by.values()], out = [];
  for (let i = 0; out.length < list.length; i++) for (const c of cols) if (c[i]) out.push(c[i]);
  return out;
}

/** Antwortzeile [Kurs, Vortag, Zeit, ID] → { price, prev, chg, day, ts } oder null. LS-Zeiten sind Berliner Ortszeit als UTC. */
export function readQuote(q) {
  const price = num(q?.[0]), prev = num(q?.[1]), ts = num(q?.[2]);
  return price > 0 && prev > 0 && ts ? { price, prev, chg: (price / prev - 1) * 100, day: new Date(ts).toISOString().slice(0, 10), ts, ls: q[3] ?? null } : null;
}

/** Nur Titel vom jüngsten Handelstag; `x` gegen den Median der Region (ohne genug Titel gegen alle). `points`: { chg, day, atrp, ex }. */
export function withPosition(points) {
  const day = points.reduce((m, p) => (p.day > m ? p.day : m), ''), use = points.filter((p) => p.day === day);
  const all = med(use.map((p) => p.chg)), region = (us) => { const l = use.filter((p) => US.has(p.ex) === us).map((p) => p.chg); return l.length >= LSD.minRegion ? med(l) : all; };
  const mUs = region(true), mEx = region(false);
  return { day: day || null, old: points.length - use.length, points: use.map((p) => ({ ...p, x: (p.chg - (US.has(p.ex) ? mUs : mEx)) / (p.atrp > 0 ? p.atrp : 3) })) };
}

const berlin = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Handelszeit bei Lang & Schwarz: Mo–Fr 7:30–23:00 Berlin (Feiertage unbekannt, dann kommt einfach der letzte Handelstag). */
export function lsOpen(at) {
  const p = Object.fromEntries(berlin.formatToParts(new Date(at)).map((x) => [x.type, x.value])), m = +p.hour * 60 + +p.minute;
  return p.weekday !== 'Sat' && p.weekday !== 'Sun' && m >= 450 && m < 1380;
}
/** Muss neu geladen werden? Ja, wenn der Stand älter als 15 min ist und seitdem gehandelt wurde. */
export function isStale(at, now = Date.now()) {
  if (!at || now - at > 4 * 864e5) return true;
  if (now - at < LSD.fresh) return false;
  for (let t = at; t <= now; t += 10 * 60e3) if (lsOpen(t)) return true;
  return lsOpen(now);
}

export function readMemory() {
  try { const m = JSON.parse(localStorage.getItem(LSD.key)); return m?.cur?.t ? { was: [], ...m } : { cur: null, was: [] }; } catch { return { cur: null, was: [] }; }
}
/** Neuen vollständigen Stand einsortieren: `was` = frühere Stände desselben Tages mit Abstand, höchstens vier. */
export function nextMemory(mem, cur) {
  const was = [mem.cur, ...(mem.was ?? [])].filter((s) => s && s.day === cur.day && s.at < cur.at).sort((a, b) => a.at - b.at), keep = [];
  for (const s of was) if (!keep.length || s.at - keep[keep.length - 1].at >= LSD.gapMs) keep.push(s);
  return { cur, was: keep.reverse().slice(0, 4) };
}
export const saveMemory = (mem) => setItemSafe(LSD.key, JSON.stringify(mem));
/** Jüngster früherer Stand desselben Tages mit genug Abstand oder null. */
export const beforeOf = (mem, at, day) => [mem.cur, ...(mem.was ?? [])].filter((s) => s && s.day === day && at - s.at >= LSD.gapMs).sort((a, b) => b.at - a.at)[0] ?? null;

/** Pakete laden. `items`: [{ key, ls, isin }], `onBatch(Map key → Kurs)` nach jedem Paket. Ein gescheitertes Paket kostet nur seine Titel, scheitert schon das erste, Abbruch. */
export async function fetchQuotes({ backendUrl, secret }, items, onBatch) {
  const ref = (it) => String(it.ls ?? it.isin).toUpperCase(), packs = [];
  for (let i = 0; i < items.length; i += LSD.size) packs.push(items.slice(i, i + LSD.size));
  let failed = 0;
  const load = async (pack) => {
    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/ls-quotes`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
      body: JSON.stringify({ items: pack.map(ref) }), signal: AbortSignal.timeout(20e3) });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.ok) throw new Error(`LS: ${j?.error ?? `HTTP ${res.status}`}`);
    onBatch(new Map(pack.map((it) => [it.key, readQuote(j.q?.[ref(it)])])));
  };
  if (packs.length) await load(packs[0]);
  let next = 1;
  await Promise.all(Array.from({ length: LSD.parallel }, async () => {
    while (next < packs.length) { const p = packs[next++]; try { await load(p); } catch { try { await load(p); } catch { failed += p.length; onBatch(new Map(p.map((it) => [it.key, null]))); } } }
  }));
  return { failed };
}
