/**
 * Sektor-Entwicklung eines Titels (seit 05.12.2026) — reine Logik, kein DOM, kein Netz.
 *
 * Hintergrund: Die Korrelationsanalyse vom 04.12.2026 zeigte den Sektor/Cluster als stärksten Einzeltreiber der
 * 3M-Kursentwicklung (der Halbleiter-/Speicherblock fiel gemeinsam um 15–50 %). Das Detail-Sheet zeigt deshalb, wie
 * eng ein Titel an seiner Branche hängt und ob er ihr voraus- oder hinterherläuft.
 *
 * Zwei Vergleichsgrößen:
 *   1. Peers aus dem eigenen Datenbestand (alle Buckets, Dubletten einmal): Median 1W/1M/3M/6M für Sub-Sektor und
 *      Sektor, dazu der Rang im Sub-Sektor nach 3M. Kostet nichts, gilt für US und Europa gleich.
 *   2. Ein US-Sektor-ETF als Branchen-Proxy (`sectorEtf`): Tageskurse über Yahoo, daraus Korrelation und Beta der
 *      Tagesrenditen (60 Handelstage), relative Stärke 1M/3M/6M und die Linie Aktie vs. ETF (6M, beide = 100).
 *      Für europäische Titel ist der US-ETF nur eine Näherung (andere Börse, Währung, Handelstage).
 */

import { median } from './market-scope.js?v=20261116d';

/* Perf-Felder aus tv_data (Prozent). */
export const SC_HORIZONS = [
  { key: 'perf_w',  label: '1W', bars: 5 },
  { key: 'perf_1m', label: '1M', bars: 21 },
  { key: 'perf_3m', label: '3M', bars: 63 },
  { key: 'perf_6m', label: '6M', bars: 126 },
];

/* TradingView-Sektor → SPDR-Sektor-ETF (Yahoo-Symbol). Sub-Sektoren mit eigenem ETF gehen vor (`SUB_ETF`). */
const SECTOR_ETF = {
  'Electronic Technology':   { sym: 'XLK',  label: 'Technology Select (XLK)' },
  'Technology Services':     { sym: 'XLK',  label: 'Technology Select (XLK)' },
  'Health Technology':       { sym: 'XLV',  label: 'Health Care Select (XLV)' },
  'Health Services':         { sym: 'XLV',  label: 'Health Care Select (XLV)' },
  'Finance':                 { sym: 'XLF',  label: 'Financial Select (XLF)' },
  'Consumer Non-Durables':   { sym: 'XLP',  label: 'Consumer Staples (XLP)' },
  'Consumer Durables':       { sym: 'XLY',  label: 'Consumer Discretionary (XLY)' },
  'Retail Trade':            { sym: 'XLY',  label: 'Consumer Discretionary (XLY)' },
  'Consumer Services':       { sym: 'XLY',  label: 'Consumer Discretionary (XLY)' },
  'Producer Manufacturing':  { sym: 'XLI',  label: 'Industrial Select (XLI)' },
  'Industrial Services':     { sym: 'XLI',  label: 'Industrial Select (XLI)' },
  'Commercial Services':     { sym: 'XLI',  label: 'Industrial Select (XLI)' },
  'Transportation':          { sym: 'XLI',  label: 'Industrial Select (XLI)' },
  'Distribution Services':   { sym: 'XLI',  label: 'Industrial Select (XLI)' },
  'Process Industries':      { sym: 'XLB',  label: 'Materials Select (XLB)' },
  'Non-Energy Minerals':     { sym: 'XLB',  label: 'Materials Select (XLB)' },
  'Energy Minerals':         { sym: 'XLE',  label: 'Energy Select (XLE)' },
  'Utilities':               { sym: 'XLU',  label: 'Utilities Select (XLU)' },
  'Communications':          { sym: 'XLC',  label: 'Communication Services (XLC)' },
};
const SUB_ETF = {
  'Semiconductors':                  { sym: 'SMH', label: 'VanEck Semiconductor (SMH)' },
  'Electronic Production Equipment': { sym: 'SMH', label: 'VanEck Semiconductor (SMH)' },
  'Biotechnology':                   { sym: 'IBB', label: 'iShares Biotechnology (IBB)' },
  'Packaged Software':               { sym: 'IGV', label: 'iShares Software (IGV)' },
  'Internet Software/Services':      { sym: 'IGV', label: 'iShares Software (IGV)' },
  'Medical Specialties':             { sym: 'IHI', label: 'iShares Medical Devices (IHI)' },
  'Aerospace & Defense':             { sym: 'ITA', label: 'iShares Aerospace & Defense (ITA)' },
  'Regional Banks':                  { sym: 'KRE', label: 'SPDR Regional Banking (KRE)' },
  'Precious Metals':                 { sym: 'GDX', label: 'VanEck Gold Miners (GDX)' },
  'Real Estate Investment Trusts':   { sym: 'XLRE', label: 'Real Estate Select (XLRE)' },
  'Food Distributors':               { sym: 'XLP', label: 'Consumer Staples (XLP)' },
  'Food Retail':                     { sym: 'XLP', label: 'Consumer Staples (XLP)' },
  'Medical Distributors':            { sym: 'XLV', label: 'Health Care Select (XLV)' },
};

