/**
 * Frühe Drehung (seit 30.12.2026, Vorgabe David: zunächst nur beobachten) — reine Logik. Aktien OHNE bestätigten Aufwärtstrend (dort sagt die Handelsregel nur „warten“)
 * in vier Stufen, jede setzt die vorige voraus:
 *   0 fällt noch       Kurs unter der SMA50
 *   1 erstes Zeichen   Kurs über der SMA50
 *   2 dreht            dazu 3-Monats-Stärke im besten Drittel der Region (`p3hi` der Marktlage)
 *   3 Frühchance       dazu Woche im schwächsten Drittel (`pwlo`)
 * Dazu die Marken als Kurse: was müsste passieren? `next` = der nächste Schritt. SMA50 und 3-Monats-Marke wandern täglich.
 *
 * Kein Kaufsignal: Im Rückblick (Projektdokument `claude/frueher-einstieg-und-szenarien.md`) ohne gesicherte Mehrrendite, nach frühen Signalen kam bei fallenden Messern
 * in 35–44 % der Fälle binnen 6 Monaten ein neues Tief. Zählt nirgends mit. Der Monitor-Lauf hält Stufen (`stagesOf`) und Messung (`earlyGroups`, `earlySummary`) fest.
 */
import { trend200 } from './trend200.js?v=20261225c';
import { regionOf } from './score-neu.js?v=20261225d';
import { isEtf } from './instrument-type.js?v=20260831a';

export const ET = { knife: 30, minAtr: 0.8, maxAge: 5, newDays: 7, every: 5, keep: 40 };
export const STAGES = [
  { key: 0, label: 'Fällt noch', hint: 'unter der SMA50' }, { key: 1, label: 'Erstes Zeichen', hint: 'über der SMA50' },
  { key: 2, label: 'Dreht', hint: 'über SMA50, 3 Monate stark' }, { key: 3, label: 'Frühchance', hint: 'wie Dreht, dazu schwache Woche' },
];
const DAY = 864e5;
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
export const etKey = (c) => `${String(c.symbol ?? '').toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`;

/** @param m Marktlage der Region. @returns { stage, knife, s50, p3At, weekAt, s200, dist, next } · { confirmed: true } mit Aufwärtstrend · null ohne Daten, ETF, Übernahme, kurze Historie */
export function earlyTurn(c, m) {
  const tv = c?.tv_data, t = trend200(c), p = num(tv?.close), s50 = num(tv?.sma50), s200 = num(tv?.sma200), p3 = num(tv?.perf_3m), pw = num(tv?.perf_w);
  if (isEtf(c) || !(p > 0) || !(s50 > 0) || !(s200 > 0) || !t?.state || t.proxy || num(tv.atrp) < ET.minAtr) return null;
  if (t.state === 'up') return { confirmed: true };
  if (p3 == null || p3 <= -100 || pw == null || pw <= -100 || m?.p3hi == null || m.pwlo == null) return null;
  const p3At = p / (1 + p3 / 100) * (1 + m.p3hi / 100), weekAt = p / (1 + pw / 100) * (1 + m.pwlo / 100), hi = num(tv.price_52_week_high);
  const over = p > s50, strong = p3 >= m.p3hi, stage = !over ? 0 : !strong ? 1 : pw <= m.pwlo ? 3 : 2, floor = Math.max(s50, p3At);
  const next = stage === 0 ? { kind: 's50', price: s50 } : stage === 1 ? { kind: 'p3', price: p3At } : stage === 2 ? (weekAt > floor ? { kind: 'week', price: weekAt } : { kind: 'none', price: null }) : { kind: 'now', price: floor, to: weekAt };
  return { stage, knife: hi > 0 && p <= hi * (1 - ET.knife / 100) && p < s200, close: p, s50, p3At, weekAt, s200, rising: t.dir === 'up', next };
}

