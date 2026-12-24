/**
 * „Score neu“ und „Substanz“ (seit 24.12.2026) — reine Logik, kein DOM. Zwei getrennte Urteile, bewusst kein Mischwert:
 *
 *   Score neu (Trade, bis etwa 3 Monate), 0–100 = 75 % Momentum + 25 % Zahlen
 *     Momentum: Kursplus über 12 und 6 Monate ohne den letzten Monat ÷ ATRP, Rang gegen die Region (USA oder Europa)
 *     Zahlen:   Gewinn- und Umsatzwachstum des Quartals, Beschleunigung des Umsatzes. Ohne Zahlen zählt nur Momentum.
 *   Substanz (Anlage, 2 bis 3 Jahre), 0–100 = Firma und Preis zu gleichen Teilen
 *     Firma: ROIC · FCF ÷ Bilanzsumme · Aktienrückkäufe (Verwässerung zählt negativ)
 *     Preis: FCF-, Gewinn- und Umsatzrendite
 *     Finanzwerte: kein Wert, die Kennzahlen passen dort nicht.
 *
 * Alle Teile sind Ränge gegen feste Vergleichstabellen (`score-ref.js`), nicht gegen die eigene Liste.
 * Der alte Score (`tv-overall-score.js`), Rotation und Rankings nutzen dieses Modul nicht.
 */
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export const SCORE_NEU = { momentum: 75, zahlen: 25, strong: 67, weak: 33, warnScore: 70, warnSub: 20 };
const US = new Set(['NASDAQ', 'NYSE', 'AMEX', 'XNAS', 'XNGS', 'XNMS', 'XNCM', 'XNYS', 'XASE', 'ARCX', 'BATS']);
export const regionOf = (exchange) => (US.has(String(exchange ?? '').trim().toUpperCase()) ? 'US' : 'EU');

/** Momentum-Rohwert. null, wenn Werte fehlen oder der Titel kein volles Jahr notiert (dann ist Perf.Y = Perf.All). */
export function momentumRaw(tv) {
  const y = num(tv?.perf_y), h = num(tv?.perf_6m), m = num(tv?.perf_1m), a = num(tv?.atrp), all = num(tv?.perf_all);
  if (y == null || h == null || m == null || !(a > 0) || m <= -100) return null;
  if (all != null && Math.abs(all - y) < 0.01) return null;
  const f = (p) => (1 + p / 100) / (1 + m / 100) - 1;
  return (f(y) + f(h)) * 50 / a;
}

export function zahlenInputs(tv) {
  const rq = num(tv?.total_revenue_yoy_growth_fq), rt = num(tv?.total_revenue_yoy_growth_ttm);
  return { gewinn: num(tv?.net_income_yoy_growth_fq), umsatz: rq, beschleunigung: rq == null || rt == null ? null : rq - rt };
}

export const SUB_KEYS = { firma: ['roic', 'fcf_bilanz', 'rueckkauf'], preis: ['fcf_rendite', 'gewinn_rendite', 'umsatz_rendite'] };
export function substanzInputs(tv) {
  const fcf = num(tv?.free_cash_flow_ttm), assets = num(tv?.total_assets_fq), ps = num(tv?.price_revenue_ttm);
  const fm = num(tv?.free_cash_flow_margin_ttm), nm = num(tv?.net_margin_ttm);
  const s = ps > 0 ? 1 / ps : null;
  return {
    roic: num(tv?.return_on_invested_capital), fcf_bilanz: fcf != null && assets > 0 ? fcf / assets : null, rueckkauf: num(tv?.share_buyback_ratio_fy),
    fcf_rendite: s != null && fm != null ? s * fm : null, gewinn_rendite: s != null && nm != null ? s * nm : null, umsatz_rendite: s,
  };
}

