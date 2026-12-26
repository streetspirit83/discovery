/**
 * „Score“ (bis 25.12.2026 „Score neu“, Schlüssel score_neu) und „Substanz“ (seit 24.12.2026) — reine Logik, kein DOM. Zwei getrennte Urteile, bewusst kein Mischwert:
 *
 *   Score neu (Trade, bis etwa 3 Monate), 0–100 = 75 % Momentum + 25 % Zahlen
 *     Momentum: Kursplus über 12 und 6 Monate ohne den letzten Monat ÷ ATRP, Rang gegen die Region (USA oder Europa)
 *     Zahlen:   Gewinn- und Umsatzwachstum des Quartals, Beschleunigung des Umsatzes. Ohne Zahlen zählt nur Momentum.
 *   Substanz (Anlage, 2 bis 3 Jahre), 0–100 = Firma und Preis zu gleichen Teilen
 *     Firma: ROIC · FCF ÷ Bilanzsumme · Aktienrückkäufe (Verwässerung zählt negativ)
 *     Preis: FCF-, Gewinn- und Umsatzrendite
 *     Finanzwerte: kein Wert, die Kennzahlen passen dort nicht.
 *
 * Kurze Historie (`proxy: true`, seit 25.12.2026, docs/IPO_PROXIES.md): Momentum aus dem längsten vorhandenen Zeitraum gegen eine eigene
 * Tabelle, zur Mitte (50) gezogen, je weniger er über den vollen Wert aussagt (`MOM_PROXY`). Substanz: fehlt der Wert aus den letzten
 * vier Quartalen, rechnen Jahreszahlen (Aktienrückkäufe zählen dann nicht, der Börsengang verzerrt sie).
 *
 * Alle Teile sind Ränge gegen feste Vergleichstabellen (`score-ref.js`), nicht gegen die eigene Liste.
 * Der alte Score (`tv-overall-score.js`), Rotation und Rankings nutzen dieses Modul nicht.
 */
import { perfSpan } from './short-history.js?v=20261225c';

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

/* Ersatz je Kurshistorie: Tabelle, Feld, Anteil des Rangs, der zählt. 0,85 und 0,5 = gemessene Rangkorrelation mit dem vollen Wert;
   unter 3 Monaten liegt sie bei 0, dort bleibt nur ein kleiner Rest (0,25). */
const MOM_PROXY = {
  '6-12M': { grid: 'mom6', field: 'perf_6m', exMonth: true, k: 0.85, label: '6 Monate' },
  '3-6M':  { grid: 'mom3', field: 'perf_3m', exMonth: true, k: 0.5, label: '3 Monate' },
  '1-3M':  { grid: 'mom1', field: 'perf_all', exMonth: false, k: 0.25, label: 'seit Handelsbeginn' },
  '<1M':   { grid: 'mom1', field: 'perf_all', exMonth: false, k: 0.25, label: 'seit Handelsbeginn' },
};
/** Rohwert eines kürzeren Zeitraums ÷ Schwankung; `exMonth` lässt den letzten Monat weg. */
export function momentumShortRaw(tv, field, exMonth) {
  const p = num(tv?.[field]), m = num(tv?.perf_1m), a = num(tv?.atrp) > 0 ? tv.atrp : num(tv?.volatility_m);
  if (p == null || !(a > 0) || (exMonth && (m == null || m <= -100))) return null;
  return (exMonth ? ((1 + p / 100) / (1 + m / 100) - 1) * 100 : p) / a;
}
function momentumProxy(tv, ref, region) {
  const q = MOM_PROXY[perfSpan(tv)];
  if (!q || !(num(tv.ema10) > 0 || num(tv.sma20) > 0 || num(tv.atrp) > 0)) return null;
  const r = rankIn(ref[q.grid]?.[region], momentumShortRaw(tv, q.field, q.exMonth));
  return r == null ? null : { m: 50 + (r - 50) * q.k, label: q.label, k: q.k };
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

/** Fehlende Werte aus dem letzten Geschäftsjahr; Umsatz und Börsenwert liefert TradingView in derselben Währung. */
export function substanzFy(tv, x = substanzInputs(tv)) {
  const rev = num(tv?.total_revenue_fy), cap = num(tv?.market_cap), fcf = num(tv?.free_cash_flow_fy), ni = num(tv?.net_income_fy), assets = num(tv?.total_assets_fq);
  const per = (v) => (v != null && cap > 0 ? (v / cap) * 100 : null);
  return { roic: x.roic ?? num(tv?.return_on_invested_capital_fy), fcf_bilanz: x.fcf_bilanz ?? (fcf != null && assets > 0 ? fcf / assets : null), rueckkauf: null,
    fcf_rendite: x.fcf_rendite ?? per(fcf), gewinn_rendite: x.gewinn_rendite ?? per(ni), umsatz_rendite: x.umsatz_rendite ?? (rev != null && cap > 0 ? rev / cap : null) };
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
  let m = rankIn(ref.mom[region], momentumRaw(tv)), px = null;
  if (m == null) { px = momentumProxy(tv, ref, region); m = px?.m ?? null; }
  if (m == null) return { total: null, why: 'unter 10 Handelstage Kurshistorie oder Kursdaten fehlen' };
  const zi = zahlenInputs(tv);
  const z = mean(Object.keys(zi).map((k) => rankIn(ref[k], zi[k])), 1);
  const total = Math.round(z == null ? m : (m * SCORE_NEU.momentum + z * SCORE_NEU.zahlen) / 100);
  return { total, momentum: Math.round(m), zahlen: z == null ? null : Math.round(z), region, level: levelOf(total), proxy: px != null,
    ...(px && { note: `Ersatzwert: Momentum nur aus ${px.label === 'seit Handelsbeginn' ? 'der Zeit seit Handelsbeginn' : px.label === '6 Monate' ? '6 Monaten' : '3 Monaten'}, zählt zu ${Math.round(px.k * 100)} %, Rest neutral` }) };
}

/** Substanz eines Kandidaten: { total, firma, preis, level } oder { total: null, why }. */
export function computeSubstanz(c, ref) {
  const tv = c?.tv_data;
  if (!tv) return { total: null, why: 'noch keine TradingView-Daten' };
  if (isFund(c)) return { total: null, why: 'nur für Aktien' };
  if (c.sector === 'Finance') return { total: null, why: 'Finanzwert, die Kennzahlen passen dort nicht' };
  if (!('total_assets_fq' in tv)) return { total: null, why: 'kommt mit der nächsten TradingView-Aktualisierung' };
  let x = substanzInputs(tv), proxy = false;
  const part = (keys) => mean(keys.map((k) => rankIn(ref[k], x[k])), 2);
  let firma = part(SUB_KEYS.firma), preis = part(SUB_KEYS.preis);
  if (firma == null || preis == null) {
    x = substanzFy(tv, x); proxy = true;
    firma = firma ?? part(SUB_KEYS.firma); preis = preis ?? part(SUB_KEYS.preis);
  }
  if (firma == null || preis == null) return { total: null, why: 'zu wenige Firmenzahlen' };
  const total = Math.round(rankIn(ref.substanz, (firma + preis) / 2));
  return { total, firma: Math.round(firma), preis: Math.round(preis), level: levelOf(total), proxy, ...(proxy && { note: 'Ersatzwert: Zahlen des letzten Geschäftsjahres statt der letzten vier Quartale' }) };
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