/** Übersicht über den Bestand. `prev` = `early_turn` aus dem market-Blob ({ day, stages: { Schlüssel: [Stufe, seit, vorher] } }) oder null. */
export function earlyOverview(pool, regimeOfRegion, prev = null, now = Date.now()) {
  const seen = new Set(), list = [], n = { all: 0, confirmed: 0, noData: 0 };
  const stamp = (c) => Date.parse(c.tv_data?.fetched_at ?? '') || 0, at = (pool ?? []).reduce((x, e) => Math.max(x, e.bucket === 'export' ? 0 : stamp(e.cand ?? {})), 0);
  for (const e of pool ?? []) {
    const c = e.cand;
    if (!c || e.bucket === 'export' || seen.has(e.id)) continue;
    seen.add(e.id);
    if (isEtf(c)) continue;
    n.all++;
    const x = at - stamp(c) > ET.maxAge * DAY ? null : earlyTurn(c, regimeOfRegion(regionOf(c.exchange)));
    if (!x) { n.noData++; continue; }
    if (x.confirmed) { n.confirmed++; continue; }
    const r = prev?.stages?.[etKey(c)];
    // Aufgestiegen: jetzt höher als beim letzten Lauf, oder der Lauf hat den Aufstieg in den letzten Tagen vermerkt.
    const since = !r ? null : x.stage > r[0] ? 'jetzt' : x.stage === r[0] && r[2] != null && r[2] < r[0] && now - Date.parse(r[1]) <= ET.newDays * DAY ? r[1] : null;
    list.push({ id: e.id, hit: e, bucket: e.bucket, c, ...x, since, up: since != null && x.stage > 0, from: since === 'jetzt' ? r[0] : r?.[2] ?? null });
  }
  // Näher an der nächsten Marke zuerst, Frühchancen nach 3-Monats-Stärke.
  const near = (p) => (p.stage === 3 ? -num(p.c.tv_data.perf_3m) : p.next.price == null ? 1e6 : Math.abs(p.next.price / p.close - 1) * 100);
  const by = STAGES.map((s) => list.filter((p) => p.stage === s.key).sort((a, b) => near(a) - near(b)));
  return { ...n, by, up: list.filter((p) => p.up).sort((a, b) => b.stage - a.stage || near(a) - near(b)), day: prev?.day ?? null, measure: prev?.measure ?? null };
}

/* ── Monitor-Lauf: Stufen fortschreiben und messen ───────────────────────── */

/** Stufen des Tages als { Schlüssel: [Stufe, seit, vorige Stufe] }; ein zweiter Lauf am selben Tag ändert „seit“ nicht. */
export function stagesOf(cands, regimeOfRegion, day, old = {}) {
  const out = {};
  for (const c of cands) {
    const x = earlyTurn(c, regimeOfRegion(regionOf(c.exchange)));
    if (!x || x.confirmed) continue;
    const k = etKey(c), o = old?.[k];
    out[k] = !o ? [x.stage, day, null] : o[0] === x.stage ? o : [x.stage, day, o[0]];
  }
  return out;
}
/** Gruppen für `journalMeasure`: je Region s0…s3, `go` (Handelsregel günstig/möglich), `rest`; [Schlüssel, Schluss]. */
export function earlyGroups(cands, regimeOfRegion, isGo) {
  const g = {};
  for (const c of cands) {
    const reg = regionOf(c.exchange), x = earlyTurn(c, regimeOfRegion(reg));
    if (!x) continue;
    const k = `${reg}_${!x.confirmed ? `s${x.stage}` : isGo(c) ? 'go' : 'rest'}`;
    (g[k] ??= []).push([etKey(c), num(c.tv_data.close)]);
  }
  return g;
}
/** Je Horizont und Gruppe: mittlere Mehrentwicklung in Prozentpunkten gegen alle Titel derselben Region und desselben Stichtags. */
export function earlySummary(journal = []) {
  const out = {};
  for (const h of [21, 63]) {
    const acc = {};
    for (const e of journal) {
      const m = e.m?.[`h${h}`];
      if (!m) continue;
      for (const reg of ['US', 'EU']) {
        const gs = Object.entries(m).filter(([k, v]) => k.startsWith(`${reg}_`) && v?.covered > 0 && v.mean != null), n = gs.reduce((s, [, v]) => s + v.covered, 0);
        if (!n) continue;
        const all = gs.reduce((s, [, v]) => s + v.mean * v.covered, 0) / n;
        for (const [k, v] of gs) { const a = (acc[k.slice(3)] ??= { n: 0, sum: 0 }); a.n += v.covered; a.sum += (v.mean - all) * v.covered; }
      }
    }
    if (Object.keys(acc).length) out[`h${h}`] = Object.fromEntries(Object.entries(acc).map(([k, a]) => [k, { n: a.n, ex: Math.round(a.sum / a.n * 10) / 10 }]));
  }
  return { since: journal.at(-1)?.day ?? null, entries: journal.length, ...out };
}
