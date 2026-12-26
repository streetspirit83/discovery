/**
 * Qualitäts-Einstieg („Q-Einstieg“, seit 04.12.2026) — reine Logik, kein DOM.
 *
 * Frage: Liegt ein Titel im intakten Aufwärtstrend gerade in einem ruhigen Rücksetzer, bei dem fairer Kurs
 * und Analystenziel noch über dem Kurs stehen? Gesucht ist der Einstieg in Qualität, nicht der Lauf am Hoch.
 *
 * Sechs Bausteine (Punkte, Summe 100):
 *   trend   20  Kurs über SMA200 (Pflicht); volle Punkte, wenn zusätzlich SMA50 über SMA200
 *   rsi     20  RSI 35–55 voll, Rand 30/60 linear auf 0
 *   support 20  Abstand zur nächsten Unterstützung darunter (SMA50, SMA100, Swing-Zonen mit ≥ 2 Berührungen):
 *               ≤ 3 % voll, 8 % → 0; bis 1 % darunter zählt als „an der Unterstützung“
 *   pullback 20 Abstand zum 3M-Hoch: 8–25 % voll, ab 4 % ansteigend, über 25 % bis 35 % abfallend (zu tief)
 *   fair    10  Fairer Kurs (Reverse-DCF) über dem Kurs: ab +10 % voll, 0 % → 0
 *   analyst 10  Analysten-Konsensziel über dem Kurs: ab +10 % voll, 0 % → 0
 *
 * Pflicht (sonst Stufe „none“, die Punkte bleiben zum Sortieren sichtbar):
 *   Kurs über SMA200 · RSI ≤ 60 · Unterstützung höchstens 8 % unter dem Kurs · mindestens 4 % unter dem 3M-Hoch ·
 *   kein Lauf am Allzeithoch
 *   (Kurs und Monatshoch beide ≤ 3 % unter `high_all`).
 * Stufen: ≥ 75 „stark“, ≥ 60 „gut“, ≥ 45 „nahe“, sonst „none“.
 *
 * Alle Preise in der Währung von `tv_data` (TV-Schluss), damit Tabelle, Detail-Sheet und Monitor ohne
 * Wechselkurs dasselbe rechnen. Yahoo-Kursziele nur, wenn sie in derselben Währung wie der Titel notieren;
 * Swing-Zonen nur, wenn ihr Referenzkurs zum TV-Schluss passt (±15 %, sonst andere Notierungseinheit).
 */

import { fairValue } from './tv-reverse-dcf.js?v=20260814o';

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, a, b) => clamp01((x - a) / (b - a));   // 0 bei a, 1 bei b (a > b erlaubt)

export const QE = {
  rsiLo: 35, rsiHi: 55, rsiMin: 30, rsiMax: 60,
  supFull: 3, supZero: 8, supBelow: 1,
  pbMin: 4, pbFullLo: 8, pbFullHi: 25, pbZero: 35,
  athNear: 3, tgtFull: 10,
  levels: { strong: 75, good: 60, near: 45 },
};

export const QE_PARTS = [
  { key: 'trend',    label: 'Trend',          max: 20 },
  { key: 'rsi',      label: 'RSI',            max: 20 },
  { key: 'support',  label: 'Support',        max: 20 },
  { key: 'pullback', label: 'Rücksetzer',     max: 20 },
  { key: 'fair',     label: 'Fairer Kurs',    max: 10 },
  { key: 'analyst',  label: 'Analysten',      max: 10 },
];

export const QE_LEVEL = {
  strong: { label: 'stark', tone: 'pos' },
  good:   { label: 'gut',   tone: 'pos' },
  near:   { label: 'nahe',  tone: 'warn' },
  none:   { label: '—',     tone: 'muted' },
};

/** Unterstützungen unter (oder knapp unter) dem Kurs: [{ label, level, dist }] nach Nähe. */
function supports(c, close) {
  const tv = c.tv_data;
  const out = [];
  const add = (label, level) => {
    const l = num(level);
    if (!(l > 0)) return;
    const dist = (close / l - 1) * 100;           // > 0: Kurs über der Unterstützung
    if (dist >= -QE.supBelow) out.push({ label, level: l, dist });
  };
  add('SMA50', tv.sma50);
  add('SMA100', tv.sma100);
  const sa = c.swing_analysis;
  const ref = num(sa?.ref_price);
  if (Array.isArray(sa?.support) && ref > 0 && Math.abs(ref / close - 1) <= 0.15) {
    for (const z of sa.support) if ((z?.touches ?? 0) >= 2) add(`Zone ${z.touches}×`, z.mid);
  }
  return out.sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist));
}

/** Analysten-Konsensziel in TV-Währung: { value, src } oder null. */
function analystTarget(c) {
  const tv = c.tv_data;
  if (num(tv?.pt_average) > 0) return { value: num(tv.pt_average), src: 'TV' };
  const y = c.yh_targets;
  if (num(y?.mean) > 0 && y.currency && c.currency && y.currency === c.currency) return { value: num(y.mean), src: 'Yahoo' };
  return null;
}

const cache = new WeakMap();

/**
 * Q-Einstieg eines Titels oder null (ohne TV-Kurs/SMA200).
 * { score 0–100, level, pass, gates[{key,label,ok}], parts[{key,label,max,pts,val,note}], close, sup, high3m, ath }
 */
export function qualityEntry(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === tv) return hit.r;
  const r = compute(c, tv);
  cache.set(c, { tv, r });
  return r;
}

