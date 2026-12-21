/**
 * Momentum-Einstieg („ME“, seit 21.12.2026, Viktor) — reine Logik, kein DOM. Löst den Qualitäts-Einstieg
 * (`quality-entry.js`) in Spalte, Detail-Sheet und Monitor ab; der alte QE lebt als Vorstufe „lauert“ weiter.
 *
 * Frage: Hat ein Titel im intakten Aufwärtstrend nach einem Rücksetzer gerade frisch gedreht, mit kurzfristigem
 * Momentum, Rückenwind aus dem Sub-Sektor, noch nicht heiß gelaufen und mit genug Luft bis zum nächsten Widerstand?
 *
 * Sieben Bausteine (Punkte, Summe 100):
 *   turn     20  Frisch gedreht: Kurs über EMA20 (8), MACD über Signal (6), höchstens 1 ATR über EMA20 voll, 2 ATR → 0 (6)
 *   crv      20  Chance-Risiko: Luft bis zum nächsten Widerstand ÷ Abstand zum Stopp (nächste Unterstützung,
 *                mindestens 1 ATR bzw. 2 %); 1:1 → 0, ab 2,5:1 voll
 *   pullback 15  Rücksetzer: Monatstief 6–25 % unter dem 3M-Hoch voll (10), ab 3 % steigend, bis 35 % fallend;
 *                Unterstützung höchstens 5 % unter dem Kurs (5)
 *   momentum 15  Woche 0 → +4 % (5), Tag 0 → +2 % (5), Volumen V/Ø30d 80 → 150 % (5; ohne LS-Volumen ausgelassen)
 *   rs       15  1M gegen Sub-Sektor-Median −2 → +5 Pp (7), 3M gegen Bestand-Median 0 → +10 Pp (4),
 *                Sub-Sektor-Median 1M −2 → +4 % (4); ohne Peers zählt der Sektor
 *   cool     10  RSI 40–58 voll, 35 bzw. 65 → 0 (6), Woche unter +4 % voll, +10 % → 0 (4)
 *   value     5  Mittel aus fairem Kurs und Analystenziel über dem Kurs, voll ab +10 %
 *
 * Pflichten: über SMA200 · nicht heiß gelaufen (RSI ≤ 65, ≤ 2,5 ATR über EMA20, Woche < +10 %, unter dem oberen
 *   Bollinger-Band) · Chance-Risiko ≥ 1:1 · Sub-Sektor-Hypothese nicht negativ · kein Lauf am Allzeithoch ohne Luft.
 * Stufen (nur mit allen Pflichten): stark ≥ 75 · gut ≥ 60 · nahe ≥ 45. Sonst „lauert“, wenn der alte Qualitäts-Einstieg
 *   (ruhiger Rücksetzer, noch nicht gedreht) mindestens „nahe“ ist, sonst keine Stufe.
 * Marktumfeld: Liegen weniger als 40 % des Bestands über der SMA50, sinkt die Stufe um eins (stark → gut → nahe → —).
 * Earnings in den nächsten 7 Tagen: Hinweis `earn`, kein Ausschluss.
 *
 * Alle Preise in TV-Währung (TV-Schluss), Levels aus `computePriceClusters` wie die Spalten Sup/Res.
 * Peers und Hypothesen kommen über `setMomentumContext` aus app.js (alle geladenen Buckets, Sektor-Desk).
 */

import { computePriceClusters } from './price-cluster.js?v=20260807a';
import { fairValue } from './tv-reverse-dcf.js?v=20260814o';
import { qualityEntry, qeHit } from './quality-entry.js?v=20261204q';

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, a, b) => clamp01((x - a) / (b - a));   // 0 bei a, 1 bei b (a > b erlaubt)

export const ME = {
  atrFresh: 1, atrStale: 2, atrHot: 2.5,
  crvZero: 1, crvFull: 2.5, minRiskPct: 2, blueSkyAtr: 3, resMin: 0.5,
  pbZeroLo: 3, pbFullLo: 6, pbFullHi: 25, pbZeroHi: 35, supNear: 5,
  wkFull: 4, dayFull: 2, volLo: 80, volHi: 150,
  rsiZeroLo: 35, rsiLo: 40, rsiHi: 58, rsiMax: 65, wkCool: 4, wkHot: 10,
  breadthWeak: 40, earnDays: 7, athNear: 3,
  levels: { strong: 75, good: 60, near: 45 },
};

