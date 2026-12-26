/**
 * Monitor-Bericht – reine Logik ohne I/O.
 *
 *   buildReport(cands, stale, now) → Bericht als Objekt (= die JSON-Datei)
 *   renderHtml(report)             → lesbare Kurzfassung (Google Doc)
 *
 * Das Doc wird ausschliesslich aus dem JSON gerendert, damit beide Fassungen
 * nie auseinanderlaufen. ETFs sind bereits herausgefiltert, wenn die Titel
 * hier ankommen; eine Sektor-Übersicht gibt es bewusst nicht mehr — der Sektor
 * steht nur noch als Feld am Titel.
 */

import { computePriceClusters } from '../../ui/lib/price-cluster.js';
import { computeBias } from '../../ui/lib/tv-sentiment.js';
import { isAlertTriggered, alertSummary } from '../../ui/lib/alerts.js';
import {
  pulse, scoreMovers, momMovers, perfLeaders, macdFlips, rsiExtremes, smaCrosses, trends, liveOverallScore,
} from '../../ui/lib/dashboard-metrics.js';
import { trendRadar, trendScore } from '../../ui/lib/trend-radar.js';
import { computeUpsidePotential } from '../../ui/lib/tv-upside.js';
import { sma200DistPct, sma200Extremes } from '../../ui/lib/sma200-extremes.js';
import { usTradingDay, priceTiming } from '../../ui/lib/market-calendar.js';

export const SCHEMA = 'discovery-monitor-2.0';
const BRK = 0.005;          // Bruch erst 0,5 % jenseits des Levels (wie Watch Ranges)
const MOVERS = 10;          // Länge der Movers-Listen im JSON
const DOC_TOP = 8;          // Zeilen je Tabelle im Doc
const DOC_LIST = 6;         // Titel je Signalzeile im Doc
const MIN_REL_VOL = 1.5;    // Volumen-Mover: ab diesem Vielfachen des 10-Tage-Schnitts
const MIN_TURNOVER = 1e6;   // Ø-Tagesumsatz in Notierungswährung; darunter ist „hohes Volumen" Rauschen
const BIG_MOVE = 5;
const SMA200_X = 10;        // Länge der SMA200-Extremlisten (weiteste Abstände über/unter der Linie)         // |1D| ab dieser Schwelle gilt als Ausreisser
const TZ = 'Europe/Berlin';

/* ── Helfer ───────────────────────────────────────────────────────────────── */

