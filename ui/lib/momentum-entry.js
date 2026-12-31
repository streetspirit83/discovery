/**
 * Momentum-Einstieg („ME“, seit 21.12.2026, Viktor) — reine Logik, kein DOM. Löst den Qualitäts-Einstieg
 * (`quality-entry.js`) in Spalte, Detail-Sheet und Monitor ab; der alte QE lebt als Vorstufe „lauert“ weiter.
 *
 * Frage: Hat ein Titel im intakten Aufwärtstrend nach einem Rücksetzer gerade frisch gedreht, mit kurzfristigem
 * Momentum, Rückenwind aus dem Sub-Sektor, möglichst nicht heiß gelaufen und mit genug Luft bis zum nächsten Widerstand?
 *
 * Fassung 2 (25.12.2026, Vorgabe David). Acht Bausteine (Punkte, Summe 100):
 *   turn     20  Drehbestätigung: Kurs über EMA20 (8), Volumen steigt mit dem Kurs (7; 3 Tage gegen 20 davor, 0,9× → 1,3×),
 *                höchstens 1 ATR über EMA20 voll, 2,5 ATR → 0 (5). Ohne Kerzen zählt das Volumen nicht mit.
 *   crv      20  Chance-Risiko: Luft bis zum nächsten Widerstand oder 3M-/6M-/52W-/Allzeithoch ÷ Abstand zum Stopp (nächste
 *                Unterstützung, mindestens 1 ATR bzw. 2 %); 1:1 → 5 Punkte, ab 2:1 voll
 *   pullback 15  Rücksetzerqualität: wenig Volumen an Verlusttagen (7; 0,8× → voll, 1,2× → 0), Tiefe 6–25 % (5), Unterstützung ≤ 5 % (3)
 *   rs       15  Verbesserung gegen Sub-Sektor-Median: 1M −2 → +5 Pp (8), 1W −1 → +2 Pp (7); ohne Peers zählt der Sektor
 *   trend    10  SMA200-Steigung: 20 Tage 0 → +2 % (6), 50 Tage 0 → +5 % (4); fallend zieht bis zu 5 Punkte ab (`trend200.js`)
 *   momentum 10  Woche 0 → +4 %, Tag 0 → +2 %, MACD über Signal, zu gleichen Teilen
 *   cool      5  graduell statt harter Grenze: RSI 58 → 75, Abstand EMA20 1 → 3 ATR, Woche +4 → +12 %, gemittelt
 *   value     5  Mittel aus fairem Kurs und Analystenziel über dem Kurs, voll ab +10 %
 *
 * Pflichten: über SMA200 · über EMA20 · Chance-Risiko ≥ 1:1 · Sektor-These nicht negativ · keine bestätigte bärische Struktur
 *   (tieferes Hoch, tieferes Tief und Kurs unter der SMA50).
 * Stufen (nur mit allen Pflichten): stark ≥ 78 · gut ≥ 65 · nahe ≥ 55. Sonst „lauert“, wenn der alte Qualitäts-Einstieg
 *   (ruhiger Rücksetzer, noch nicht gedreht) mindestens „nahe“ ist, sonst keine Stufe.
 * Kurze Historie (`proxy`): Ersatzlinie statt SMA200 (`short-history.js`), fehlende Bausteine werden herausgerechnet statt mit 0 gezählt
 *   (unter 60 % der Punkte keine Stufe). Solche Titel zählen nicht in Markttag-Ampel und Signal-Journal.
 * Marktbreite: Liegen weniger als 40 % des Bestands über der SMA50, nur noch Warnung (`regimeWeak`), keine Abstufung.
 * Fehlende Bausteine zählen 0 Punkte; `quality` = Anteil der Punkte mit Daten.
 * Earnings in den nächsten 7 Tagen: Hinweis `earn`, kein Ausschluss.
 *
 * Alle Preise in TV-Währung (TV-Schluss), Levels aus `computePriceClusters` wie die Spalten Sup/Res.
 * Peers und Hypothesen kommen über `setMomentumContext` aus app.js (alle geladenen Buckets, Sektor-Desk).
 */

