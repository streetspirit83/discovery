/**
 * Umbrüche (seit 29.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Zusatzabruf. Zeigt, wo sich über rund 5 Handelstage gerade viel verändert hat,
 * in Watchlist, Archiv und Inbox. Reiner Überblick: zählt nicht in Score, ME, Rotation oder Alarme und sagt nicht, wie es weitergeht.
 *
 *   Bewegung    `perf_w` minus Median der Region (USA, Europa)
 *   Stärke      Bewegung ÷ (ATRP × √5), also gemessen an der eigenen Schwankung des Titels
 *   Titel       ohne Auge, ab `UM.min` Prozentpunkten, je Richtung die stärksten `UM.per`. ATRP unter `UM.minAtr` = steht nach einem Übernahmeangebot fest, fällt weg.
 *   Gruppe      Sub-Sektor ab `UM.groupN` Titeln (hier auch die mit Auge): mindestens `UM.share` bewegen sich ab `UM.z` Stärke gleich, Median ab `UM.groupMin` Punkten
 *   Grund       nur Erklärung, kein Filter: Trend-Ampel, SMA200, Volumen, Quartalszahlen, Tagessprung, Gruppe
 *
 * Rückblick (Projektdokument `claude/umbrueche-konzepttest.md`): gute Übersicht, keine Prognose (46 % liefen in dieselbe Richtung weiter).
 */
import { isEtf } from './instrument-type.js?v=20260831a';
import { regionOf } from './score-neu.js?v=20261225d';
import { trendLight, TL_STATE } from './trend-light.js?v=20261229c';
import { groupName } from './dyn-groups.js?v=20261229e';