const r2 = (v) => (v == null || !Number.isFinite(+v) ? null : Math.round(+v * 100) / 100);
const r1 = (v) => (v == null || !Number.isFinite(+v) ? null : Math.round(+v * 10) / 10);
const median = (a) => {
  const s = a.filter((v) => v != null && Number.isFinite(v)).sort((x, y) => x - y);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const nameOf = (c) => (c.name && c.name !== c.symbol ? c.name : c.symbol);
const isoDay = (d) => d.toLocaleDateString('sv-SE', { timeZone: TZ });

/* Handelstag der Schlusskurse – nach US-Ostküstenzeit, nicht nach Berliner Datum:
   GitHub startet den Lauf oft Stunden verspätet (nach Mitternacht in Berlin).
   Vor 9:30 Uhr New York gelten noch die Kurse des letzten Handelstags; Wochenenden
   und NYSE-Feiertage (Thanksgiving …) zählen nicht (ui/lib/market-calendar.js). */
export function tradingDay(now = new Date()) {
  return usTradingDay(now);
}
const weekday = (d) => d.toLocaleDateString('de-DE', { weekday: 'short', timeZone: TZ });

/* Kurzreferenz auf einen Titel – in jeder Signal-Liste gleich aufgebaut. */
/* eye: mit dem Augen-Knopf als aktiv beobachtet markiert – nur gesetzt, wenn wahr (spart Platz). */
const eyeOf = (c) => (c._bucket === 'watch' && c.watch_flag ? { eye: true } : {});
export const stockRef = (c) => ({ symbol: c.symbol, exchange: c.exchange ?? null, name: nameOf(c), sector: c.sector ?? null, bucket: c._bucket, ...eyeOf(c) });
const ref = stockRef;
/* Schlanke Referenz für die Signal-Listen – Sektor und Bucket stehen in `stocks`. */
const sref = (c) => ({ symbol: c.symbol, exchange: c.exchange ?? null, name: nameOf(c), bucket: c._bucket, ...eyeOf(c) });

function rangeState(c) {
  const tv = c.tv_data ?? {};
  const p = tv.close;
  if (!(p > 0)) return null;
  const pc = computePriceClusters(tv, { lsHistory: c.ls_history ?? null, refPrice: tv.close_1m ?? p });
  const o = c.range_override ?? {};
  const sup = o.sup > 0 ? +o.sup : pc?.nearestSup?.mid ?? tv.price_52_week_low ?? null;
  const res = o.res > 0 ? +o.res : pc?.nearestRes?.mid ?? tv.price_52_week_high ?? null;
  if (res > 0 && p > res * (1 + BRK)) return { dir: 'up', level: r2(res), pct: r2((p / res - 1) * 100) };
  if (sup > 0 && p < sup * (1 - BRK)) return { dir: 'down', level: r2(sup), pct: r2((p / sup - 1) * 100) };
  return null;
}

/* Abstand des Schlusskurses zur SMA200 in % (positiv = Kurs über der Linie). */
const sma200Dist = (t) => r1(sma200DistPct(t));

/* ── Bericht als Objekt ───────────────────────────────────────────────────── */

export const FIELD_GUIDE = {
  'trading_day': 'Handelstag der Schlusskurse (US-Börsentag nach New Yorker Zeit, ohne NYSE-Feiertage; europäische Werte vom selben Tag).',
  'price_timing': 'Stammen die Kurse sauber vom trading_day? us = "close" oder "intraday" (Lauf während des US-Handels), eu = "close" oder "next_day" (Europa handelte schon den Folgetag). ok == false: Tagesveränderungen und Schlusskurse sind für die betroffene Region nicht verlässlich.',
  'universe': 'Beobachtete Einzelaktien aus Watchlist (watch) und Archiv (archive), ohne ETFs. stale = Titel ohne frische Kurse (Vortageswerte). breadth.exchange_closed / stocks[].exchange_closed = Heimatbörse am Handelstag geschlossen (Feiertag): chg_1d = 0, nicht unter den Movers.',
  'eye': 'In allen Titel-Einträgen: eye == true heisst, der Titel ist in der App mit dem Augen-Knopf als aktiv beobachtet markiert („Watch“ im engeren Sinn). bucket "watch" allein heisst nur: liegt im Watch-Bucket.',
  'breadth': 'Marktbreite der beobachteten Titel: Anzahl steigender/fallender Werte, Mediane der Kursveränderung, Anteil über SMA50/SMA200, Ø Qualitäts-Score 0–100.',
  'earnings_next_7d': 'Angekündigte Quartalszahlen in den nächsten 7 Tagen (Datum laut TradingView; Uhrzeit vor/nach Börse ist nicht bekannt).',
  'movers_1d': 'Grösste Tagesgewinner (top) und -verlierer (flop) nach Kursveränderung zum Vortagesschluss in %.',
  'movers_volume': 'Titel mit dem höchsten Handelsvolumen im Verhältnis zum 10-Tage-Schnitt. rel_vol = Vielfaches (2,5 = das 2,5-Fache), ab 1,5, nur mit mindestens 1 Mio. Ø-Tagesumsatz. earnings = Zahlen am Tag oder Vortag. Nur TradingView-Hauptbörse, bei deutschen Titeln also Xetra.',
  'movers_1w': 'Dasselbe auf Wochensicht (Performance 1 Woche in %).',
  'signals': 'Technische Ereignisse des Tages. range_*: Kurs über Widerstand bzw. unter Unterstützung (level in Notierungswährung, pct = Abstand). macd_*: MACD-Histogramm wechselt das Vorzeichen. sma_cross_*: Kurs- oder Linienkreuzung der gleitenden Durchschnitte. rsi_*: RSI ≤ 30 bzw. ≥ 70. score_*/momentum_*: Veränderung der Scores (0–100) zum Vortag. trend_radar: Titel, die gerade einen Aufwärtstrend ausbilden (fresh = heute frisch gedreht). clean/broken_trends: 1W, 1M und 3M alle positiv bzw. alle negativ. bias_*: gerichtetes Trend-Bias −100…+100, ab ±50. sma200_far_above/sma200_far_below: die je 10 Titel mit dem grössten Abstand des Schlusskurses über bzw. unter der SMA200 (dist_sma200_pct in %) – weit darüber = überdehnt, Rücksetzer-Risiko; weit darunter = stark abgestraft, Trend gebrochen oder Gegenbewegung möglich. alerts: vom Nutzer gesetzte, heute ausgelöste Kursalarme.',
  'indices': 'Leitindizes, Zinsen, Rohstoffe und Währungen (benchmarks) sowie US-Branchenindizes (sectors, absteigend nach Tagesveränderung). chg_1d/perf_* in %; bei Renditen (US10Y) ist value die Rendite in % und chg_abs die Veränderung in Prozentpunkten.',
  'analyst': 'Analysten. actions: neue Rating- und Kursziel-Meldungen seit dem letzten Lauf, nur für Augen-Titel und Tages-Movers, wichtigste zuerst (dir up/down, rating = Einstufung, target = Kursziel, after_earnings = Nachlauf bis 2 Tage nach den letzten Zahlen, meist wenig neue Information; chg_1d = Kursreaktion des Handelstags). clusters: mindestens 3 Häuser in dieselbe Richtung binnen days Tagen, ohne Kursziel-Nachlauf. consensus_shifts: Veränderung der Empfehlungsverteilung zum Vortag für alle Titel; mark 1 (Strong Buy) bis 3 (Strong Sell), d_mark < 0 = besser. Quelle TradingView (dpa-AFX, Dow Jones). Nicht jede Meldung erscheint dort.',
  'sec_filings': 'SEC-Pflichtmeldungen (8-K, bei ausländischen Emittenten 6-K) der US-Titel aus Watchlist und Depot seit since (ISO-Datum), Quelle SEC EDGAR. items = 8-K-Nummern (2.02 Geschäftszahlen, 1.01 wesentlicher Vertrag, 5.02 Wechsel im Vorstand, 2.05 Restrukturierung, 4.02 Abschlüsse nicht verlässlich …), label = deutsche Kurzfassung, tone neg = Warnzeichen, key = wichtig, url = Originaldokument. eye/star wie in stocks. available false = Abruf fehlgeschlagen.',
  'headlines': 'Automatisch erzeugte, rein datenbasierte Kernsätze – ohne Nachrichtenbezug.',
  'watch_setups': 'Nur vollständige Fassung: Ausgangslage je aktiv beobachtetem Watchlist-Titel (Augen-Markierung, in stocks eye == true) für den Wochenausblick. dist_sma200_pct = Abstand des Kurses zur SMA200 in %, res/sup = nächste Widerstands-/Unterstützungszone (Preis-Cluster, Notierungswährung), res_dist_pct/sup_dist_pct = Abstand vom Kurs in % (positiv = Marke liegt über dem Kurs, negativ = darunter), res_strength = Gewicht der Zone, high_52w_dist_pct = Abstand zum 52-Wochen-Hoch in % (0 = am Hoch, +10 = Hoch liegt 10 % über dem Kurs), upside_pct/downside_pct = statistisch-strukturelle Spanne für etwa einen Monat (Volatilität, Drift, nächste Marke), pt_upside_pct = Abstand zum Analysten-Kursziel, trend = Trend-Radar 0–100 (trend_fresh = heute gedreht), signals = Signal-Listen, in denen der Titel heute steht.',
  'stocks': 'Alle Titel mit Kennzahlen. chg_1d/perf_* in %, close in currency, rsi 0–100, dist_sma200_pct = Abstand des Schlusskurses zur SMA200 in % (positiv = darüber), score = Qualitäts-Score 0–100 (d_score = Veränderung zum Vortag), bias −100…+100, pt_avg = Analysten-Kursziel Ø, earnings_next = nächster Zahlentermin (ISO-Datum), eye = in der App mit dem Augen-Knopf als aktiv beobachtet markiert.',
};

/* Indexzeilen aus fetchIndexRows (ui/lib/tv-indices.js) → schlanke Einträge. */
const idx = (r) => ({
  code: r.code, name: r.label ?? r.name,
  value: r.value != null && Math.abs(r.value) < 10 ? Math.round(r.value * 1e4) / 1e4 : r2(r.value), chg_1d: r2(r.change),
  chg_abs: r.chg_abs != null ? r2(r.chg_abs) : undefined,
  perf_1w: r2(r.perf_w), perf_1m: r2(r.perf_1m),
});

export function buildIndices(benchRows = [], sectorRows = []) {
  return {
    benchmarks: benchRows.filter((r) => r.ok).map(idx),
    sectors: sectorRows.filter((r) => r.ok && r.change != null).map(idx).sort((a, b) => b.chg_1d - a.chg_1d),
  };
}

export function buildReport(cands, stale, now = new Date(), indices = null) {
  const tvd = cands.filter((c) => c.tv_data);
  /* Börsenfeiertag (seit 26.12.2026): Liegt der letzte Kurs eines Titels vor dem Handelstag (`bar_day` aus `time_business_day`), war seine Börse
     zu. TradingView meldet dann weiter die Tagesveränderung des Vortags; sie zählt hier als 0 und der Titel nicht als Mover. Am 24.12.2026 trugen
     so 89 Europa-Titel die Bewegung vom 23.12. doppelt in Breite und Tagesgewinnern. */
  const td = tradingDay(now);
  const closed = (c) => !!c.tv_data?.bar_day && c.tv_data.bar_day < td;
  const tv = (c, k) => (k === 'change_1d' && closed(c) && c.tv_data?.change_1d != null ? 0 : c.tv_data?.[k] ?? null);

  /* Marktbreite */
  const chg = tvd.map((c) => tv(c, 'change_1d')).filter((v) => v != null);
  const share = (f) => {
    const r = tvd.filter((c) => tv(c, 'close') != null && tv(c, f) != null);
    return r.length ? Math.round(r.filter((c) => c.tv_data.close > c.tv_data[f]).length / r.length * 100) : null;
  };
  const pu = pulse(cands);
  const breadth = {
    advancers: chg.filter((v) => v > 0).length,
    decliners: chg.filter((v) => v < 0).length,
    unchanged: chg.filter((v) => v === 0).length,
    exchange_closed: tvd.filter(closed).length,
    median_chg_1d: r2(median(chg)),
    median_perf_1w: r2(median(tvd.map((c) => tv(c, 'perf_w')))),
    median_perf_1m: r2(median(tvd.map((c) => tv(c, 'perf_1m')))),
    above_sma50_pct: share('sma50'),
    above_sma200_pct: share('sma200'),
    big_moves: chg.filter((v) => Math.abs(v) >= BIG_MOVE).length,
    big_move_threshold_pct: BIG_MOVE,
    avg_score: pu.avg,
    score_up: pu.improved,
    score_down: pu.declined,
  };

  /* Movers */
  const byChg = tvd.filter((c) => tv(c, 'change_1d') != null && !closed(c));
  const mv = (c) => ({ ...ref(c), chg_1d: r2(tv(c, 'change_1d')), perf_1w: r2(tv(c, 'perf_w')), close: r2(tv(c, 'close')), currency: c.currency ?? null });
  const movers_1d = {
    top: byChg.filter((c) => tv(c, 'change_1d') > 0).sort((a, b) => tv(b, 'change_1d') - tv(a, 'change_1d')).slice(0, MOVERS).map(mv),
    flop: byChg.filter((c) => tv(c, 'change_1d') < 0).sort((a, b) => tv(a, 'change_1d') - tv(b, 'change_1d')).slice(0, MOVERS).map(mv),
  };
  /* Volumen: Vielfaches des 10-Tage-Schnitts statt absoluter Stückzahl, sonst stünden
     dort immer dieselben Grosswerte. `earnings`: Zahlen am Tag oder Vortag erklären es meist. */
  const volOf = (c) => {
    const v = tv(c, 'volume'), avg = tv(c, 'avg_vol_10d'), px = tv(c, 'close');
    return v > 0 && avg > 0 && px > 0 && avg * px >= MIN_TURNOVER ? v / avg : null;
  };
  const movers_volume = tvd.filter((c) => !closed(c)).map((c) => ({ c, rel: volOf(c) }))
    .filter((x) => x.rel >= MIN_REL_VOL)
    .sort((a, b) => b.rel - a.rel).slice(0, MOVERS)
    .map(({ c, rel }) => {
      const last = Number(tv(c, 'earnings_last_date'));
      const recent = last > 0 && (now.getTime() / 1000 - last) / 86400 <= 1.5;
      return { ...ref(c), rel_vol: r1(rel), chg_1d: r2(tv(c, 'change_1d')), perf_1w: r2(tv(c, 'perf_w')), ...(recent ? { earnings: true } : {}) };
    });

  const pl = perfLeaders(cands, '1W');
  const wk = (r) => ({ ...ref(r.c), perf_1w: r2(r.perf), perf_1m: r2(tv(r.c, 'perf_1m')) });
  const movers_1w = { top: pl.gainers.slice(0, MOVERS).map(wk), flop: pl.losers.slice(0, MOVERS).map(wk) };

  /* Earnings: ab heute bis +7 Tage */
  const nowS = now.getTime() / 1000;
  const startOfDay = nowS - 86400 / 2;
  const earnings_next_7d = cands
    .map((c) => ({ c, t: Number(tv(c, 'earnings_next_date')) }))
    .filter((x) => x.t > startOfDay && x.t <= nowS + 7 * 86400)
    .sort((a, b) => a.t - b.t)
    .map(({ c, t }) => {
      const d = new Date(t * 1000);
      return { date: isoDay(d), weekday: weekday(d), ...ref(c), chg_1d: r2(tv(c, 'change_1d')), perf_1w: r2(tv(c, 'perf_w')), perf_1m: r2(tv(c, 'perf_1m')), rsi: r1(tv(c, 'rsi')) };
    });

  /* Signale */
  const sm = scoreMovers(cands), mm = momMovers(cands);
  const mf = macdFlips(cands), rx = rsiExtremes(cands), sx = smaCrosses(cands), tr = trends(cands);
  const radar = trendRadar(cands);
  const ranges = cands.map((c) => ({ c, r: rangeState(c) })).filter((x) => x.r);
  const bias = tvd.map((c) => ({ c, b: computeBias(c.tv_data) })).filter((x) => x.b);
  const d200 = sma200Extremes(tvd, SMA200_X);
  const alerts = [];
  for (const c of cands) for (const a of c.alerts ?? []) {
    if (a.enabled === false) continue;
    try { if (isAlertTriggered(c, a)) alerts.push({ ...sref(c), alert: alertSummary(a) }); } catch { /* unvollständige Daten */ }
  }
  const signals = {
    range_breakout_up: ranges.filter((x) => x.r.dir === 'up').sort((a, b) => b.r.pct - a.r.pct).map((x) => ({ ...sref(x.c), level: x.r.level, pct: x.r.pct })),
    range_break_down: ranges.filter((x) => x.r.dir === 'down').sort((a, b) => a.r.pct - b.r.pct).map((x) => ({ ...sref(x.c), level: x.r.level, pct: x.r.pct })),
    macd_bullish: mf.bullish.map((r) => sref(r.c)),
    macd_bearish: mf.bearish.map((r) => sref(r.c)),
    sma_cross_bullish: sx.bullish.map((r) => ({ ...sref(r.c), cross: r.label })),
    sma_cross_bearish: sx.bearish.map((r) => ({ ...sref(r.c), cross: r.label })),
    rsi_oversold: rx.oversold.map((r) => ({ ...sref(r.c), rsi: r1(r.rsi) })),
    rsi_overbought: rx.overbought.map((r) => ({ ...sref(r.c), rsi: r1(r.rsi) })),
    score_up: sm.risers.map((r) => ({ ...sref(r.c), score: r.overall, delta: r.dOverall })),
    score_down: sm.fallers.map((r) => ({ ...sref(r.c), score: r.overall, delta: r.dOverall })),
    momentum_up: mm.risers.map((r) => ({ ...sref(r.c), momentum: r.mom, delta: r.dMom })),
    momentum_down: mm.fallers.map((r) => ({ ...sref(r.c), momentum: r.mom, delta: r.dMom })),
    trend_radar: radar.rising.map((r) => ({ ...sref(r.c), score: r.score, fresh: r.fresh })),
    clean_trends: tr.clean.map((r) => ({ ...sref(r.c), monthly_growth_pct: r2(r.ogrm) })),
    broken_trends: tr.broken.map((r) => ({ ...sref(r.c), monthly_growth_pct: r2(r.ogrm) })),
    bias_bullish: bias.filter((x) => x.b.score >= 50).sort((a, b) => b.b.score - a.b.score).map((x) => ({ ...sref(x.c), bias: Math.round(x.b.score) })),
    bias_bearish: bias.filter((x) => x.b.score <= -50).sort((a, b) => a.b.score - b.b.score).map((x) => ({ ...sref(x.c), bias: Math.round(x.b.score) })),
    sma200_far_above: d200.above.map((x) => ({ ...sref(x.c), dist_sma200_pct: r1(x.dist) })),
    sma200_far_below: d200.below.map((x) => ({ ...sref(x.c), dist_sma200_pct: r1(x.dist) })),
    alerts,
  };

  /* Alle Titel */
  const dScore = new Map([...sm.risers, ...sm.fallers].map((r) => [r.c, r.dOverall]));
  const biasOf = new Map(bias.map((x) => [x.c, Math.round(x.b.score)]));
  const stocks = cands.map((c) => {
    const e = Number(tv(c, 'earnings_next_date'));
    const close = tv(c, 'close');
    return {
      ...ref(c), exchange: c.exchange ?? null, currency: c.currency ?? null,
      close: r2(close), chg_1d: r2(tv(c, 'change_1d')), perf_1w: r2(tv(c, 'perf_w')),
      perf_1m: r2(tv(c, 'perf_1m')), perf_3m: r2(tv(c, 'perf_3m')), perf_6m: r2(tv(c, 'perf_6m')),
      rsi: r1(tv(c, 'rsi')),
      above_sma50: close != null && tv(c, 'sma50') != null ? close > c.tv_data.sma50 : null,
      above_sma200: close != null && tv(c, 'sma200') != null ? close > c.tv_data.sma200 : null,
      dist_sma200_pct: sma200Dist(c.tv_data),
      score: c.tv_data ? liveOverallScore(c.tv_data)?.total ?? null : null,
      d_score: dScore.get(c) ?? null,
      bias: biasOf.get(c) ?? null,
      pt_avg: r2(tv(c, 'pt_average')),
      market_cap: tv(c, 'market_cap'),
      earnings_next: e > 0 ? isoDay(new Date(e * 1000)) : null,
      stale: stale.includes(c),
      ...(closed(c) ? { exchange_closed: true } : {}),
    };
  }).sort((a, b) => (b.chg_1d ?? -Infinity) - (a.chg_1d ?? -Infinity));

  /* Ausgangslage je Watchlist-Titel – Grundlage für den KI-Wochenausblick
     (Breakout-Chance, Potenzial). Nur Daten, keine Bewertung. */
  const sigOf = new Map();
  for (const [k, arr] of Object.entries(signals)) for (const x of arr) {
    if (!sigOf.has(x.symbol)) sigOf.set(x.symbol, []);
    sigOf.get(x.symbol).push(x.cross ? `${k}:${x.cross}` : k);
  }
  // Nur die mit dem Augen-Knopf markierten Watch-Titel (watch_flag) – die aktiv beobachteten.
  const watch_setups = cands.filter((c) => c._bucket === 'watch' && c.watch_flag && c.tv_data).map((c) => {
    const t = c.tv_data, p = t.close;
    const pc = p > 0 ? computePriceClusters(t, { lsHistory: c.ls_history ?? null, refPrice: t.close_1m ?? p }) : null;
    const res = pc?.nearestRes, sup = pc?.nearestSup;
    const up = computeUpsidePotential(t);
    const ts = trendScore(c);
    const dist = (lvl) => (lvl > 0 && p > 0 ? r1((lvl / p - 1) * 100) : null);
    return {
      symbol: c.symbol, exchange: c.exchange ?? null, name: nameOf(c), sector: c.sector ?? null, currency: c.currency ?? null,
      close: r2(p), chg_1d: r2(tv(c, 'change_1d')), perf_1w: r2(t.perf_w), perf_1m: r2(t.perf_1m), perf_3m: r2(t.perf_3m),
      rsi: r1(t.rsi), score: liveOverallScore(t)?.total ?? null, d_score: dScore.get(c) ?? null, bias: biasOf.get(c) ?? null,
      trend: ts?.score ?? null, trend_fresh: ts?.fresh ?? false,
      above_sma50: p != null && t.sma50 != null ? p > t.sma50 : null,
      above_sma200: p != null && t.sma200 != null ? p > t.sma200 : null,
      dist_sma200_pct: sma200Dist(t),
      res: r2(res?.mid), res_dist_pct: dist(res?.mid), res_strength: res?.score != null ? r1(res.score) : null,
      sup: r2(sup?.mid), sup_dist_pct: dist(sup?.mid),
      high_52w_dist_pct: dist(t.price_52_week_high),
      upside_pct: r1(up?.upside), downside_pct: r1(up?.downside),
      pt_upside_pct: dist(t.pt_average),
      earnings_next: Number(t.earnings_next_date) > 0 ? isoDay(new Date(Number(t.earnings_next_date) * 1000)) : null,
      signals: sigOf.get(c.symbol) ?? [],
    };
  }).sort((a, b) => (b.trend ?? -1) - (a.trend ?? -1));

  const nW = cands.filter((c) => c._bucket === 'watch').length;
  const report = {
    schema: SCHEMA,
    generated_at: now.toISOString(),
    trading_day: tradingDay(now),
    price_timing: priceTiming(now, tradingDay(now)),
    timezone: TZ,
    source: 'Discovery Workspace – Watchlist + Archiv, Schlusskurse und Indikatoren von TradingView',
    field_guide: FIELD_GUIDE,
    universe: { n: cands.length, watch: nW, eye: cands.filter((c) => c._bucket === 'watch' && c.watch_flag).length, archive: cands.length - nW, stale: stale.map((c) => c.symbol) },
    breadth,
    indices: indices ?? { benchmarks: [], sectors: [] },
    headlines: [],
    earnings_next_7d,
    movers_1d,
    movers_volume,
    movers_1w,
    signals,
    stocks,
    watch_setups,
  };
  report.headlines = headlines(report);
  return report;
}

/* ── Textbausteine ────────────────────────────────────────────────────────── */

const fmtNum = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (v, d = 1) => {
  if (v == null || Number.isNaN(+v)) return '–';
  const r = +(+v).toFixed(d);
  return `${r >= 0 ? '+' : '−'}${fmtNum(Math.abs(r), d)} %`;
};
const who = (x) => `${x.name} (${x.symbol})`;
const names = (arr, n = 3) => {
  const s = arr.slice(0, n).map((x) => x.name);
  const rest = arr.length - s.length;
  if (rest > 0) return `${s.join(', ')} und ${rest} weitere`;
  return s.length > 1 ? `${s.slice(0, -1).join(', ')} und ${s.at(-1)}` : (s[0] ?? '');
};

export function headlines(rep) {
  const out = [];
  const b = rep.breadth, n = b.advancers + b.decliners + b.unchanged;

  const bm = new Map((rep.indices?.benchmarks ?? []).map((x) => [x.code, x]));
  const lead = ['SPX', 'IXIC', 'DAX', 'SOX'].map((k) => bm.get(k)).filter((x) => x?.chg_1d != null);
  if (lead.length) out.push(`Die Leitindizes: ${lead.map((x) => `${x.name} ${fmtPct(x.chg_1d)}`).join(', ')}.`);
  const sec = rep.indices?.sectors ?? [];
  if (sec.length >= 4) out.push(`Stärkste Branchen waren ${sec.slice(0, 2).map((x) => `${x.name} (${fmtPct(x.chg_1d)})`).join(' und ')}, am schwächsten ${sec.slice(-2).reverse().map((x) => `${x.name} (${fmtPct(x.chg_1d)})`).join(' und ')}.`);

  if (n) {
    const q = Math.round(b.advancers / n * 100);
    const lead = q >= 60 ? 'Freundlicher Handelstag für die beobachteten Werte'
      : q <= 40 ? 'Schwacher Handelstag für die beobachteten Werte'
      : 'Gemischtes Bild bei den beobachteten Werten';
    out.push(`${lead}: ${b.advancers} von ${n} Titeln (${q} %) schlossen im Plus, ${b.decliners} im Minus. Der Median lag bei ${fmtPct(b.median_chg_1d)}, auf Wochensicht bei ${fmtPct(b.median_perf_1w)}.`);
  }

  const [t1, ...tRest] = rep.movers_1d.top;
  if (t1) out.push(`Tagessieger war ${who(t1)} mit ${fmtPct(t1.chg_1d)}${tRest.length ? `, dahinter ${tRest.slice(0, 2).map((x) => `${x.name} (${fmtPct(x.chg_1d)})`).join(' und ')}` : ''}.`);
  const [f1, ...fRest] = rep.movers_1d.flop;
  if (f1) out.push(`Am anderen Ende verlor ${who(f1)} ${fmtNum(Math.abs(f1.chg_1d))} %${fRest.length ? `, ebenfalls deutlich schwächer: ${fRest.slice(0, 2).map((x) => `${x.name} (${fmtPct(x.chg_1d)})`).join(' und ')}` : ''}.`);
  if (b.big_moves) out.push(`${b.big_moves} ${b.big_moves === 1 ? 'Titel bewegte' : 'Titel bewegten'} sich um mehr als ±${b.big_move_threshold_pct} % – hier lohnt der Blick in die Nachrichtenlage.`);

  const w1 = rep.movers_1w.top[0], wl = rep.movers_1w.flop[0];
  if (w1 || wl) out.push(`Auf Wochensicht ${w1 ? `führt ${who(w1)} mit ${fmtPct(w1.perf_1w)}` : 'liegt kein Titel im Plus'}${wl ? `, Schlusslicht ist ${who(wl)} mit ${fmtPct(wl.perf_1w)}` : ''}.`);

  const e = rep.earnings_next_7d;
  out.push(e.length
    ? `In den kommenden sieben Tagen ${e.length === 1 ? 'legt ein Unternehmen' : `legen ${e.length} Unternehmen`} Zahlen vor: ${e.slice(0, 5).map((x) => `${x.name} (${x.weekday})`).join(', ')}${e.length > 5 ? ` und ${e.length - 5} weitere` : ''}.`
    : 'In den kommenden sieben Tagen sind keine Quartalszahlen der beobachteten Unternehmen angekündigt.');

  const s = rep.signals, tech = [];
  if (s.range_breakout_up.length) tech.push(`${s.range_breakout_up.length}× Ausbruch über den Widerstand (${names(s.range_breakout_up)})`);
  if (s.range_break_down.length) tech.push(`${s.range_break_down.length}× Bruch unter die Unterstützung (${names(s.range_break_down)})`);
  const golden = s.sma_cross_bullish.filter((x) => x.cross === 'Golden Cross'), death = s.sma_cross_bearish.filter((x) => x.cross === 'Death Cross');
  if (golden.length) tech.push(`Golden Cross bei ${names(golden)}`);
  if (death.length) tech.push(`Death Cross bei ${names(death)}`);
  if (tech.length) out.push(`Technisch auffällig: ${tech.join('; ')}.`);
  else out.push('Technisch ruhiger Tag: keine Ausbrüche aus den Handelsspannen.');

  const rsi = [];
  if (s.rsi_overbought.length) rsi.push(`überkauft (RSI ≥ 70): ${names(s.rsi_overbought)}`);
  if (s.rsi_oversold.length) rsi.push(`überverkauft (RSI ≤ 30): ${names(s.rsi_oversold)}`);
  if (rsi.length) { const t = rsi.join('; '); out.push(`${t[0].toUpperCase()}${t.slice(1)}.`); }

  const fa = s.sma200_far_above ?? [], fb = s.sma200_far_below ?? [];
  const dx = (arr) => arr.slice(0, 3).map((x) => `${x.name} (${fmtPct(x.dist_sma200_pct, 0)})`).join(', ');
  if (fa.length || fb.length) out.push(`Am weitesten von der 200-Tage-Linie entfernt: ${[fa.length && `darüber ${dx(fa)}`, fb.length && `darunter ${dx(fb)}`].filter(Boolean).join('; ')}.`);

  if (b.above_sma200_pct != null) {
    out.push(b.above_sma200_pct >= 60
      ? `Das Trendbild bleibt intakt: ${b.above_sma200_pct} % der Titel notieren über ihrer 200-Tage-Linie, ${b.above_sma50_pct ?? '–'} % über der 50-Tage-Linie.`
      : b.above_sma200_pct <= 40
        ? `Das Trendbild ist angeschlagen: nur ${b.above_sma200_pct} % der Titel notieren über ihrer 200-Tage-Linie, ${b.above_sma50_pct ?? '–'} % über der 50-Tage-Linie.`
        : `Das Trendbild ist durchwachsen: ${b.above_sma200_pct} % der Titel notieren über ihrer 200-Tage-Linie, ${b.above_sma50_pct ?? '–'} % über der 50-Tage-Linie.`);
  }
  return out;
}

/* ── Lesbare Kurzfassung (HTML → Google Doc) ──────────────────────────────── */

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const POS = '#1a7f37', NEG = '#cf222e', MUTED = '#6e7781', HEAD = '#f3f4f6';
const tone = (v, s) => (v == null || v === 0 ? esc(s) : `<span style="color:${v > 0 ? POS : NEG}">${esc(s)}</span>`);
const tPct = (v) => tone(v, fmtPct(v));
const title = (x) => `<b>${esc(x.name)}</b> <span style="color:${MUTED}">${esc(x.symbol)}${x.bucket === 'archive' ? ' · A' : ''}</span>`;
const short = (x) => `<b>${esc(x.symbol)}</b>${x.bucket === 'archive' ? '<sup>A</sup>' : ''}`;

function table(head, rows) {
  if (!rows.length) return `<p style="color:${MUTED}">–</p>`;
  const th = head.map((h, i) => `<th style="background:${HEAD};text-align:${i ? 'right' : 'left'}">${esc(h)}</th>`).join('');
  const tr = rows.map((r) => `<tr>${r.map((c, i) => `<td style="text-align:${i ? 'right' : 'left'}">${c}</td>`).join('')}</tr>`).join('');
  return `<table border="1" cellpadding="5" style="border-collapse:collapse;width:100%;border-color:#d0d7de"><tr>${th}</tr>${tr}</table>`;
}

const SIGNAL_ROWS = [
  ['range_breakout_up', 'Ausbruch über Widerstand', 'Kurs schliesst über der nächsten Widerstandszone – mögliches Anschlusspotenzial.', (x) => `${short(x)} ${tPct(x.pct)}`],
  ['range_break_down', 'Bruch unter Unterstützung', 'Kurs fällt unter die nächste Unterstützung – Vorsicht, Abwärtsdynamik möglich.', (x) => `${short(x)} ${tPct(x.pct)}`],
  ['trend_radar', 'Trend bildet sich aus', 'Aufwärtstrend nimmt Form an; „frisch" = heute gedreht.', (x) => `${short(x)} ${x.score}${x.fresh ? ' <i>frisch</i>' : ''}`],
  ['sma_cross_bullish', 'Kreuzung nach oben', 'Kurs oder kurze Linie kreuzt eine gleitende Durchschnittslinie aufwärts.', (x) => `${short(x)} ${esc(x.cross)}`],
  ['sma_cross_bearish', 'Kreuzung nach unten', 'Kurs oder kurze Linie fällt unter eine gleitende Durchschnittslinie.', (x) => `${short(x)} ${esc(x.cross)}`],
  ['macd_bullish', 'MACD dreht positiv', 'Momentum wechselt ins Positive.', (x) => short(x)],
  ['macd_bearish', 'MACD dreht negativ', 'Momentum wechselt ins Negative.', (x) => short(x)],
  ['rsi_overbought', 'Überkauft (RSI ≥ 70)', 'Stark gelaufen, Konsolidierung wahrscheinlicher.', (x) => `${short(x)} ${Math.round(x.rsi)}`],
  ['rsi_oversold', 'Überverkauft (RSI ≤ 30)', 'Stark abverkauft, technische Gegenbewegung möglich.', (x) => `${short(x)} ${Math.round(x.rsi)}`],
  ['sma200_far_above', 'Weit über SMA200', 'Grösster Abstand über der 200-Tage-Linie – überdehnt, Rücksetzer-Risiko.', (x) => `${short(x)} ${tPct(x.dist_sma200_pct)}`],
  ['sma200_far_below', 'Weit unter SMA200', 'Grösster Abstand unter der 200-Tage-Linie – Trend gebrochen, Gegenbewegung möglich.', (x) => `${short(x)} ${tPct(x.dist_sma200_pct)}`],
  ['score_up', 'Score verbessert', 'Qualitäts-Score (0–100) gegenüber Vortag gestiegen.', (x) => `${short(x)} ${tone(1, `+${x.delta}`)}`],
  ['score_down', 'Score verschlechtert', 'Qualitäts-Score gegenüber Vortag gefallen.', (x) => `${short(x)} ${tone(-1, `−${Math.abs(x.delta)}`)}`],
  ['clean_trends', 'Saubere Aufwärtstrends', '1 Woche, 1 Monat und 3 Monate im Plus.', (x) => short(x)],
  ['broken_trends', 'Gebrochene Trends', '1 Woche, 1 Monat und 3 Monate im Minus.', (x) => short(x)],
  ['alerts', 'Ausgelöste Alarme', 'Eigene Kursalarme, die heute gegriffen haben.', (x) => `${short(x)} ${esc(x.alert)}`],
];

function idxHtml(ix) {
  const bm = ix?.benchmarks ?? [], sec = ix?.sectors ?? [];
  if (!bm.length && !sec.length) return '';
  const val = (x) => (x.value == null ? '–' : esc(fmtNum(x.value, x.value >= 1000 ? 0 : 2)));
  const day = (x) => (x.chg_abs != null ? tone(x.chg_abs, `${x.chg_abs >= 0 ? '+' : '−'}${fmtNum(Math.abs(x.chg_abs * 100), 0)} Bp`) : tPct(x.chg_1d));
  const bmRows = bm.map((x) => [`<b>${esc(x.name)}</b>`, val(x), day(x), tPct(x.perf_1w), tPct(x.perf_1m)]);
  const secRows = [...sec.slice(0, 5), ...(sec.length > 10 ? sec.slice(-5) : sec.slice(5))]
    .map((x) => [`<b>${esc(x.name)}</b>`, tPct(x.chg_1d), tPct(x.perf_1w), tPct(x.perf_1m)]);
  return `<h2>Indizes</h2>
${table(['Index', 'Stand', 'Heute', '1 Woche', '1 Monat'], bmRows)}
${secRows.length ? `<h3>Branchen (stärkste und schwächste)</h3>
${table(['Branche', 'Heute', '1 Woche', '1 Monat'], secRows)}` : ''}`;
}

function analystHtml(a) {
  if (!a?.actions?.length) return '';
  const rows = a.actions.slice(0, DOC_TOP).map((x) => [
    title(x), tone(x.dir === 'up' ? 1 : x.dir === 'down' ? -1 : 0, esc(x.label)), esc(x.firm),
    esc([x.rating, x.target].filter(Boolean).join(' · ') || '–'), tPct(x.chg_1d),
  ]);
  return `<h2>Analysten</h2>\n${table(['Titel', 'Aktion', 'Haus', 'Einstufung · Ziel', 'Heute'], rows)}`;
}

function secHtml(sf) {
  if (!sf?.items?.length) return '';
  const rows = sf.items.slice(0, DOC_TOP).map((x) => [
    title(x), esc(x.date ?? ''),
    tone(x.tone === 'neg' ? -1 : x.tone === 'key' ? 1 : 0, x.label),
    `<a href="${esc(x.url)}">${esc(x.form)}</a>`,
  ]);
  return `<h2>Pflichtmeldungen (SEC)</h2>\n${table(['Titel', 'Datum', 'Inhalt', 'Form'], rows)}`;
}

/* Warnhinweis, wenn die Kurse nicht sauber vom Handelstag stammen. */
function timingHtml(t) {
  if (!t || t.ok) return '';
  const parts = [];
  if (t.us === 'intraday') parts.push('US-Kurse stammen aus dem laufenden Handel, nicht vom Schluss');
  if (t.eu === 'next_day') parts.push('Europa-Kurse stammen schon vom folgenden Handelstag');
  return `<p style="color:#b42318"><b>Achtung:</b> ${esc(parts.join('; '))}. Tagesveränderungen dieser Region sind nicht verlässlich.</p>`;
}

export function renderHtml(rep, { jsonName = 'Discovery Monitor.json' } = {}) {
  const day = new Date(rep.generated_at);
  const date = day.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: TZ });
  const time = day.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const u = rep.universe;

  const moverRows = (arr) => arr.slice(0, DOC_TOP).map((x) => [title(x), esc(x.sector ?? '–'), tPct(x.chg_1d), tPct(x.perf_1w)]);
  const weekRows = (arr) => arr.slice(0, DOC_TOP).map((x) => [title(x), esc(x.sector ?? '–'), tPct(x.perf_1w), tPct(x.perf_1m)]);
  const EARN_MAX = 30;
  const earnRows = rep.earnings_next_7d.slice(0, EARN_MAX).map((x) => [
    `${esc(x.weekday)} ${esc(x.date.slice(8, 10))}.${esc(x.date.slice(5, 7))}. · ${title(x)}`,
    esc(x.sector ?? '–'), tPct(x.perf_1w), tPct(x.perf_1m), x.rsi == null ? '–' : esc(Math.round(x.rsi)),
  ]);

  const sig = SIGNAL_ROWS
    .map(([k, label, hint, fmt]) => {
      const arr = rep.signals[k] ?? [];
      if (!arr.length) return null;
      const more = arr.length > DOC_LIST ? ` <span style="color:${MUTED}">+${arr.length - DOC_LIST}</span>` : '';
      return `<tr><td style="width:34%;vertical-align:top"><b>${esc(label)}</b><br><span style="color:${MUTED};font-size:9pt">${esc(hint)}</span></td><td style="vertical-align:top">${arr.slice(0, DOC_LIST).map(fmt).join(' · ')}${more}</td></tr>`;
    })
    .filter(Boolean);

  return `<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif">
<h1>Discovery Monitor</h1>
<p><b>${esc(date)}</b> · Stand ${esc(time)} Uhr · ${u.n} Aktien (${u.watch} Watchlist, ${u.archive} Archiv, A = Archiv)</p>
${timingHtml(rep.price_timing)}

<h2>Auf einen Blick</h2>
<ul>${rep.headlines.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>

${idxHtml(rep.indices)}

<h2>Tagesgewinner</h2>
${table(['Titel', 'Sektor', 'Heute', '1 Woche'], moverRows(rep.movers_1d.top))}

<h2>Tagesverlierer</h2>
${table(['Titel', 'Sektor', 'Heute', '1 Woche'], moverRows(rep.movers_1d.flop))}

${analystHtml(rep.analyst)}

${secHtml(rep.sec_filings)}

${rep.movers_volume?.length ? `<h2>Höchstes relatives Volumen</h2>
${table(['Titel', 'Volumen', 'Heute', '1 Woche'], rep.movers_volume.slice(0, DOC_TOP).map((x) => [title(x) + (x.earnings ? ' · Zahlen' : ''), `${esc(fmtNum(x.rel_vol))}×`, tPct(x.chg_1d), tPct(x.perf_1w)]))}` : ''}

<h2>Quartalszahlen in den nächsten 7 Tagen</h2>
${table(['Termin · Titel', 'Sektor', '1 Woche', '1 Monat', 'RSI'], earnRows)}
${rep.earnings_next_7d.length > EARN_MAX ? `<p style="color:${MUTED}">… und ${rep.earnings_next_7d.length - EARN_MAX} weitere Termine (vollständig im JSON).</p>` : ''}

<h2>Wochenbilanz</h2>
<h3>Stärkste Werte</h3>
${table(['Titel', 'Sektor', '1 Woche', '1 Monat'], weekRows(rep.movers_1w.top))}
<h3>Schwächste Werte</h3>
${table(['Titel', 'Sektor', '1 Woche', '1 Monat'], weekRows(rep.movers_1w.flop))}

<h2>Technische Signale</h2>
${sig.length ? `<table border="1" cellpadding="5" style="border-collapse:collapse;width:100%;border-color:#d0d7de">${sig.join('')}</table>` : `<p style="color:${MUTED}">Heute keine technischen Signale.</p>`}

<p style="color:${MUTED};font-size:9pt">${u.stale.length ? `Ohne frische Kurse (Vortageswerte verwendet): ${esc(u.stale.join(', '))}. ` : ''}Alle Werte sind Schlusskurse laut TradingView; die Kernsätze oben sind automatisch aus den Daten erzeugt und enthalten keine Nachrichten. Die vollständige, maschinenlesbare Fassung liegt als „${esc(jsonName)}" im selben Ordner.</p>
</body></html>`;
}