/** Branchen-ETF zum Titel oder null (Miscellaneous, ETFs, ohne Sektor). */
export function sectorEtf(c) {
  return SUB_ETF[c?.sub_sector] ?? SECTOR_ETF[c?.sector] ?? null;
}

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const keyOf = (c) => `${String(c?.symbol ?? '').toUpperCase()}:${String(c?.exchange ?? '').toUpperCase()}`;

/**
 * Peer-Vergleich aus dem Datenbestand.
 * @returns {{ sub:{name,n,med:{}}, sec:{name,n,med:{}}, self:{}, rank:{pos,n}|null }}
 */
export function peerStats(c, universe) {
  const seen = new Set([keyOf(c)]);
  const sub = [], sec = [];
  for (const p of universe ?? []) {
    if (!p?.tv_data || !p.sector) continue;
    const k = keyOf(p);
    if (seen.has(k)) continue;
    seen.add(k);
    if (p.sector !== c.sector) continue;
    sec.push(p);
    if (c.sub_sector && p.sub_sector === c.sub_sector) sub.push(p);
  }
  const med = (arr) => Object.fromEntries(SC_HORIZONS.map((h) => [h.key, median(arr.map((p) => num(p.tv_data[h.key])))]));
  const self = Object.fromEntries(SC_HORIZONS.map((h) => [h.key, num(c.tv_data?.[h.key])]));
  let rank = null;
  if (sub.length && self.perf_3m != null) {
    const vals = sub.map((p) => num(p.tv_data.perf_3m)).filter((v) => v != null);
    rank = { pos: 1 + vals.filter((v) => v > self.perf_3m).length, n: vals.length + 1 };
  }
  return {
    sub: { name: c.sub_sector ?? null, n: sub.length, med: med(sub) },
    sec: { name: c.sector ?? null, n: sec.length, med: med(sec) },
    self, rank,
  };
}

/* Bars vereinheitlichen: gespeicherte swing_analysis.ohlc {date,c} und Yahoo-Bars {date,close}. */
const closeSeries = (bars) => (bars ?? [])
  .map((b) => ({ d: b.date, c: num(b.c ?? b.close) }))
  .filter((b) => b.d && b.c > 0);

function pearson(x, y) {
  const n = x.length;
  if (n < 10) return null;
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
  if (!sxx || !syy) return null;
  return { r: sxy / Math.sqrt(sxx * syy), beta: sxy / syy };
}

/**
 * Aktie gegen ETF über gemeinsame Handelstage.
 * @param stockBars  swing_analysis.ohlc
 * @param etfBars    Yahoo-Bars des ETF
 * @returns {{ days, corr60, beta60, corr120, rel:{perf_1m,…}, stockPerf:{}, etfPerf:{}, line:[{d,s,e}] }|null}
 */
export function etfRelation(stockBars, etfBars, window = 60) {
  const s = closeSeries(stockBars), e = closeSeries(etfBars);
  if (s.length < 30 || e.length < 30) return null;
  const em = new Map(e.map((b) => [b.d, b.c]));
  const joint = s.filter((b) => em.has(b.d)).map((b) => ({ d: b.d, s: b.c, e: em.get(b.d) }));
  if (joint.length < 30) return null;

  const rets = [];
  for (let i = 1; i < joint.length; i++) {
    rets.push({ s: joint[i].s / joint[i - 1].s - 1, e: joint[i].e / joint[i - 1].e - 1 });
  }
  const corrOver = (k) => {
    const r = rets.slice(-k);
    return pearson(r.map((x) => x.s), r.map((x) => x.e));
  };
  const c60 = corrOver(window), c120 = corrOver(120);

  const last = joint[joint.length - 1];
  const perfOver = (bars) => {
    const i = joint.length - 1 - bars;
    if (i < 0) return null;
    return { s: (last.s / joint[i].s - 1) * 100, e: (last.e / joint[i].e - 1) * 100 };
  };
  const stockPerf = {}, etfPerf = {}, rel = {};
  for (const h of SC_HORIZONS) {
    const p = perfOver(h.bars);
    stockPerf[h.key] = p?.s ?? null;
    etfPerf[h.key] = p?.e ?? null;
    rel[h.key] = p ? p.s - p.e : null;
  }
  const tail = joint.slice(-127);
  const b0 = tail[0];
  const line = tail.map((b) => ({ d: b.d, s: (b.s / b0.s) * 100, e: (b.e / b0.e) * 100 }));

  return {
    days: joint.length,
    corr60: c60?.r ?? null, beta60: c60?.beta ?? null, corr120: c120?.r ?? null,
    stockPerf, etfPerf, rel, line, asOf: last.d,
  };
}

/** Kurzurteil aus Korrelation und relativer Stärke (3M). */
export function sectorVerdict(rel, peers) {
  const r = rel?.corr60;
  const rs3 = rel?.rel?.perf_3m ?? (peers?.self?.perf_3m != null && peers?.sub?.med?.perf_3m != null
    ? peers.self.perf_3m - peers.sub.med.perf_3m : null);
  const tie = r == null ? null : r >= 0.6 ? 'eng' : r >= 0.3 ? 'mittel' : 'lose';
  const lead = rs3 == null ? null : rs3 >= 5 ? 'stärker' : rs3 <= -5 ? 'schwächer' : 'im Gleichschritt';
  return { tie, lead, rs3 };
}
