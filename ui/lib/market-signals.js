/**
 * Signale und Färbungen für das Monitor-Dashboard (reine Logik, kein DOM).
 *
 * `signalColumns` fasst die bisherigen Signal-Karten zu Spalten einer Matrix zusammen
 * (Bullisch · Bärisch · Extreme); jede Spalte kennt ihre Titel samt Anzeigewert. Die
 * Zeilen (Sektoren, Sub-Sektoren, Länder, Titel) liefert lib/market-scope.js.
 *
 * Seit 25.12.2026 mit den neuen Indikatoren (Score, Substanz, ME, TW, 200er) statt Score alt, Momentum, PCHS und Trend-Radar.
 *
 * `COLOR_MODES` / `metricFn` färben die Treemap wahlweise nach Performance,
 * Score-Veränderung gegen Vortag, RSI, Abstand zur SMA200 oder Bias.
 */

import {
  scoreMovers, macdFlips, rsiExtremes, smaCrosses,
} from './dashboard-metrics.js?v=20261103h';
import { newScores } from './new-scores.js?v=20261225d';
import { momentumEntry, meHit } from './momentum-entry.js?v=20261225c';
import { trendRisk, TW } from './trend-risk.js?v=20261225d';
import { trend200 } from './trend200.js?v=20261225c';
import { sma200DistPct } from './sma200-extremes.js?v=20261106b';
import { computeBias } from './tv-sentiment.js?v=20260807a';

/* Schwellen der beiden SMA200-Spalten (Abstand des Kurses zur 200-Tage-Linie in %). */
export const S200_HIGH = 30;
export const S200_LOW = -20;