import { copyOf } from './bars-store.js?v=20261231w';
import { computePriceClusters } from './price-cluster.js?v=20260807a';
import { fairValue } from './tv-reverse-dcf.js?v=20260814o';
import { qualityEntry, qeHit } from './quality-entry.js?v=20261204q';
import { barFeatures, structureOf } from './trend-bars.js?v=20261225c';
import { trend200 } from './trend200.js?v=20261225c';
import { anchorOf, isShort, lineName, perfSpan, SCALE } from './short-history.js?v=20261225c';

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, a, b) => clamp01((x - a) / (b - a));   // 0 bei a, 1 bei b (a > b erlaubt)

export const ME = {
  atrFresh: 1, atrStale: 2.5, atrHot: 3,
  crvZero: 1, crvFull: 2, crvBase: 0.25, minRiskPct: 2, blueSkyAtr: 3, resMin: 0.5,
  pbZeroLo: 3, pbFullLo: 6, pbFullHi: 25, pbZeroHi: 35, supNear: 5, pbVolLo: 0.8, pbVolHi: 1.2,
  wkFull: 4, dayFull: 2, volLo: 0.9, volHi: 1.3,
  slope20: 2, slope50: 5, slopeNeg: 5,
  rsiLo: 40, rsiHi: 58, rsiHot: 75, wkCool: 4, wkHot: 12,
  breadthWeak: 40, earnDays: 7,
  // So gesetzt, dass im Rückblick gleich viele Titel je Stufe landen wie in Fassung 1 (75/60/45): 1 · 7 · 7 %.
  levels: { strong: 78, good: 65, near: 55 },
  version: 2,
};

export const ME_PARTS = [
  { key: 'turn',     label: 'Drehung',        max: 20 },
  { key: 'crv',      label: 'Chance-Risiko',  max: 20 },
  { key: 'pullback', label: 'Rücksetzer',     max: 15 },
  { key: 'rs',       label: 'Rel. Stärke',    max: 15 },
  { key: 'trend',    label: 'SMA200-Trend',   max: 10 },
  { key: 'momentum', label: 'Momentum',       max: 10 },
  { key: 'cool',     label: 'Nicht heiß',     max: 5 },
  { key: 'value',    label: 'Bewertung',      max: 5 },
];

export const ME_LEVEL = {
  strong: { label: 'stark',  tone: 'pos' },
  good:   { label: 'gut',    tone: 'pos' },
  near:   { label: 'nahe',   tone: 'warn' },
  lurk:   { label: 'lauert', tone: 'info' },
  none:   { label: '—',      tone: 'muted' },
};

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
  const seen = new Set(), sub = new Map(), sec = new Map();
  let n50 = 0, above50 = 0;
  for (const p of universe) {
    const tv = p?.tv_data;
    if (!tv || !p.sector) continue;
    const k = keyOf(p);
    if (seen.has(k)) continue;
    seen.add(k);
    const row = { k, m1: num(tv.perf_1m), w1: num(tv.perf_w) };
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
    breadth50: n50 >= 20 ? (above50 / n50) * 100 : null,
  };
  return ctx;
}

/** Stand des Kontexts, für Caches anderer Module. */
export const momentumContextVersion = () => ctxVer;
/** Median 1M/1W der Vergleichstitel ohne den Titel selbst: Sub-Sektor ab 2 Peers, sonst Sektor. null ohne Sektor. */
export function peerMedians(c) {
  const cx = context(), k = keyOf(c);
  const subRows = c.sub_sector ? cx.sub.get(`${c.sector}\u0001${c.sub_sector}`) : null;
  const useSub = Boolean(subRows && subRows.filter((r) => r.k !== k).length >= 2);
  const rows = useSub ? subRows : c.sector ? cx.sec.get(c.sector) : null;
  return rows ? { useSub, m1: cx.medOf(rows, k, 'm1'), w1: cx.medOf(rows, k, 'w1') } : null;
}