/** Rang 0–100 eines Werts in einer Tabelle mit 101 aufsteigenden Stützstellen (linear dazwischen, Mitte bei Gleichstand). */
export function rankIn(grid, v) {
  if (v == null || !grid) return null;
  const n = grid.length - 1;
  if (v < grid[0]) return 0;
  if (v > grid[n]) return 100;
  let lo = 0; while (lo < n && grid[lo + 1] < v) lo++;
  if (grid[lo] === v || grid[lo + 1] === v) {
    const a = grid.indexOf(v), b = grid.lastIndexOf(v);
    return (a + b) / 2 / n * 100;
  }
  return (lo + (v - grid[lo]) / (grid[lo + 1] - grid[lo])) / n * 100;
}

const mean = (list, min) => { const v = list.filter((x) => x != null); return v.length >= min ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const levelOf = (v) => (v >= SCORE_NEU.strong ? 'stark' : v >= SCORE_NEU.weak ? 'mittel' : 'schwach');
const isFund = (c) => c?.tv_data?.instrument_type === 'fund';

/** Score neu eines Kandidaten: { total, momentum, zahlen, region, level } oder { total: null, why }. */
export function computeScoreNeu(c, ref) {
  const tv = c?.tv_data;
  if (!tv) return { total: null, why: 'noch keine TradingView-Daten' };
  if (isFund(c)) return { total: null, why: 'nur für Aktien' };
  if (!('perf_y' in tv)) return { total: null, why: 'kommt mit der nächsten TradingView-Aktualisierung' };
  const region = regionOf(c.exchange);
  const m = rankIn(ref.mom[region], momentumRaw(tv));
  if (m == null) return { total: null, why: 'kein volles Jahr Kurshistorie oder Kursdaten fehlen' };
  const zi = zahlenInputs(tv);
  const z = mean(Object.keys(zi).map((k) => rankIn(ref[k], zi[k])), 1);
  const total = Math.round(z == null ? m : (m * SCORE_NEU.momentum + z * SCORE_NEU.zahlen) / 100);
  return { total, momentum: Math.round(m), zahlen: z == null ? null : Math.round(z), region, level: levelOf(total) };
}

/** Substanz eines Kandidaten: { total, firma, preis, level } oder { total: null, why }. */
export function computeSubstanz(c, ref) {
  const tv = c?.tv_data;
  if (!tv) return { total: null, why: 'noch keine TradingView-Daten' };
  if (isFund(c)) return { total: null, why: 'nur für Aktien' };
  if (c.sector === 'Finance') return { total: null, why: 'Finanzwert, die Kennzahlen passen dort nicht' };
  if (!('total_assets_fq' in tv)) return { total: null, why: 'kommt mit der nächsten TradingView-Aktualisierung' };
  const x = substanzInputs(tv);
  const part = (keys) => mean(keys.map((k) => rankIn(ref[k], x[k])), 2);
  const firma = part(SUB_KEYS.firma), preis = part(SUB_KEYS.preis);
  if (firma == null || preis == null) return { total: null, why: 'zu wenige Firmenzahlen' };
  const total = Math.round(rankIn(ref.substanz, (firma + preis) / 2));
  return { total, firma: Math.round(firma), preis: Math.round(preis), level: levelOf(total) };
}

/** Übliche Positionsgröße nach Schwankung: Median-ATRP der Region ÷ ATRP des Titels, höchstens `SIZE_MAX`. */
export const SIZE_MAX = 1.5;
export function sizeFactorOf(c, ref) {
  const a = num(c?.tv_data?.atrp), region = regionOf(c?.exchange), usual = ref.atrp?.[region];
  if (!(a > 0) || !(usual > 0) || isFund(c)) return null;
  return { factor: Math.min(SIZE_MAX, usual / a), capped: usual / a > SIZE_MAX, usual, atrp: a, region };
}

/** Warnung: starker Score bei sehr schwacher Substanz (im Test fast doppelt so viele Verluste über 20 %). */
export const scoreWarn = (s, u) => s?.total != null && u?.total != null && s.total >= SCORE_NEU.warnScore && u.total <= SCORE_NEU.warnSub;