const sgn = (v, dec = 0) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(dec)}`;
const pct = (v, dec = 0) => `${sgn(v, dec)}%`;

export const SIGNAL_GROUPS = [
  { key: 'bull', label: 'Bullisch' },
  { key: 'bear', label: 'Bärisch' },
  { key: 'extreme', label: 'Extreme' },
];

/**
 * @returns {Array<{key, group, label, title, rows:Array<{c, val:string}>}>}
 *   `label` = kurzer Spaltenkopf (Zeilenumbruch mit \n), `title` = ausgeschriebene Bedeutung.
 */
export function signalColumns(cands) {
  const macd = macdFlips(cands), rsi = rsiExtremes(cands), sma = smaCrosses(cands);
  const list = (cands ?? []).filter((c) => c?.tv_data);
  const s200 = list.map((c) => ({ c, dist: sma200DistPct(c.tv_data) })).filter((r) => r.dist != null);
  const by = (get, test, val, dir = -1) => list.map((c) => ({ c, v: get(c) })).filter((r) => r.v != null && test(r.v)).sort((p, q) => dir * (p.v - q.v)).map((r) => ({ c: r.c, val: val(r.v) }));
  const score = (c) => newScores(c).score?.total ?? null, sub = (c) => newScores(c).sub?.total ?? null;
  const me = (c) => { const m = momentumEntry(c); return meHit(m) ? m.score : null; };
  const tw = (c) => { const t = trendRisk(c); return t && t.level !== 'off' ? t.score : null; };
  const t200 = (c) => trend200(c)?.state ?? null;
  const cross = (rows) => rows.map((r) => ({ c: r.c, val: r.label + (r.more ? ` +${r.more}` : '') }));
  const r0 = (v) => String(Math.round(v));
  const col = (key, group, label, title, rows) => ({ key, group, label, title, rows });
  return [
    col('score_hi', 'bull', 'Score\n≥67', 'Score ab 67 (Trade bis 3 Monate)', by(score, (v) => v >= 67, r0)),
    col('sub_hi', 'bull', 'Subst\n≥67', 'Substanz ab 67 (Anlage 2–3 Jahre)', by(sub, (v) => v >= 67, r0)),
    col('me', 'bull', 'ME', 'Momentum-Einstieg ab Stufe „nahe“', by(me, () => true, r0)),
    col('t200_up', 'bull', '200er\nauf', '200er-Trend: Kurs über der steigenden SMA200', list.filter((c) => t200(c) === 'up').map((c) => ({ c, val: 'über' }))),
    col('macd_up', 'bull', 'MACD', 'MACD bullish gedreht', macd.bullish.map((r) => ({ c: r.c, val: 'gedreht' }))),
    col('sma_up', 'bull', 'SMA×', 'SMA-Kreuzung nach oben · vs. Vortag', cross(sma.bullish)),
    col('score_lo', 'bear', 'Score\n≤33', 'Score bis 33', by(score, (v) => v <= 33, r0, 1)),
    col('sub_lo', 'bear', 'Subst\n≤33', 'Substanz bis 33', by(sub, (v) => v <= 33, r0, 1)),
    col('tw', 'bear', 'TW\n≥45', 'Trendwendegefahr ab 45 (erhöht oder stark)', by(tw, (v) => v >= TW.raised, r0)),
    col('t200_dn', 'bear', '200er\nab', '200er-Trend: Kurs unter der SMA200, die Linie steigt nicht', list.filter((c) => t200(c) === 'down').map((c) => ({ c, val: 'unter' }))),
    col('macd_dn', 'bear', 'MACD', 'MACD bearish gedreht', macd.bearish.map((r) => ({ c: r.c, val: 'gedreht' }))),
    col('sma_dn', 'bear', 'SMA×', 'SMA-Kreuzung nach unten · vs. Vortag', cross(sma.bearish)),
    col('rsi_lo', 'extreme', 'RSI\n≤30', 'Überverkauft · RSI ≤ 30', rsi.oversold.map((r) => ({ c: r.c, val: `RSI ${Math.round(r.rsi)}` }))),
    col('rsi_hi', 'extreme', 'RSI\n≥70', 'Überkauft · RSI ≥ 70', rsi.overbought.map((r) => ({ c: r.c, val: `RSI ${Math.round(r.rsi)}` }))),
    col('s200_hi', 'extreme', 'S200\nhoch', `Weit über der SMA200 · ab ${pct(S200_HIGH)} (überdehnt)`,
      s200.filter((r) => r.dist >= S200_HIGH).sort((a, b) => b.dist - a.dist).map((r) => ({ c: r.c, val: pct(r.dist) }))),
    col('s200_lo', 'extreme', 'S200\ntief', `Weit unter der SMA200 · ab ${pct(S200_LOW)} (abgestraft)`,
      s200.filter((r) => r.dist <= S200_LOW).sort((a, b) => a.dist - b.dist).map((r) => ({ c: r.c, val: pct(r.dist) }))),
  ];
}

/* ── Färbung der Treemap ──────────────────────────────────────────────────── */

/* `mid` = neutraler Wert, `cap` = Abstand zu `mid` mit voller Sättigung. Bei `perf`
 * kommt `cap` aus dem gewählten Horizont. */
export const COLOR_MODES = [
  { key: 'perf',   label: 'Perf.',  title: 'Performance im gewählten Horizont', mid: 0,  fmt: (v) => pct(v, 1) },
  { key: 'dscore', label: 'ΔScore', title: 'Veränderung von „Score alt“ gegen Vortag',    mid: 0,  cap: 8,  fmt: (v) => `Δ ${sgn(v, Number.isInteger(v) ? 0 : 1)}` },
  { key: 'rsi',    label: 'RSI',    title: 'RSI (14) · neutral bei 50',          mid: 50, cap: 25, fmt: (v) => `RSI ${Math.round(v)}` },
  { key: 's200',   label: 'SMA200', title: 'Abstand des Kurses zur SMA200',     mid: 0,  cap: 30, fmt: (v) => pct(v) },
  { key: 'bias',   label: 'Bias',   title: 'Bias −100 … +100',                  mid: 0,  cap: 60, fmt: (v) => `Bias ${sgn(v)}` },
];

/** Kennzahl je Titel für eine Färbung (ohne `perf` – die kommt aus dem Horizont). */
export function metricFn(mode, cands) {
  if (mode === 'rsi') return (c) => c?.tv_data?.rsi ?? null;
  if (mode === 's200') return (c) => sma200DistPct(c?.tv_data);
  if (mode === 'bias') return (c) => computeBias(c?.tv_data)?.score ?? null;
  if (mode === 'dscore') {
    const mv = scoreMovers(cands);
    const map = new Map();
    for (const r of mv.leaders) if (r.dOverall != null) map.set(r.c, r.dOverall);
    return (c) => map.get(c) ?? null;
  }
  return null;
}