export const ME_PARTS = [
  { key: 'turn',     label: 'Gedreht',        max: 20 },
  { key: 'crv',      label: 'Chance-Risiko',  max: 20 },
  { key: 'pullback', label: 'Rücksetzer',     max: 15 },
  { key: 'momentum', label: 'Momentum',       max: 15 },
  { key: 'rs',       label: 'Rel. Stärke',    max: 15 },
  { key: 'cool',     label: 'Nicht heiß',     max: 10 },
  { key: 'value',    label: 'Bewertung',      max: 5 },
];

export const ME_LEVEL = {
  strong: { label: 'stark',  tone: 'pos' },
  good:   { label: 'gut',    tone: 'pos' },
  near:   { label: 'nahe',   tone: 'warn' },
  lurk:   { label: 'lauert', tone: 'info' },
  none:   { label: '—',      tone: 'muted' },
};

/** Volumen heute (letzter LS-Snapshot) ÷ Ø 30 Tage in % (wie `volRatioPct` in setup-metrics.js). */
function volRatioPct(c) {
  const h = c?.ls_history;
  const v = Array.isArray(h) && h.length ? h[h.length - 1]?.volume ?? null : null;
  const avg = c?.tv_data?.average_volume_30d_calc;
  return v != null && avg > 0 ? (v / avg) * 100 : null;
}

/* ── Kontext: Peers (alle geladenen Buckets) und Sektor-Desk ─────────────────── */