function compute(c, tv) {
  const close = num(tv.close_1m) ?? num(tv.close);
  const s200 = num(tv.sma200), s50 = num(tv.sma50), rsi = num(tv.rsi);
  if (!(close > 0) || !(s200 > 0)) return null;

  const parts = {};
  const part = (key, frac, val, note) => {
    const def = QE_PARTS.find((p) => p.key === key);
    parts[key] = { ...def, pts: frac == null ? 0 : Math.round(clamp01(frac) * def.max * 10) / 10, val, note, missing: frac == null };
  };

  // Trend
  const d200 = (close / s200 - 1) * 100;
  const above200 = d200 > 0;
  part('trend', above200 ? (s50 != null && s50 > s200 ? 1 : 0.5) : 0, d200,
    above200 ? (s50 != null && s50 > s200 ? 'Kurs und SMA50 über SMA200' : 'Kurs über SMA200, SMA50 noch darunter') : 'Kurs unter SMA200');

  // RSI
  let fr = null;
  if (rsi != null) {
    fr = rsi < QE.rsiLo ? ramp(rsi, QE.rsiMin, QE.rsiLo) : rsi > QE.rsiHi ? ramp(rsi, QE.rsiMax, QE.rsiHi) : 1;
  }
  part('rsi', fr, rsi, rsi == null ? 'kein RSI' : `RSI ${rsi.toFixed(0)} (Ziel ${QE.rsiLo}–${QE.rsiHi})`);

  // Unterstützung
  const sups = supports(c, close);
  const sup = sups[0] ?? null;
  const fs = sup ? (sup.dist <= QE.supFull ? 1 : ramp(sup.dist, QE.supZero, QE.supFull)) : null;
  part('support', fs, sup?.dist ?? null, sup ? `${sup.label} ${sup.dist >= 0 ? '' : 'knapp '}${Math.abs(sup.dist).toFixed(1)} % ${sup.dist >= 0 ? 'darunter' : 'darüber'}` : 'keine Unterstützung in Reichweite');

  // Rücksetzer vom 3M-Hoch
  const h3 = Math.max(num(tv.high_3m) ?? 0, num(tv.high_1m) ?? 0) || null;
  const pb = h3 ? (1 - close / h3) * 100 : null;
  let fp = null;
  if (pb != null) {
    fp = pb < QE.pbFullLo ? ramp(pb, QE.pbMin, QE.pbFullLo) : pb > QE.pbFullHi ? ramp(pb, QE.pbZero, QE.pbFullHi) : 1;
  }
  part('pullback', fp, pb, pb == null ? 'kein 3M-Hoch' : `${pb.toFixed(1)} % unter dem 3M-Hoch`);

  // Fairer Kurs
  const f = fairValue(tv, { price: close });
  const fUp = f && !f.error && f.upside != null ? f.upside * 100 : null;
  part('fair', fUp == null ? null : ramp(fUp, 0, QE.tgtFull), fUp,
    fUp == null ? (f?.error === 'negative_fcf' ? 'FCF negativ, kein fairer Kurs' : 'kein fairer Kurs') : `fairer Kurs ${fUp >= 0 ? '+' : '−'}${Math.abs(fUp).toFixed(0)} % zum Kurs`);

  // Analystenziel
  const t = analystTarget(c);
  const tUp = t ? (t.value / close - 1) * 100 : null;
  part('analyst', tUp == null ? null : ramp(tUp, 0, QE.tgtFull), tUp,
    tUp == null ? 'kein Kursziel' : `Konsens (${t.src}) ${tUp >= 0 ? '+' : '−'}${Math.abs(tUp).toFixed(0)} % zum Kurs`);

  // Allzeithoch-Lauf
  const ath = num(tv.high_all);
  const athDist = ath ? (1 - close / ath) * 100 : null;
  const m1Ath = ath && num(tv.high_1m) ? (1 - num(tv.high_1m) / ath) * 100 : null;
  const athRun = athDist != null && athDist <= QE.athNear && (m1Ath == null || m1Ath <= QE.athNear);

  const gates = [
    { key: 'trend', label: 'über SMA200', ok: above200 },
    { key: 'rsi', label: `RSI ≤ ${QE.rsiMax}`, ok: rsi == null || rsi <= QE.rsiMax },
    { key: 'support', label: `Unterstützung ≤ ${QE.supZero} %`, ok: sup != null && sup.dist <= QE.supZero },
    { key: 'pullback', label: `≥ ${QE.pbMin} % unter 3M-Hoch`, ok: pb != null && pb >= QE.pbMin },
    { key: 'ath', label: 'kein Lauf am ATH', ok: !athRun },
  ];
  const pass = gates.every((g) => g.ok);
  const score = Math.round(QE_PARTS.reduce((s, p) => s + parts[p.key].pts, 0));
  const L = QE.levels;
  const level = !pass ? 'none' : score >= L.strong ? 'strong' : score >= L.good ? 'good' : score >= L.near ? 'near' : 'none';

  return {
    score, level, pass, gates,
    parts: QE_PARTS.map((p) => parts[p.key]),
    close, sup, supports: sups.slice(0, 3), high3m: h3, pullback: pb, ath, athDist,
    fairUp: fUp, ptUp: tUp, rsi, d200,
  };
}

/** Sortierwert: bestandene Titel vor allen anderen, dann Punkte. */
export function qualityEntrySort(c) {
  const q = qualityEntry(c);
  return q ? (q.pass ? 1000 : 0) + q.score : null;
}

/** Monitor-Zeile: Titel ab Stufe „nahe“. */
export const qeHit = (q) => q != null && q.level !== 'none';