/* ── Kompakte Fassung für die tägliche KI-Auswertung ──────────────────────────
 * Bei mehreren hundert Titeln wäre das volle JSON ~400 KB (≈ 120k Tokens). Die
 * Tagesfassung kürzt jede Signal-Liste auf SLIM_LIST Einträge (die volle Länge
 * steht in `signal_counts`) und behält in `stocks` nur Titel, die irgendwo im
 * Bericht vorkommen. Die volle Fassung bleibt als eigene Datei erhalten. */
const SLIM_LIST = 8;

export function slimReport(rep) {
  const signals = {}, signal_counts = {};
  for (const [k, arr] of Object.entries(rep.signals)) {
    signal_counts[k] = arr.length;
    signals[k] = arr.slice(0, SLIM_LIST);
  }
  // Kennzahlen nur für die Titel, über die geschrieben wird: Tages-Movers und Ausreisser.
  const used = new Set([...rep.movers_1d.top, ...rep.movers_1d.flop].map((x) => x.symbol));
  for (const s of rep.stocks) if (s.chg_1d != null && Math.abs(s.chg_1d) >= rep.breadth.big_move_threshold_pct) used.add(s.symbol);
  return {
    ...rep,
    variant: 'compact',
    variant_note: `Kompakte Tagesfassung: Signal-Listen auf ${SLIM_LIST} Einträge gekürzt (volle Länge in signal_counts), earnings_next_7d ohne Kennzahlen, stocks nur für Tages-Movers und Ausreisser. Alles Weitere in der vollständigen Fassung.`,
    earnings_next_7d: rep.earnings_next_7d.map(({ date, weekday, symbol, exchange, name, bucket, eye }) => ({ date, weekday, symbol, exchange, name, bucket, ...(eye ? { eye } : {}) })),
    signals,
    signal_counts,
    stocks: rep.stocks.filter((s) => used.has(s.symbol)),
    watch_setups: undefined,          // nur in der vollständigen Fassung
  };
}