/* ── Levels ───────────────────────────────────────────────────────────────── */

/** Nächster Widerstand über dem Kurs und nächste Unterstützung darunter (TV-Währung). */
function levels(c, tv, close) {
  const cl = computePriceClusters(tv, { refPrice: close });
  const zs = cl?.clusters ?? [];
  const highs = [['3M-Hoch', tv.high_3m], ['6M-Hoch', tv.high_6m], ['52W-Hoch', tv.price_52_week_high], ['Allzeithoch', tv.high_all]]
    .map(([label, v]) => ({ lo: num(v), members: [{ label }] }));
  const res = [...zs, ...highs].filter((z) => z.lo > close * (1 + ME.resMin / 100)).sort((a, b) => a.lo - b.lo)[0] ?? null;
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
  if (hit && hit.tv === tv && hit.sw === c.swing_analysis && hit.ver === cx.ver) return hit.r;
  const r = compute(c, tv, cx);
  cache.set(c, { tv, sw: c.swing_analysis, ver: cx.ver, r });
  return r;
}

function compute(c, tv, cx) {
  const close = num(tv.close) ?? num(tv.close_1m);
  const proxy = isShort(c), line = proxy ? anchorOf(c) : null;
  const s200 = proxy ? line?.level : num(tv.sma200), lineLabel = line ? lineName(line) : 'SMA200';
  if (!(close > 0) || !(s200 > 0)) return null;
  const parts = {};
  const part = (key, frac, note) => {
    const def = ME_PARTS.find((p) => p.key === key);
    parts[key] = { ...def, label: key === 'trend' && proxy ? `${lineLabel}-Trend` : def.label, pts: frac == null ? 0 : Math.round(clamp01(frac) * def.max * 10) / 10, note, missing: frac == null };
  };
  /* Gewichtetes Mittel [[Anteil 0–1 oder null, Gewicht], …] über die vorhandenen Werte. */
  const mix = (xs) => { const v = xs.filter(([x]) => x != null), w = v.reduce((s, [, g]) => s + g, 0); return w ? v.reduce((s, [x, g]) => s + x * g, 0) / w : null; };
  const f1 = (v) => Math.abs(v).toFixed(1).replace('.', ',');
  const sg = (v, u = ' %') => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${f1(v)}${u}`);
  const bars = barFeatures(c)?.now ?? null;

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
  const fresh = !aboveEma ? 0 : dEmaAtr == null ? ramp(dEmaPct, 6, 3) : ramp(dEmaAtr, ME.atrStale, ME.atrFresh);
  const tVol = bars?.turnVol ?? null, fVol = tVol == null ? null : aboveEma && bars.up3 ? ramp(tVol, ME.volLo, ME.volHi) : 0;
  part('turn', ema20 == null ? null : mix([[aboveEma ? 1 : 0, 8], [fVol, 7], [fresh, 5]]), ema20 == null ? 'keine EMA20'
    : `${aboveEma ? 'über' : 'unter'} EMA20${dEmaAtr != null ? ` (${sg(dEmaAtr, ' ATR')})` : ''} · Volumen ${tVol == null ? 'ohne Kerzen' : `${f1(tVol)}×${bars.up3 ? '' : ', Kurs steigt nicht'}`}`);

  // Chance-Risiko
  const { res, sup } = levels(c, tv, close);
  const ath = num(tv.high_all);
  const athDist = ath ? (1 - close / ath) * 100 : null;
  const room = res ? (res.lo / close - 1) * 100 : atrPct != null ? ME.blueSkyAtr * atrPct : null;
  const supDist = sup ? (1 - sup.level / close) * 100 : null;
  const risk = Math.max(supDist ?? 0, atrPct ?? 0, ME.minRiskPct);
  const crv = room != null ? room / risk : null;
  part('crv', crv == null ? null : crv < ME.crvZero ? 0 : ME.crvBase + (1 - ME.crvBase) * ramp(crv, ME.crvZero, ME.crvFull),
    crv == null ? 'keine Levels'
      : `${f1(Math.floor(crv * 10) / 10)}:1 · Luft +${f1(room)} % ${res ? `bis ${res.members.map((m) => m.label).slice(0, 2).join(' · ')}` : '(kein Widerstand, 3 ATR)'} · Stopp −${f1(risk)} %`);

  // Rücksetzer (Monatstief gegen 3M-Hoch) und Unterstützung
  const h3 = Math.max(num(tv.high_3m) ?? 0, num(tv.high_1m) ?? 0) || null;
  const low1 = num(tv.low_1m);
  const depth = h3 && low1 ? (1 - low1 / h3) * 100 : null;
  const fd = depth == null ? null : depth < ME.pbFullLo ? ramp(depth, ME.pbZeroLo, ME.pbFullLo) : depth > ME.pbFullHi ? ramp(depth, ME.pbZeroHi, ME.pbFullHi) : 1;
  const fs = supDist == null ? 0 : ramp(supDist, ME.supNear * 2, ME.supNear);
  const pVol = bars?.pullVol ?? null;
  // Ohne echten Rücksetzer (Tiefe 0 Punkte) zählt auch ruhiges Volumen nicht.
  part('pullback', fd == null ? null : mix([[pVol == null ? null : fd > 0 ? ramp(pVol, ME.pbVolHi, ME.pbVolLo) : 0, 7], [fd, 5], [fs, 3]]),
    depth == null ? 'kein Monatstief' : `${f1(depth)} % unter 3M-Hoch · Verkaufsvolumen ${pVol == null ? '—' : `${f1(pVol)}×`} · Unterstützung ${supDist == null ? '—' : `−${f1(supDist)} %`}`);

  // Kurzfristiges Momentum
  part('momentum', mix([[wk == null ? null : ramp(wk, 0, ME.wkFull), 1], [day == null ? null : ramp(day, 0, ME.dayFull), 1], [macdUp == null ? null : macdUp ? 1 : 0, 1]]),
    `Woche ${sg(wk)} · Tag ${sg(day)} · MACD ${macdUp == null ? '—' : macdUp ? 'über Signal' : 'unter Signal'}`);

  // Relative Stärke: Verbesserung gegen die Vergleichstitel
  const peer = peerMedians(c), peerM1 = peer?.m1 ?? null, useSub = peer?.useSub ?? false;
  const m1 = proxy && perfSpan(tv) === '<1M' ? null : num(tv.perf_1m);
  const rel1 = m1 != null && peerM1 != null ? m1 - peerM1 : null;
  const relW = wk != null && peer?.w1 != null ? wk - peer.w1 : null;
  part('rs', mix([[rel1 == null ? null : ramp(rel1, -2, 5), 8], [relW == null ? null : ramp(relW, -1, 2), 7]]),
    `gegen ${useSub ? 'Sub-Sektor' : 'Sektor'}: 1 Monat ${sg(rel1, ' Pp')} · Woche ${sg(relW, ' Pp')}`);

  // Trendqualität: Steigung der SMA200, fallend zieht ab
  const t2 = trend200(c), slope20 = ME.slope20 * (line ? SCALE[line.n] : 1);
  const fT = !t2?.known ? null : t2.s20 == null ? { up: 0.5, side: 0, down: -0.5 }[t2.dir] : t2.s20 < 0 ? -clamp01(-t2.s20 / slope20) : mix([[ramp(t2.s20, 0, slope20), 6], [t2.s50 == null ? null : ramp(t2.s50, 0, ME.slope50), 4]]);
  part('trend', fT, fT == null ? 'noch keine Historie' : t2.s20 == null ? `${lineLabel} ${{ up: 'steigt', side: 'flach', down: 'fällt' }[t2.dir]}, aus der Lage der Linien` : `${lineLabel} ${sg(t2.s20)} in 20 Tagen${t2.s50 == null ? '' : ` · ${sg(t2.s50)} in 50`}`);
  if (fT < 0) parts.trend.pts = Math.round(fT * ME.slopeNeg * 10) / 10;

  // Nicht heiß gelaufen: graduell, keine harte Grenze
  part('cool', mix([[rsi == null ? null : ramp(rsi, ME.rsiHot, ME.rsiHi), 1], [dEmaAtr == null ? null : ramp(dEmaAtr, ME.atrHot, ME.atrFresh), 1], [wk == null ? null : ramp(wk, ME.wkHot, ME.wkCool), 1]]),
    `RSI ${rsi == null ? '—' : rsi.toFixed(0)} · Woche ${sg(wk)}`);

  // Bewertung
  const f = fairValue(tv, { price: close });
  const fUp = f && !f.error && f.upside != null ? f.upside * 100 : null;
  const tUp = analystUp(c, close);
  const vParts = [fUp, tUp].filter((v) => v != null).map((v) => ramp(v, 0, 10));
  part('value', vParts.length ? vParts.reduce((s, x) => s + x, 0) / vParts.length : null,
    `fair ${fUp == null ? '—' : `${fUp >= 0 ? '+' : '−'}${Math.abs(fUp).toFixed(0)} %`} · Analysten ${tUp == null ? '—' : `${tUp >= 0 ? '+' : '−'}${Math.abs(tUp).toFixed(0)} %`}`);

  // Pflichten
  const struct = structureOf(c, bars), s50 = num(tv.sma50);
  const bearish = Boolean(struct?.lowerHigh && struct?.lowerLow && s50 && close < s50);
  const hypo = c.sector && cx.desk ? (hypoOf(cx.desk, c.sector, c.sub_sector)) : null;
  const gates = [
    { key: 'trend', label: `über ${lineLabel}`, ok: close > s200 },
    { key: 'turn',  label: 'über EMA20', ok: aboveEma },
    { key: 'crv',   label: 'Chance-Risiko ≥ 1:1', ok: crv != null && crv >= ME.crvZero },
    { key: 'sub',   label: 'Sektor-These nicht negativ', ok: hypo?.stance !== 'negativ' },
    { key: 'struct', label: 'keine bärische Struktur', ok: !bearish },
  ];
  const pass = gates.every((g) => g.ok);
  const quality = ME_PARTS.reduce((s, p) => s + (parts[p.key].missing ? 0 : p.max), 0);
  const sum = Math.max(0, ME_PARTS.reduce((s, p) => s + parts[p.key].pts, 0));
  const score = Math.round(proxy && quality > 0 ? (sum / quality) * 100 : sum);
  const L = ME.levels;
  let level = !pass || (proxy && quality < 60) ? 'none' : score >= L.strong ? 'strong' : score >= L.good ? 'good' : score >= L.near ? 'near' : 'none';
  const regimeWeak = cx.breadth50 != null && cx.breadth50 < ME.breadthWeak;
  const qe = qualityEntry(proxy ? copyOf(c, { tv_data: { ...tv, sma200: s200 } }) : c);
  if (level === 'none' && qeHit(qe) && !aboveEma) level = 'lurk';
  const ed = earnDays(tv);

  return {
    score, level, pass, gates, quality, parts: ME_PARTS.map((p) => parts[p.key]),
    earn: ed != null && ed <= ME.earnDays ? Math.max(0, Math.round(ed)) : null,
    regimeWeak, breadth50: cx.breadth50, hypo: hypo?.stance ?? null,
    close, res, sup, room, risk, crv, depth, rsi, dEmaAtr, rel1, relW, peerM1, useSub, athDist, qe, t200: t2, proxy, lineLabel,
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