export const UM = { per: 6, min: 3, minAtr: 0.8, groupN: 5, share: 0.6, z: 0.4, groupMin: 2, groups: 5, newDays: 7, vol: 2, regionN: 10, crossDays: 4, earnDays: 7, maxAge: 5 };
const DAY = 864e5;
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const median = (a) => { const s = a.filter((v) => v != null).sort((x, y) => x - y), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Kreuzung der SMA200 in den letzten Handelstagen aus `tv_data.sma_hist` ([Tag, 20, 50, 100, 200, Schluss], neueste zuerst): 1 | -1 | 0. */
export function cross200(hist) {
  const s = (Array.isArray(hist) ? hist : []).slice(0, UM.crossDays).map((r) => (num(r?.[4]) && num(r[5]) ? Math.sign(r[5] - r[4]) : 0));
  return s[0] && s.slice(1).some((x) => x === -s[0]) ? s[0] : 0;
}
const LIGHT = { up: 'Trend jetzt aufwärts', up_risk: 'Aufwärtstrend droht zu kippen', side: null, down_turn: 'Abwärtstrend könnte drehen', down: 'Trend jetzt abwärts' };
const RANK = (k) => TL_STATE[k]?.rank ?? 0;

/** Gründe in Klartext, nur was zur Richtung passt; höchstens drei. */
function reasons(p, groups, now) {
  const t = p.c.tv_data, out = [], de = (v) => Math.abs(v).toFixed(1).replace('.', ',');
  const earn = num(t.earnings_last_date), age = earn ? (now - earn * 1000) / DAY : null;
  if (age != null && age >= 0 && age <= UM.earnDays) out.push('Quartalszahlen');
  const l = trendLight(p.c, now);
  if (l?.fresh && Math.sign(RANK(l.key) - RANK(l.prev)) === p.dir) out.push(LIGHT[l.key] ?? (p.dir > 0 ? 'Abwärtstrend beendet' : 'Aufwärtstrend beendet'));
  if (cross200(t.sma_hist) === p.dir) out.push(p.dir > 0 ? 'über SMA200' : 'unter SMA200');
  const v = num(t.volume), a = num(t.average_volume_30d_calc);
  if (v && a && v / a >= UM.vol) out.push(`Volumen ${de(v / a)}-fach`);
  const d = num(t.change_1d);
  if (d != null && Math.sign(d) === p.dir && Math.abs(d) >= 3 && Math.abs(d) >= Math.abs(p.w) / 2) out.push(`letzter Tag ${d > 0 ? '+' : '−'}${de(d)} %`);
  if (groups.some((g) => g.key === p.sub && g.dir === p.dir)) out.push(`mit ${groupName(p.sub)}`);
  return out.slice(0, 3);
}

/**
 * @param {Array<{id, bucket, cand}>} pool  Einträge wie `briefingCandidates` in app.js
 * @returns {{ n, noEye, groups, up, down, fresh, stale, at }}  Punkte: { id, bucket, c, w, rel, z, dir, sub, isNew, why }
 */
export function upheaval(pool, now = Date.now()) {
  const seen = new Set(), pts = [];
  let etf = 0, noData = 0;
  for (const e of pool ?? []) {
    const c = e.cand;
    if (!c || e.bucket === 'export' || seen.has(e.id)) continue;
    seen.add(e.id);
    if (isEtf(c)) { etf++; continue; }
    const t = c.tv_data, first = Date.parse(c.first_discovered_at ?? '');
    const w = num(t?.perf_w), atrp = num(t?.atrp);
    pts.push({ id: e.id, hit: e, bucket: e.bucket, c, w, atrp, at: Date.parse(t?.fetched_at ?? '') || 0, region: regionOf(c.exchange), sub: c.sub_sector || null,
      eye: e.bucket === 'watch' && !!c.watch_flag, isNew: Number.isFinite(first) && now - first <= UM.newDays * DAY });
  }
  // Veraltete Kurse (nicht mehr abrufbar) würden alte Wochen als aktuelle Bewegung zeigen.
  const at = Math.max(0, ...pts.map((p) => p.at)), ok = pts.filter((p) => p.w != null && p.atrp > 0 && at - p.at <= UM.maxAge * DAY);
  noData = pts.length - ok.length;
  const all = median(ok.map((p) => p.w)), med = {};
  for (const r of ['US', 'EU']) { const l = ok.filter((p) => p.region === r); med[r] = l.length >= UM.regionN ? median(l.map((p) => p.w)) : all; }
  for (const p of ok) { p.rel = p.w - med[p.region]; p.z = p.rel / (p.atrp * Math.sqrt(5)); p.dir = Math.sign(p.rel); }

  const live = ok.filter((p) => p.atrp >= UM.minAtr), bySub = new Map();
  for (const p of live) if (p.sub) (bySub.get(p.sub) ?? bySub.set(p.sub, []).get(p.sub)).push(p);
  const prior = (p) => { const m = num(p.c.tv_data.perf_1m); return m == null || p.w <= -100 ? null : ((1 + m / 100) / (1 + p.w / 100) - 1) * 100; };
  const priorMed = {}; for (const r of ['US', 'EU']) priorMed[r] = median(live.filter((p) => p.region === r).map(prior)) ?? 0;
  const groups = [];
  for (const [key, list] of bySub) {
    if (list.length < UM.groupN) continue;
    const m = median(list.map((p) => p.rel)), dir = Math.sign(m), same = list.filter((p) => p.z * dir >= UM.z);
    if (Math.abs(m) < UM.groupMin || same.length / list.length < UM.share) continue;
    const b = median(list.map((p) => { const v = prior(p); return v == null ? null : v - priorMed[p.region]; }));
    groups.push({ key, label: groupName(key), dir, n: list.length, k: same.length, med: m, before: b, turned: b != null && b * dir <= -UM.groupMin,
      list: [...list].sort((x, y) => (y.rel - x.rel) * dir) });
  }
  groups.sort((x, y) => Math.abs(y.med) - Math.abs(x.med));

  const cand = live.filter((p) => !p.eye && Math.abs(p.rel) >= UM.min);
  const top = (dir) => cand.filter((p) => p.dir === dir).sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).slice(0, UM.per);
  const up = top(1), down = top(-1), fresh = pts.filter((p) => p.isNew).sort((x, y) => Math.abs(y.z ?? 0) - Math.abs(x.z ?? 0));
  for (const p of [...up, ...down]) p.why = reasons(p, groups, now);
  return { n: pts.length, noEye: pts.filter((p) => !p.eye).length, moving: cand.length, groups: groups.slice(0, UM.groups), groupsAll: groups.length, up, down, fresh, noData, at };
}