let ctxGetter = null, ctxVer = 0, ctx = null;
const keyOf = (c) => `${String(c?.symbol ?? '').toUpperCase()}:${String(c?.exchange ?? '').toUpperCase()}`;
const median = (a) => {
  const v = a.filter((x) => x != null).sort((x, y) => x - y);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** `getter()` → { universe: Kandidaten[], desk } ; wird bei Bedarf gelesen. */
export function setMomentumContext(getter) { ctxGetter = getter; ctxVer++; ctx = null; }
/** Nach neuen Daten (Bucket geladen, TV-Refresh, Hypothesen) aufrufen. */
export function invalidateMomentumContext() { ctxVer++; ctx = null; }

function context() {
  if (ctx) return ctx;
  const { universe = [], desk = null } = ctxGetter?.() ?? {};
  const seen = new Set(), sub = new Map(), sec = new Map(), all = [];
  let n50 = 0, above50 = 0;
  for (const p of universe) {
    const tv = p?.tv_data;
    if (!tv || !p.sector) continue;
    const k = keyOf(p);
    if (seen.has(k)) continue;
    seen.add(k);
    const row = { k, m1: num(tv.perf_1m), m3: num(tv.perf_3m) };
    all.push(row);
    (sec.get(p.sector) ?? sec.set(p.sector, []).get(p.sector)).push(row);
    if (p.sub_sector) {
      const sk = `${p.sector}\u0001${p.sub_sector}`;
      (sub.get(sk) ?? sub.set(sk, []).get(sk)).push(row);
    }
    const cl = num(tv.close), s50 = num(tv.sma50);
    if (cl > 0 && s50 > 0) { n50++; if (cl > s50) above50++; }
  }
  const medOf = (rows, skip, f) => median(rows.filter((r) => r.k !== skip).map((r) => r[f]));
  ctx = {
    ver: ctxVer, desk, sub, sec, medOf,
    m3All: median(all.map((r) => r.m3)),
    breadth50: n50 >= 20 ? (above50 / n50) * 100 : null,
  };
  return ctx;
}

/* ── Levels ───────────────────────────────────────────────────────────────── */

/** Nächster Widerstand über dem Kurs und nächste Unterstützung darunter (TV-Währung). */
function levels(c, tv, close) {
  const cl = computePriceClusters(tv, { refPrice: close });
  const zs = cl?.clusters ?? [];
  const res = zs.filter((z) => z.lo > close * (1 + ME.resMin / 100)).sort((a, b) => a.lo - b.lo)[0] ?? null;
  const supsZ = zs.filter((z) => z.hi < close).map((z) => ({ level: z.hi, label: z.members.map((m) => m.label).slice(0, 2).join(' · ') }));
  const singles = [['EMA20', tv.ema20 ?? tv.sma20], ['SMA50', tv.sma50], ['SMA100', tv.sma100], ['Monatstief', tv.low_1m]]
    .map(([label, v]) => ({ label, level: num(v) })).filter((s) => s.level > 0 && s.level < close);
  const sup = [...supsZ, ...singles].sort((a, b) => b.level - a.level)[0] ?? null;
  return { res, sup };
}

function earnDays(tv) {
  const v = tv?.earnings_next_date;
  if (!v) return null;
  const ts = typeof v === 'number' ? v * 1000 : new Date(v).getTime();
  const d = (ts - Date.now()) / 86400000;
  return Number.isFinite(d) && d >= -0.5 ? d : null;
}

function analystUp(c, close) {
  const tv = c.tv_data;
  let t = num(tv?.pt_average);
  if (!(t > 0)) {
    const y = c.yh_targets;
    if (num(y?.mean) > 0 && y.currency && c.currency && y.currency === c.currency) t = num(y.mean);
  }
  return t > 0 ? (t / close - 1) * 100 : null;
}

/* ── Rechnung ─────────────────────────────────────────────────────────────── */

const cache = new WeakMap();

/**
 * Momentum-Einstieg eines Titels oder null (ohne TV-Kurs/SMA200).
 * { score, level, pass, gates[], parts[], earn, regimeWeak, res, sup, crv, room, risk, qe, … }
 */
export function momentumEntry(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const cx = context();
  const hit = cache.get(c);
  if (hit && hit.tv === tv && hit.ver === cx.ver) return hit.r;
  const r = compute(c, tv, cx);
  cache.set(c, { tv, ver: cx.ver, r });
  return r;
}

function compute(c, tv, cx) {
  const close = num(tv.close) ?? num(tv.close_1m);
  const s200 = num(tv.sma200);
  if (!(close > 0) || !(s200 > 0)) return null;
  const parts = {};
  const part = (key, frac, note) => {
    const def = ME_PARTS.find((p) => p.key === key);
    parts[key] = { ...def, pts: frac == null ? 0 : Math.round(clamp01(frac) * def.max * 10) / 10, note, missing: frac == null };
  };
  const sum = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v : null; };

  const atr = num(tv.atr), atrPct = atr ? (atr / close) * 100 : null;
  const ema20 = num(tv.ema20) ?? num(tv.sma20);
  const rsi = num(tv.rsi), wk = num(tv.perf_w), day = num(tv.change_1d);
  const macd = num(tv.macd), sig = num(tv.macd_signal);

  // Gedreht
  const dEma = ema20 ? close - ema20 : null;
  const dEmaAtr = dEma != null && atr ? dEma / atr : null;
  const dEmaPct = dEma != null ? (dEma / ema20) * 100 : null;
  const aboveEma = dEma != null && dEma > 0;
  const macdUp = macd != null && sig != null ? macd > sig : null;
  const fresh = !aboveEma ? 0 : dEmaAtr == null ? (dEmaPct <= 3 ? 1 : ramp(dEmaPct, 6, 3)) : ramp(dEmaAtr, ME.atrStale, ME.atrFresh);
  if (ema20 == null) part('turn', null, 'keine EMA20');
  else part('turn', ((aboveEma ? 8 : 0) + (macdUp ? 6 : 0) + fresh * 6) / 20,
    `${aboveEma ? 'über' : 'unter'} EMA20${dEmaAtr != null ? ` (${dEmaAtr >= 0 ? '+' : '−'}${Math.abs(dEmaAtr).toFixed(1)} ATR)` : ''} · MACD ${macdUp == null ? '—' : macdUp ? 'über Signal' : 'unter Signal'}`);

  // Chance-Risiko
  const { res, sup } = levels(c, tv, close);
  const ath = num(tv.high_all);
  const athDist = ath ? (1 - close / ath) * 100 : null;
  const room = res ? (res.lo / close - 1) * 100 : atrPct != null ? ME.blueSkyAtr * atrPct : null;
  const supDist = sup ? (1 - sup.level / close) * 100 : null;
  const risk = Math.max(supDist ?? 0, atrPct ?? 0, ME.minRiskPct);
  const crv = room != null ? room / risk : null;
  part('crv', crv == null ? null : ramp(crv, ME.crvZero, ME.crvFull),
    crv == null ? 'keine Levels'
      : `${(Math.floor(crv * 10) / 10).toFixed(1)}:1 · Luft +${room.toFixed(1)} % ${res ? `bis ${res.members.map((m) => m.label).slice(0, 2).join(' · ')}` : '(kein Widerstand, 3 ATR)'} · Stopp −${risk.toFixed(1)} %`);

  // Rücksetzer (Monatstief gegen 3M-Hoch) und Unterstützung
  const h3 = Math.max(num(tv.high_3m) ?? 0, num(tv.high_1m) ?? 0) || null;
  const low1 = num(tv.low_1m);
  const depth = h3 && low1 ? (1 - low1 / h3) * 100 : null;
  const fd = depth == null ? null : depth < ME.pbFullLo ? ramp(depth, ME.pbZeroLo, ME.pbFullLo) : depth > ME.pbFullHi ? ramp(depth, ME.pbZeroHi, ME.pbFullHi) : 1;
  const fs = supDist == null ? 0 : ramp(supDist, ME.supNear * 2, ME.supNear);
  part('pullback', fd == null ? null : (fd * 10 + fs * 5) / 15,
    depth == null ? 'kein Monatstief' : `Monatstief ${depth.toFixed(1)} % unter 3M-Hoch · Unterstützung ${supDist == null ? '—' : `−${supDist.toFixed(1)} %`}`);

  // Kurzfristiges Momentum
  const vol = volRatioPct(c);
  const mParts = [wk == null ? null : ramp(wk, 0, ME.wkFull), day == null ? null : ramp(day, 0, ME.dayFull), vol == null ? null : ramp(vol, ME.volLo, ME.volHi)];
  const mOk = sum(mParts);
  part('momentum', mOk ? mOk.reduce((s, x) => s + x, 0) / mOk.length : null,
    `Woche ${wk == null ? '—' : `${wk >= 0 ? '+' : '−'}${Math.abs(wk).toFixed(1)} %`} · Tag ${day == null ? '—' : `${day >= 0 ? '+' : '−'}${Math.abs(day).toFixed(1)} %`}${vol == null ? '' : ` · Vol ${vol.toFixed(0)} %`}`);

  // Relative Stärke und Sub-Sektor
  const k = keyOf(c);
  const subRows = c.sub_sector ? cx.sub.get(`${c.sector}\u0001${c.sub_sector}`) : null;
  const useSub = subRows && subRows.filter((r) => r.k !== k).length >= 2;
  const peerRows = useSub ? subRows : c.sector ? cx.sec.get(c.sector) : null;
  const peerM1 = peerRows ? cx.medOf(peerRows, k, 'm1') : null;
  const m1 = num(tv.perf_1m), m3 = num(tv.perf_3m);
  const rel1 = m1 != null && peerM1 != null ? m1 - peerM1 : null;
  const rel3 = m3 != null && cx.m3All != null ? m3 - cx.m3All : null;
  const rsParts = [[rel1 == null ? null : ramp(rel1, -2, 5), 7], [rel3 == null ? null : ramp(rel3, 0, 10), 4], [peerM1 == null ? null : ramp(peerM1, -2, 4), 4]]
    .filter(([v]) => v != null);
  part('rs', rsParts.length ? rsParts.reduce((s, [v, w]) => s + v * w, 0) / rsParts.reduce((s, [, w]) => s + w, 0) : null,
    `${useSub ? 'Sub-Sektor' : 'Sektor'} 1M ${peerM1 == null ? '—' : `${peerM1 >= 0 ? '+' : '−'}${Math.abs(peerM1).toFixed(1)} %`} · Titel ${rel1 == null ? '—' : `${rel1 >= 0 ? '+' : '−'}${Math.abs(rel1).toFixed(1)} Pp`} · 3M vs. Bestand ${rel3 == null ? '—' : `${rel3 >= 0 ? '+' : '−'}${Math.abs(rel3).toFixed(1)} Pp`}`);

  // Nicht heiß gelaufen
  const fr = rsi == null ? null : rsi < ME.rsiLo ? ramp(rsi, ME.rsiZeroLo, ME.rsiLo) : rsi > ME.rsiHi ? ramp(rsi, ME.rsiMax, ME.rsiHi) : 1;
  const fw = wk == null ? null : ramp(wk, ME.wkHot, ME.wkCool);
  const cParts = [[fr, 6], [fw, 4]].filter(([v]) => v != null);
  part('cool', cParts.length ? cParts.reduce((s, [v, w]) => s + v * w, 0) / cParts.reduce((s, [, w]) => s + w, 0) : null,
    `RSI ${rsi == null ? '—' : rsi.toFixed(0)} (Ziel ${ME.rsiLo}–${ME.rsiHi})`);

  // Bewertung
  const f = fairValue(tv, { price: close });
  const fUp = f && !f.error && f.upside != null ? f.upside * 100 : null;
  const tUp = analystUp(c, close);
  const vParts = [fUp, tUp].filter((v) => v != null).map((v) => ramp(v, 0, 10));
  part('value', vParts.length ? vParts.reduce((s, x) => s + x, 0) / vParts.length : null,
    `fair ${fUp == null ? '—' : `${fUp >= 0 ? '+' : '−'}${Math.abs(fUp).toFixed(0)} %`} · Analysten ${tUp == null ? '—' : `${tUp >= 0 ? '+' : '−'}${Math.abs(tUp).toFixed(0)} %`}`);

  // Pflichten
  const bbU = num(tv.bb_upper);
  const hot = (rsi != null && rsi > ME.rsiMax) || (dEmaAtr != null && dEmaAtr > ME.atrHot) || (wk != null && wk >= ME.wkHot) || (bbU != null && close >= bbU);
  const hypo = c.sector && cx.desk ? (hypoOf(cx.desk, c.sector, c.sub_sector)) : null;
  const gates = [
    { key: 'trend', label: 'über SMA200', ok: close > s200 },
    { key: 'turn',  label: 'über EMA20', ok: aboveEma },
    { key: 'cool',  label: 'nicht heiß', ok: !hot },
    { key: 'crv',   label: 'Chance-Risiko ≥ 1:1', ok: crv != null && crv >= ME.crvZero },
    { key: 'sub',   label: 'Sektor-These nicht negativ', ok: hypo?.stance !== 'negativ' },
  ];
  const pass = gates.every((g) => g.ok);
  const score = Math.round(ME_PARTS.reduce((s, p) => s + parts[p.key].pts, 0));
  const L = ME.levels;
  const order = ['none', 'near', 'good', 'strong'];
  let level = !pass ? 'none' : score >= L.strong ? 'strong' : score >= L.good ? 'good' : score >= L.near ? 'near' : 'none';
  const regimeWeak = cx.breadth50 != null && cx.breadth50 < ME.breadthWeak;
  if (regimeWeak && level !== 'none') level = order[order.indexOf(level) - 1];
  const qe = qualityEntry(c);
  if (level === 'none' && qeHit(qe) && !aboveEma) level = 'lurk';
  const ed = earnDays(tv);

  return {
    score, level, pass, gates, parts: ME_PARTS.map((p) => parts[p.key]),
    earn: ed != null && ed <= ME.earnDays ? Math.max(0, Math.round(ed)) : null,
    regimeWeak, breadth50: cx.breadth50, hypo: hypo?.stance ?? null,
    close, res, sup, room, risk, crv, depth, rsi, dEmaAtr, rel1, peerM1, useSub, athDist, qe,
  };
}

function hypoOf(desk, sector, sub) {
  const pick = (key) => { const h = desk.hypo?.[key]?.[0]; return h && h.status !== 'verworfen' ? h : null; };
  return (sub && pick(`${sector}\u0001${sub}`)) || pick(sector);
}

/** Sortierwert: bestandene Stufen vor „lauert“ vor dem Rest, dann Punkte. */
export function momentumEntrySort(c) {
  const m = momentumEntry(c);
  if (!m) return null;
  const tier = { strong: 3000, good: 3000, near: 3000, lurk: 2000, none: m.pass ? 1000 : 0 }[m.level];
  return tier + m.score;
}

/** Monitor/Portfolio: Titel ab Stufe „nahe“ (ohne „lauert“). */
export const meHit = (m) => m != null && (m.level === 'strong' || m.level === 'good' || m.level === 'near');
