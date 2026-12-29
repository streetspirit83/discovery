import { enrichCandidate } from '../lib/claude-api.js';
import { loadCharts } from '../lib/lwc-loader.js?v=20261107b';
import { flagHtml } from '../lib/isin-country.js?v=20261226n';
import {
  scoreRingSVG, priceBandHorizontalSVG, priceLevelsTable,
  perfBarsHTML, rangeBandsHTML, bollingerGaugeHTML,
} from '../lib/price-viz.js?v=20261225d';
import { moveOdds, oddsText } from '../lib/move-odds.js?v=20261225d';
import { newScores, sizeFactor, NEW_SCORE_CLASS } from '../lib/new-scores.js?v=20261225d';
import { icons } from '../lib/icons.js?v=20261103f';
import { colorTagOf } from '../lib/color-tags.js?v=20261206h';
import { tvChartUrl } from '../lib/link-builder.js?v=20260819m';
import { computePriceClusters } from '../lib/price-cluster.js?v=20260807a';
import { detectBottomSignal, detectBreakoutSetup, detectBreakdownRisk, MIN_SNAPSHOTS, MAX_SNAPSHOTS } from '../lib/ls-history-signals.js?v=20260807a';
import { classifyCluster, tradeTarget, breakoutEntry, exitLevels } from '../lib/trade-setup.js?v=20260807a';
import { EXCHANGE_CURRENCY } from '../lib/tv-enrichment.js?v=20261226b';
import { normalizeExchange } from '../lib/exchange-map.js';
import { swingLadderSVG, isUsTicker, detectPivots, yahooChartSymbol, SMA_PERIODS } from '../lib/tv-swings.js?v=20260818a';
import { computeBias, trendAge, biasLabel, biasRingSVG, BIAS_LEVELS } from '../lib/tv-sentiment.js?v=20260807a';
import { regimeStats, detectDivergence, WARMUP as BIAS_WARMUP } from '../lib/tv-bias-history.js?v=20260807a';
import { bollinger, supertrend, cci, smaSeries } from '../lib/chart-indicators.js?v=20260818a';
import { transcriptLlmText } from '../lib/company-profile.js?v=20261101b';
import { businessFocus } from '../lib/business-focus.js?v=20261222c';
import { ANALYST_ACTIONS, mergeNews } from '../lib/tv-news.js?v=20261226b';
import { filingLabel, filingTone } from '../lib/sec-filings.js?v=20261219a';
import { rangeInputs, rangeView } from '../lib/range-levels.js?v=20261104a';
import { armedLevels, rangeAlarmOn, levelAlarm } from '../lib/range-alarm.js?v=20261104b';
import { candidateQuoteEur } from '../lib/alerts.js?v=20261103h';
import { eurBasisFactor, barsUnitAdj } from '../lib/eur-basis.js?v=20261103h';
import { reverseDcf, growthLadder, impliedGrowthForValue, fairValue } from '../lib/tv-reverse-dcf.js?v=20260814o';
import { buildForecast, futureBusinessDays, probAtOrAbove, SIGMA_FROM_ATRP, DRIFT_DAMPING } from '../lib/tv-forecast.js?v=20260819a';
import { forecastScore } from '../lib/forecast-score.js?v=20261226k';
import { newsTone } from '../lib/news-tone.js?v=20261226k';
import { analystTargets, yahooExtra, yahooSymbol } from '../lib/analyst-targets.js?v=20260819g';
import { fmpErrorText } from '../lib/fmp-valuation.js?v=20260818a';
import { sma200Trend, SMA_DIR_GLYPH, SMA_DIR_LABEL, SIDE_BAND_PCT, MONTH_BARS } from '../lib/sma-trend.js?v=20260831a';
import { smaTrendScore, TREND_STATUS, SMA_TS } from '../lib/sma-trend-score.js?v=20261225o';
import { momentumEntry, ME, ME_LEVEL } from '../lib/momentum-entry.js?v=20261225c';
import { trendRisk, comboOf, TW, TW_LEVEL } from '../lib/trend-risk.js?v=20261225d';
import { shortNote, isShort, anchorOf, lineName } from '../lib/short-history.js?v=20261225c';
import { tradeRule, TR } from '../lib/trade-rules.js?v=20261229b';
import { FIT_WORD } from '../lib/market-fit.js?v=20261229b';
import { entryZones } from '../lib/entry-zones.js?v=20261225l';
import { entryChartSVG, zoneRange, zonePrice } from './entry-chart.js?v=20261225n';
import { marketRegime, regimeStale } from '../lib/market-regime.js?v=20261226h';
import { regionOf } from '../lib/score-neu.js?v=20261225d';
import { trendLight, trendLightSVG, trendLightText } from '../lib/trend-light.js?v=20261229c';
import { trend200, T200, T200_STATE } from '../lib/trend200.js?v=20261225c';
import { mcapScale, mcPos, MC_ZONES } from '../lib/mcap-scale.js?v=20261228i';
import { SC_HORIZONS, sectorVerdict } from '../lib/sector-context.js?v=20261220g';
import { deskBadge } from '../lib/sector-desk.js?v=20261221c';
// Lucide „minus“ für eine neutrale These (lokal, damit icons.js mit seinen vielen Importen unverändert bleibt).
const STANCE_FLAT = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
import { instrumentType, instrumentTypeSource, TYPE_LABEL } from '../lib/instrument-type.js?v=20260831a';
import { chatUrl } from '../lib/quick-take-prompt.js?v=20261204a';
import { headlineUrl, HEADLINE_TIP } from '../lib/headline-prompt.js?v=20261228g';
import { CLAUDE_LOGO, PERPLEXITY_LOGO, CHATGPT_LOGO } from '../lib/ai-logos.js?v=20261125b';
import { walkTrades, sortedTrades } from '../lib/portfolio-calc.js?v=20261226k';

const TV_LOGO  = new URL('../icons/tradingview.svg', import.meta.url).href; // lokal seit 13.12.2026 (die TV-Adresse liefert 403)
const ST_LOGO  = 'https://avatars.githubusercontent.com/u/30304?s=200&v=4';
const YH_LOGO  = 'https://s.yimg.com/os/creatr-uploaded-images/2021-04/05009f00-a857-11eb-bfd7-56b7773a2529';
// Offizielles Claude-Logo in Markenfarbe: wie die Logos oben kein Lucide-Glyph.

const TABS = [
  { key: 'performance', label: 'Perf.' },
  { key: 'trend',       label: 'Trend' },
  { key: 'forecast',    label: 'Prog.' },
  { key: 'trade',       label: 'Entry' },
  { key: 'fundamental', label: 'Fund.' },
  { key: 'news',        label: 'News' },
];

function formatDate(isoStr) {
  if (!isoStr) return '';
  return new Date(isoStr).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatMarketCap(mc) {
  if (mc == null) return '—';
  if (mc >= 1e12) return `${(mc / 1e12).toFixed(1)}T`;
  if (mc >= 1e9)  return `${(mc / 1e9).toFixed(1)}B`;
  if (mc >= 1e6)  return `${(mc / 1e6).toFixed(0)}M`;
  return mc.toLocaleString('de-DE');
}

const fmtNum = (v, dec = 2) => (v == null || Number.isNaN(v) ? '—'
  : Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
const fmtPct = (v, dec = 1) => (v == null || Number.isNaN(v) ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(dec)}%`);

// ── Display currency (native ↔ USD/EUR toggle) ────────────────────────────────

function nativeCur(c) { return EXCHANGE_CURRENCY[normalizeExchange(c.exchange)] ?? 'USD'; }

// Same resolution order as the table: live TV rate, then the manual setting.
function resolveFx() {
  const live = parseFloat(localStorage.getItem('discovery_fx_eurusd_live') ?? '');
  if (Number.isFinite(live) && live > 0) return live;
  const manual = parseFloat((localStorage.getItem('discovery_fx_eurusd') ?? '').replace(',', '.'));
  return Number.isFinite(manual) && manual > 0 ? manual : null;
}

// tv_data fields carrying absolute prices (percentages/ratios must NOT scale).
const PRICE_FIELDS = [
  'close', 'close_1m', 'open', 'atr',
  'sma20', 'sma50', 'sma100', 'sma200', 'ema10', 'ema20', 'ema50', 'ema100', 'ema200',
  'bb_upper', 'bb_lower', 'donch_ch20_lower_1m', 'donch_ch20_upper_1m', 'high_20d', 'low_20d',
  'pivot_r1', 'pivot_r2', 'pivot_r3', 'pivot_s1', 'pivot_s2', 'pivot_s3',
  'pivot_r1_1w', 'pivot_r2_1w', 'pivot_r3_1w', 'pivot_s1_1w', 'pivot_s2_1w', 'pivot_s3_1w',
  'pivot_demark_r1_1w', 'pivot_demark_s1_1w',
  'high_1m', 'low_1m', 'high_3m', 'low_3m', 'high_6m', 'low_6m',
  'price_52_week_high', 'price_52_week_low', 'high_all', 'low_all', 'high_52w',
  // Analysten-Kursziele — stehen in Instrumentenwährung, skalieren also mit.
  'pt_average', 'pt_high', 'pt_low', 'pt_median',
];

function convertTv(tv, factor) {
  if (!tv || factor === 1) return tv;
  const out = { ...tv };
  for (const f of PRICE_FIELDS) if (out[f] != null) out[f] = out[f] * factor;
  return out;
}

// Percent-unit fundamentals (already in %, e.g. 25.3 → "25.3%").
function pctVal(v) { return v == null ? '—' : `${v.toFixed(1)}%`; }
// Plain decimal ratios (e.g. debt/equity, EV/EBITDA).
function ratioVal(v) { return v == null ? '—' : v.toFixed(2); }
// Colour growth figures green/red.
function growthCls(v) { return v == null ? '' : v >= 0 ? 'tv-pos' : 'tv-neg'; }

function tvRatingClass(r) {
  if (r == null) return 'neutral';
  if (r > 0.5)  return 'strong-buy';
  if (r > 0.1)  return 'buy';
  if (r < -0.5) return 'strong-sell';
  if (r < -0.1) return 'sell';
  return 'neutral';
}

function tvRatingLabel(r) {
  if (r == null) return '—';
  if (r > 0.5)  return 'Strong Buy ↑↑';
  if (r > 0.1)  return 'Buy ↑';
  if (r < -0.5) return 'Strong Sell ↓↓';
  if (r < -0.1) return 'Sell ↓';
  return 'Neutral →';
}

/* ── Sub-header toolbar (icon-only links + quick actions) ─────────────────── */

function chipLink(href, inner, label, extraClass = '') {
  if (href) {
    return `<a href="${href}" class="link-chip ${extraClass}" target="_blank" rel="noopener"
      title="${label}" aria-label="${label}">${inner}</a>`;
  }
  return `<span class="link-chip link-chip--missing ${extraClass}" title="${label} – kein Link" aria-hidden="true">${inner}</span>`;
}

function chipBtn(id, inner, label, extraClass = '') {
  return `<button type="button" class="link-chip ${extraClass}" id="${id}"
    title="${label}" aria-label="${label}">${inner}</button>`;
}

// Currency toggle rendered inline next to the price in the Performance hero and
// the Trade head (class, not id — several instances live in the DOM at once).
function curToggle(disp, extraClass = '') {
  const tip = disp.canSwitch
    ? `Preisanzeige umschalten: ${disp.cur} → ${disp.cur === 'USD' ? 'EUR' : 'USD'}`
    : (disp.fx == null ? 'Kein EUR/USD-Kurs – in Einstellungen eintragen oder TV Daten laden' : `Währung ${disp.cur} (nur USD↔EUR umschaltbar)`);
  const cls = disp.canSwitch ? ((disp.alt ?? disp.factor !== 1) ? ' is-active' : '') : ' cur-toggle--off';
  const glyph = disp.cur === 'USD' ? '$' : disp.cur === 'EUR' ? '€' : disp.cur;
  return `<button type="button" class="cur-toggle${cls} ${extraClass}" title="${tip}" aria-label="${tip}">${glyph}</button>`;
}

function renderToolbar(c) {
  const links = c.links ?? {};
  const scUrl = c.symbol
    ? `https://www.stockconsultant.com/consultnow/basicplus.cgi?symbol=${encodeURIComponent(c.symbol)}`
    : null;
  const tfUrl = c.isin
    ? `https://aktie.traderfox.com/visualizations/${encodeURIComponent(c.isin)}`
    : null;
  // Single row: external links · edit · | · quick actions. All direct flex
  // children so they shrink to fit one line even on a narrow phone (§5).
  return `
    <div class="detail-linkbar" id="detail-links">
    <div class="detail-toolbar">
      ${chipLink(tvChartUrl(c) ?? links.tradingview, `<img src="${TV_LOGO}" alt="">`, 'TradingView-Chart', 'link-chip--tv')}
      ${chipLink(links.stocktwits,  `<img src="${ST_LOGO}" alt="">`, 'StockTwits',  'link-chip--st')}
      ${chipLink(links.yahoo,       `<img src="${YH_LOGO}" alt="">`, 'Yahoo Finance', 'link-chip--yahoo')}
      ${chipBtn('detail-prompt', icons.sparkles, 'KI-Research-Prompts', 'link-chip--prompt')}
      ${chipLink(chatUrl('claude', c, { currency: nativeCur(c) }), CLAUDE_LOGO, 'Ersteinschätzung in Claude', 'link-chip--ai')}
      ${chipLink(chatUrl('chatgpt', c, { currency: nativeCur(c) }), CHATGPT_LOGO, 'Ersteinschätzung in ChatGPT', 'link-chip--ai')}
      ${chipLink(chatUrl('perplexity', c, { currency: nativeCur(c) }), PERPLEXITY_LOGO, 'Ersteinschätzung in Perplexity', 'link-chip--ai')}
      ${chipLink(scUrl, icons.stethoscope, 'StockConsultant', 'link-chip--sc')}
      ${chipLink(tfUrl, icons.barChart2, 'TraderFox Visualisierung', 'link-chip--tf')}
      ${chipBtn('detail-edit-links', icons.pencil, 'Bearbeiten', 'link-chip--edit')}
    </div>
    <div class="detail-links-edit" id="detail-links-edit" hidden>
      <div class="link-url-fields">
        <div class="link-url-row">
          <label>TradingView URL</label>
          <input type="url" id="lf-tv" value="${links.tradingview ?? ''}" placeholder="https://www.tradingview.com/…">
        </div>
        <div class="link-url-row">
          <label>StockTwits URL</label>
          <input type="url" id="lf-st" value="${links.stocktwits ?? ''}" placeholder="https://stocktwits.com/…">
        </div>
        <div class="link-url-row">
          <label>Yahoo Finance URL</label>
          <input type="url" id="lf-yahoo" value="${links.yahoo ?? ''}" placeholder="https://finance.yahoo.com/…">
        </div>
        <div class="link-url-row link-url-row--wide">
          <label>Research-Prompt (leer = Vorlage)</label>
          <textarea id="lf-prompt" rows="4"
            placeholder="Eigener Prompt für diesen Titel – ersetzt die Vorlage beim Teleskop-Knopf">${(c.research_prompt ?? '').replace(/</g, '&lt;')}</textarea>
        </div>
        <div class="link-url-row">
          <label>Merkliste-Symbol (Fallback)</label>
          <input type="text" id="lf-merkliste" value="${c.merkliste_symbol ?? ''}" placeholder="z. B. RHM oder RHM.DE">
          <p class="detail-hint">Zusätzlicher Schlüssel für die Zuordnung zum Merkliste-Portfolio (Einstand &amp; P/L), falls Symbol oder Yahoo-Ticker dort anders heissen.</p>
        </div>
        <button class="btn btn-sm btn-secondary" id="detail-save-links">Speichern</button>
      </div>
      <h4 class="pv-subhead">Screener / Signal-Herkunft (${(c.sources ?? []).length})</h4>
      <div class="sources-list">
        ${(c.sources ?? []).map((s, i) => renderSource(s, i)).join('')}
      </div>
    </div>
    </div>
  `;
}

/* ── Trade levels (shared by hero panel, ticket and chart) ────────────────── */

// LS (EUR) → display-currency factor; null = unknown rate (skip LS values).
function lsDisplayFactor(disp) {
  return disp.cur === 'EUR' ? 1 : (disp.cur === 'USD' && disp.fx ? disp.fx : null);
}

// Beliebige Fremdwährung → Anzeigewährung. null = nicht umrechenbar; wir haben
// nur USD↔EUR als Kurs, alles andere bleibt nativ (siehe „LS = EUR" in CLAUDE.md).
function curDisplayFactor(disp, native) {
  const n = native ?? 'USD';
  if (disp.barsF != null && n !== 'USD' && n !== 'EUR') return disp.barsF;
  if (n === disp.cur) return 1;
  if (n === 'USD' && disp.cur === 'EUR' && disp.fx) return 1 / disp.fx;
  if (n === 'EUR' && disp.cur === 'USD' && disp.fx) return disp.fx;
  return null;
}

// Bar-Währung → Anzeigewährung. Die Bars kommen je nach Titel von TwelveData
// (USD) oder Yahoo (EUR/CHF/JPY/…), deshalb steht die Währung in der Analyse.
// Ältere, vor dem Yahoo-Umbau gespeicherte Analysen haben kein `currency` —
// die stammen zwangsläufig von TD und sind damit USD.
function barsDisplayFactor(disp, analysis) {
  return curDisplayFactor(disp, analysis?.currency);
}

// Levels aus Watch Ranges für den Kerzen-Chart; k rechnet sie in die Anzeigewährung um.
function chartRange(c, disp) {
  try {
    const { it, ov, lp, hist } = rangeInputs(c, disp.fx);
    const p = lp ?? it.p;
    if (!(p > 0)) return null;
    const k = it.conv ? lsDisplayFactor(disp) : (disp.cur === it.oc ? 1 : null);
    return k == null ? null : { v: rangeView(it, ov, { p }, hist), k };
  } catch (err) {
    console.warn('[range]', c.symbol, err.message);
    return null;
  }
}

function rangeAlarmBtn(c, disp) {
  const r = chartRange(c, disp);
  if (!r || !(r.v.sup > 0 || r.v.res > 0)) return '';
  const on = rangeAlarmOn(c), a = armedLevels(c);
  const lvl = (name, v) => (v ? `${name} ${fmtNum(v * r.k, 2)}` : '');
  const tip = !on ? 'Alarm auf Support und Resistance stellen'
    : a.sup || a.res ? `Alarm scharf: ${[lvl('Support', a.sup), lvl('Resistance', a.res)].filter(Boolean).join(' · ')}`
    : 'Alarm an, aber beide Levels sind bereits überschritten';
  return `<button class="btn btn-sm btn-secondary${on ? ' is-on' : ''}" id="chart-range-alarm" aria-pressed="${on}" title="${tip}" aria-label="${tip}">${icons.bell}Sup/Res</button>`;
}

// Which Performance-chart horizon can/should render: 10T LS-Intraday vs. 1J
// TD daily candles. `active` honours the requested horizon when available,
// else falls back to whatever data exists (null = neither → SVG fallback).
function resolveChartHorizon(c, disp, horizon) {
  const lw = typeof window !== 'undefined' && window.LightweightCharts;
  // LS-Chart schon ab 1 Snapshot-Tag ODER einer frischen Intraday-Serie —
  // vorher blieb der Chart leer, bis 2 Nacht-Snapshots existierten.
  const liveOk = Array.isArray(c.ls_quote?.series) && c.ls_quote.series.length > 1;
  const canLs = !!(lw && (liveOk || (Array.isArray(c.ls_history) && c.ls_history.length >= 1)));
  const canTd = !!(lw && Array.isArray(c.swing_analysis?.ohlc) && c.swing_analysis.ohlc.length >= 2 && barsDisplayFactor(disp, c.swing_analysis) != null);
  const active = (horizon === '1J' && canTd) ? '1J' : (canLs ? '10T' : (canTd ? '1J' : null));
  return { canLs, canTd, active };
}

// Day anchor time on the Lightweight time scale (15:00 within the day window —
// same offset the volume bars use, so trendlines line up with the daily bars).
const dayAnchorTime = (dateStr) => Date.parse(dateStr) / 1000 + 15 * 3600;

/**
 * Auto-trendlines from the 10-day LS snapshot history (TrendSpider-style, but on
 * our short window): find swing lows / highs (local extrema vs. immediate
 * neighbours), fit a line through the last two of each, and project it to the
 * final day. Support = lows, resistance = highs. Returns display-currency line
 * data (2 points each) or null when there aren't two swings to define a line.
 *
 * Honest scope: 10 trading days is a *micro*-trend, not a multi-month channel —
 * labelled as such in the chart. `field` picks day_low|day_high; `lsF` converts
 * the EUR snapshot prices to the active display currency.
 */
function autoTrendline(hist, field, lsF) {
  const rows = hist
    .filter((s) => s[field] != null && Number.isFinite(Date.parse(s.date)))
    .map((s) => ({ t: dayAnchorTime(s.date), v: s[field] * lsF }));
  if (rows.length < 3) return null;

  const low = field === 'day_low';
  const swings = [];
  for (let i = 1; i < rows.length - 1; i++) {
    const isSwing = low
      ? rows[i].v <= rows[i - 1].v && rows[i].v <= rows[i + 1].v
      : rows[i].v >= rows[i - 1].v && rows[i].v >= rows[i + 1].v;
    if (isSwing) swings.push(rows[i]);
  }
  // Fall back to the two window extremes if we can't find two interior swings.
  if (swings.length < 2) {
    const sorted = [...rows].sort((a, b) => (low ? a.v - b.v : b.v - a.v));
    const two = sorted.slice(0, 2).sort((a, b) => a.t - b.t);
    if (two.length < 2 || two[0].t === two[1].t) return null;
    swings.length = 0; swings.push(two[0], two[1]);
  }
  const A = swings[swings.length - 2], B = swings[swings.length - 1];
  if (A.t === B.t) return null;
  const slope = (B.v - A.v) / (B.t - A.t);
  const lastT = rows[rows.length - 1].t;
  // Straight segment through both swings, extended to the final day (unless the
  // last swing already is the final day).
  const end = lastT > B.t ? { time: lastT, value: A.v + slope * (lastT - A.t) } : { time: B.t, value: B.v };
  if (end.time <= A.t) return null;
  return [{ time: A.t, value: A.v }, end];
}

function tradeLevels(c, disp) {
  const tv = disp.tv;
  if (!tv) return null;
  const cl = classifyCluster(tv);
  const lsF = lsDisplayFactor(disp);
  const ex = exitLevels(tv, cl ?? undefined, c.ls_history, lsF);
  const kurs = (c.ls_quote?.price != null && lsF != null)
    ? c.ls_quote.price * lsF
    : (tv.close_1m ?? tv.close ?? null);
  const target = tradeTarget(tv, cl ?? undefined);
  const entryL = tv.pivot_r1_1w ?? tv.pivot_r1 ?? null;
  const stopL = ex?.primaryLong?.value ?? null;
  // R:R (long): chance per unit of risk — the one number a trader wants first.
  const rr = (target != null && entryL != null && stopL != null && entryL > stopL)
    ? (target - entryL) / (entryL - stopL) : null;
  return { cl, ex, kurs, target, entryL, stopL, rr, brk: breakoutEntry(tv), lsF };
}

/* Position aus dem Merkliste-Tagebuch (seit 01.12.2026, nur ★-Titel): Stück, Ø-Einstand, Wert und
   P/L zum LS-Kurs, realisierte Gewinne, die Trades. Alles EUR, nur gelesen – eingetragen wird in
   der Merkliste (Knopf öffnet dort das Bearbeiten-Fenster über #t=SYMBOL). */
const MK_URL = 'https://merkliste-app.netlify.app/';
function positionBlock(c) {
  if (c.mk_entry == null) return '';
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const eur = (v, d = 2) => (v == null || Number.isNaN(v) ? '—' : `${Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })} €`);
  const sgn = (v, d = 0, u = ' €') => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })}${u}`);
  const cls = (v) => (v == null ? '' : v >= 0 ? 'pos' : 'neg');
  const sh = c.mk_shares, entry = c.mk_entry, px = c.ls_quote?.price ?? null;
  const val = px != null && sh != null ? px * sh : null;
  const pl = px != null && sh != null ? (px - entry) * sh : null;
  const plPct = px != null && entry > 0 ? (px / entry - 1) * 100 : null;
  const trades = sortedTrades(c.mk_trades || []);
  const w = walkTrades(trades);
  const row = (lbl, v, d = '', dc = '') => `<div class="ticket__row"><span class="ticket__lbl">${lbl}</span><span class="ticket__val">${v}</span><span class="ticket__delta ${dc}">${d}</span></div>`;
  const list = trades.length ? `<table class="pos-trades"><thead><tr><th>Datum</th><th>Art</th><th>Kurs</th><th>Stück</th><th>P/L</th></tr></thead><tbody>${
    [...trades].reverse().map((tr) => {
      const s = tr.type === 'sell' ? w.sells.find((x) => x.tr === tr) : null;
      return `<tr><td>${e(tr.date ? new Date(tr.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—')}</td>
        <td class="${tr.type === 'sell' ? 'neg' : 'pos'}">${tr.type === 'sell' ? 'Verkauf' : 'Kauf'}</td>
        <td>${eur(tr.price)}</td><td>${tr.shares != null ? Number(tr.shares).toLocaleString('de-DE') : '—'}</td>
        <td class="${cls(s?.pl_abs)}">${s?.pl_abs != null ? sgn(s.pl_abs) : ''}</td></tr>`;
    }).join('')}</tbody></table>` : '<p class="pos-trades__empty">Keine Trades im Tagebuch hinterlegt.</p>';
  const link = `${MK_URL}#t=${encodeURIComponent(c.mk_symbol || c.merkliste_symbol || c.symbol || '')}`;
  return `<h4 class="pv-subhead pos-head">Position <span class="pos-head__src">aus der Merkliste</span>
      <button type="button" class="icon-btn pos-head__link" data-nachkauf title="Nachkauf-Rechner" aria-label="Nachkauf-Rechner öffnen">${icons.calculator}</button>
      <a class="icon-btn" href="${e(link)}" target="_blank" rel="noopener" title="In der Merkliste bearbeiten (Trades eintragen)" aria-label="In der Merkliste bearbeiten">${icons.externalLink}</a></h4>
    <div class="ticket">
      ${row('Stück', sh != null ? Number(sh).toLocaleString('de-DE') : '—')}
      ${row('Ø Einstand', eur(entry))}
      ${row('Wert', eur(val, 0), px != null ? 'LS' : 'kein LS-Kurs')}
      ${row('P/L offen', sgn(pl), plPct != null ? fmtPct(plPct) : '', cls(pl))}
      ${w.sells.length ? row('Realisiert', sgn(w.realized), `${w.sells.length} Verkäufe`, cls(w.realized)) : ''}
    </div>
    ${list}`;
}

// Merkliste-Einstand (EUR) in Display-Währung; null wenn nicht im Portfolio.
function mkEntryDisp(c, disp) {
  const lsF = lsDisplayFactor(disp);
  return (c.mk_entry != null && lsF != null) ? c.mk_entry * lsF : null;
}

function priceClustersDisp(c, disp) {
  const tv = disp.tv;
  if (!tv) return null;
  const bottom = detectBottomSignal(c.ls_history);
  const extraLevels = bottom?.isBottom && bottom.bottomPrice != null
    ? [{ price: bottom.bottomPrice, label: 'Bottom (LS)', family: 'ls', w: 3, lsPrice: true }]
    : [];
  const lsF = lsDisplayFactor(disp);
  const refPrice = (c.ls_quote?.price != null && lsF != null) ? c.ls_quote.price * lsF : null;
  return computePriceClusters(tv, { lsHistory: c.ls_history, extraLevels, refPrice, lsToNative: lsF });
}

/* ── Hero panel (Performance tab): price → S/R → target at a glance ───────── */

// Hero price row (Perf tab): current price + change + source, R:R and the €/$
// toggle. The level stations + volume chips moved to the Trade tab (heroLevels).
function heroPriceRow(c, disp, tl) {
  if (!tl || tl.kurs == null) return '';
  const sym = disp.cur === 'EUR' ? '€' : disp.cur === 'USD' ? '$' : disp.cur;
  const isLive = c.ls_quote?.price != null && tl.lsF != null;
  const chg = isLive ? c.ls_quote.change_pct : disp.tv?.change_1d;
  return `<div class="hero hero--pricerow">
    <div class="hero__price-row">
      <span class="hero__price">${fmtNum(tl.kurs)} ${sym}</span>
      <span class="hero__chg ${chg == null ? '' : chg >= 0 ? 'pos' : 'neg'}">${fmtPct(chg)}</span>
      <span class="hero__src">${isLive ? `LS live${c.ls_quote?.checked_at ? ` · ${formatDate(c.ls_quote.checked_at).slice(-5)}` : ''}` : 'TV Close'}</span>
      ${tl.rr != null ? `<span class="hero__rr" title="Chance-Risiko (Long): (Target − Entry) / (Entry − Stop)">R:R <b>${fmtNum(tl.rr, 1)}</b></span>` : ''}
      ${curToggle(disp, 'hero__cur')}
    </div>
  </div>`;
}

// Hero level stations (Trade tab): Stop/Support/Kurs/Resist/Target stat-blocks,
// proportional track, and the Vol Ø10d/Ø30d chips.
function volumeRow(c) {
  // Volume vs the 10d/30d averages (last snapshot day; LS history = EUR-venue volume).
  const lastSnap = Array.isArray(c.ls_history) && c.ls_history.length ? c.ls_history[c.ls_history.length - 1] : null;
  const v = lastSnap?.volume ?? null;
  const r10 = v != null && c.tv_data?.avg_vol_10d > 0 ? v / c.tv_data.avg_vol_10d * 100 : null;
  const r30 = v != null && c.tv_data?.average_volume_30d_calc > 0 ? v / c.tv_data.average_volume_30d_calc * 100 : null;
  const spike = (r10 != null && r10 >= 150) || (r30 != null && r30 >= 150);
  const volRow = (r10 != null || r30 != null)
    ? `<div class="hero__vol" title="Volumen des letzten Snapshot-Tags (${lastSnap?.date ?? ''}) vs. Ø-Volumen aus TV">
        <span class="hero__vol-lbl">Vol</span>
        ${r10 != null ? `<span class="hero__vol-chip ${r10 >= 150 ? 'is-spike' : ''}">${r10.toFixed(0)}% <small>Ø10d</small></span>` : ''}
        ${r30 != null ? `<span class="hero__vol-chip ${r30 >= 150 ? 'is-spike' : ''}">${r30.toFixed(0)}% <small>Ø30d</small></span>` : ''}
        ${spike ? '<span class="hero__spike">SPIKE</span>' : ''}
      </div>` : '';

  return volRow;
}

/* ── Tab 1: Performance ───────────────────────────────────────────────────── */

/* 10-day LS history band: per-day intraday price segments (coloured by day
 * direction) with volume-% bars below (day volume ÷ Ø V10d from TV, fallback
 * median of the history window). Dashed line = 100 % of the reference. */
function ls10dChartHTML(c, disp) {
  const hist = c.ls_history;
  const head = `<h4 class="pv-subhead">10-Tage-Verlauf + Volumen-% (LS)</h4>`;
  if (!Array.isArray(hist) || hist.length < 2) {
    const note = Array.isArray(hist) && hist.length
      ? `Erst ${hist.length}/${MAX_SNAPSHOTS} Snapshot-Tage – wächst werktags um 21:30 UTC.`
      : 'Keine LS-Historie – nightly Snapshot läuft nur für den Watch-Bucket.';
    return `${head}<p class="pv-empty">${note}</p>`;
  }
  const f = disp.cur === 'EUR' ? 1 : (disp.cur === 'USD' && disp.fx ? disp.fx : null);
  const sym = f == null ? '€' : disp.cur === 'EUR' ? '€' : '$';
  const conv = (v) => (v == null || f == null ? v : v * f);

  const vols = hist.map((s) => s.volume).filter((v) => v != null && v > 0);
  const medVol = vols.length ? [...vols].sort((a, b) => a - b)[Math.floor(vols.length / 2)] : null;
  const volRef = c.tv_data?.avg_vol_10d ?? medVol;

  const W = 300, H = 88, priceH = 56, volTop = 64, volH = 22;
  let lo = Infinity, hi = -Infinity;
  for (const s of hist) {
    for (const v of [s.day_low, s.day_high, s.close, ...(Array.isArray(s.series) ? s.series : [])]) {
      if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    }
  }
  if (!(hi > lo)) return `${head}<p class="pv-empty">Zu wenig Kursdaten in der Historie.</p>`;
  const y = (v) => 3 + (1 - (v - lo) / (hi - lo)) * (priceH - 6);
  const dayW = W / hist.length;

  const days = hist.map((s, i) => {
    const x0 = i * dayW + 1, x1 = (i + 1) * dayW - 1;
    const ser = Array.isArray(s.series) && s.series.length > 1 ? s.series : [s.close, s.close];
    const pts = ser.filter((v) => v != null).map((v, j, arr) =>
      `${(x0 + (j / Math.max(1, arr.length - 1)) * (x1 - x0)).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const dir = s.change_pct == null ? '' : s.change_pct >= 0 ? 'ls10d--pos' : 'ls10d--neg';
    const volPct = s.volume != null && volRef > 0 ? (s.volume / volRef) * 100 : null;
    // Bar scale: 200 % of the reference fills the full bar height.
    const bh = volPct != null ? Math.max(1.5, Math.min(volH, (volPct / 200) * volH)) : 0;
    const volBar = volPct != null
      ? `<rect x="${x0.toFixed(1)}" y="${(volTop + volH - bh).toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${bh.toFixed(1)}" class="ls10d__vol ${dir}"/>` : '';
    const tip = `${s.date} · Close ${fmtNum(conv(s.close))} ${sym} · ${fmtPct(s.change_pct)}`
      + (volPct != null ? ` · Volumen ${volPct.toFixed(0)}% von Ø` : '');
    return `<g><title>${tip}</title>
      <polyline points="${pts}" class="ls10d__line ${dir}"/>${volBar}
      <rect x="${(i * dayW).toFixed(1)}" y="0" width="${dayW.toFixed(1)}" height="${H}" fill="transparent"/>
    </g>`;
  }).join('');

  const refY = volTop + volH - (100 / 200) * volH; // 100 %-Linie
  return `${head}
    <svg class="ls10d" viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" role="img"
         aria-label="10-Tage-LS-Verlauf mit Volumen-Prozent">
      <line x1="0" y1="${refY.toFixed(1)}" x2="${W}" y2="${refY.toFixed(1)}" class="ls10d__ref"/>
      ${days}
    </svg>
    <p class="ph-note">Linie = LS-Intraday je Tag · Balken = Tagesvolumen ÷ Ø V10d (${c.tv_data?.avg_vol_10d != null ? 'TV' : 'Median Historie'}) · gestrichelt = 100 % · ${hist.length}/${MAX_SNAPSHOTS} Tage</p>`;
}

function volStatsHTML(tv) {
  if (!tv || (tv.rsi == null && tv.atr == null)) return '';
  return `<div class="pv-volstats">
    <span>RSI <b>${tv.rsi != null ? tv.rsi.toFixed(1) : '—'}</b></span>
    <span>ATR <b>${tv.atr != null ? fmtNum(tv.atr) : '—'}${tv.atrp != null ? ` (${tv.atrp.toFixed(1)}%)` : ''}</b></span>
  </div>`;
}

/* SMA-Perioden je Zoom-Stufe des Tageskerzen-Charts. Die klassischen 20/50/100/200
   passen zum ganzen Fenster; im 1M-Ausschnitt (22 Handelstage) liegen sie weit weg
   vom Kurs und sagen wenig. Deshalb skaliert der Satz mit dem Ausschnitt — immer
   vier Kurven, schnell → langsam, in denselben vier Farben (`--sma-20` … `--sma-200`).
   Perioden aus SMA_PERIODS kommen mit vollem Vorlauf aus `analysis.sma`, kürzere
   werden aus den gespeicherten Bars gerechnet (Vorlauf höchstens 10 Bars). */
const SMA_ZOOM_PERIODS = {
  '1M': [3, 5, 10, 20],
  '3M': [5, 10, 20, 50],
  '6M': [10, 20, 50, 100],
  ALL: SMA_PERIODS,
};
const smaPeriodsFor = (zoom) => SMA_ZOOM_PERIODS[zoom] ?? SMA_PERIODS;
const smaSlot = (i) => SMA_PERIODS[i];   // Farb-Slot der i-ten Kurve
function smaLegendHtml(zoom) {
  return smaPeriodsFor(zoom).map((n, i) =>
    `<span class="chart-smaleg__it"><i style="background:var(--sma-${smaSlot(i)})"></i>SMA${n}</span>`).join('');
}

function renderPerformanceTab(c, disp, pc, tl, horizon = '1J', ui = {}) {
  const tv = disp.tv;
  const parts = [];
  if (!tv) parts.push(`<p class="pv-empty">Keine TV-Daten – „TV Daten“ in der Tabelle laden.</p>`);

  // 1. Kurs + Δ + Quelle + R:R + €/$-Umschalter (die Level-Stationen liegen im
  //    Trade-Tab).
  parts.push(heroPriceRow(c, disp, tl));

  // 1b. Trend-Band direkt unter der Kurszeile (seit 09.12.2026, ohne Überschrift): 52W-Range + ATH-Kappe,
  //     SMAs/Bollinger/Pivots/Donchian, Cluster — interaktiv (lib/price-viz.js).
  if (tv) {
    const band = priceBandHorizontalSVG(tv, pc?.clusters ?? null);
    if (!band.includes('pv-empty')) parts.push(`<div class="pv-hband-wrap pv-hband-wrap--hero">${band}</div>`);
  }

  // 2. Interactive price/volume chart (Lightweight Charts, vendored): 10-day LS
  //    intraday area, OR — when a Swing-Check has fetched them — 1-year TD daily
  //    candles (both converted to the display currency). Toggle when both exist;
  //    the SVG band stays as fallback when the lib/data is missing.
  const { canLs, canTd } = resolveChartHorizon(c, disp, horizon);
  // Kerzen sind holbar, wenn eine Quelle greift: US → TwelveData, sonst Yahoo
  // (das braucht ein auflösbares Börsensuffix, siehe yahooChartSymbol).
  const barsLoadable = isUsTicker(c) || yahooChartSymbol(c) != null;
  const tdReachable = canTd || barsLoadable;    // 1J shown (data) or loadable
  // Kerzen sind der Standard. Fehlen sie und laufen auch nicht gerade an (z. B. US
  // ohne TwelveData-Key), bleibt die LS-Ansicht, solange niemand 1J gewählt hat.
  const candlesPending = canTd || c._swing_loading || ui.horizonPicked;
  const want1J = tdReachable && ((horizon === '1J' && candlesPending) || !canLs);
  const hasLive = Array.isArray(c.ls_quote?.series) && c.ls_quote.series.length > 1;

  if (want1J || canLs) {
    const btns = [];
    if (canLs) btns.push(`<button class="seg-btn${!want1J ? ' active' : ''}" data-horizon="10T" role="tab" aria-selected="${!want1J}">10T LS</button>`);
    // "⤓" zeigt an, dass die Kerzen erst geholt werden. Das Kürzel benennt die
    // Quelle, weil sie sich je Titel unterscheidet (TD für US, Yahoo sonst) —
    // und damit auch, welches Limit gilt.
    const srcTag = c.swing_analysis?.source === 'yahoo' ? 'YF'
      : c.swing_analysis?.source === 'twelvedata' ? 'TD'
      : isUsTicker(c) ? 'TD' : 'YF';
    if (tdReachable) btns.push(`<button class="seg-btn${want1J ? ' active' : ''}" data-horizon="1J" role="tab" aria-selected="${want1J}">1J ${srcTag}${canTd ? '' : ' ⤓'}</button>`);
    const toggle = btns.length >= 2 || (btns.length === 1 && !canLs)
      ? `<div class="chart-horizon" role="tablist">${btns.join('')}</div>` : '';
    // Vollbild nur wenn wirklich ein Chart gezeichnet wird (nicht über dem
    // „Kerzen laden"-Prompt).
    const hasChart = !(want1J && !canTd);   // gilt auch für den Währungs-Hinweis
    const fsBtn = hasChart
      ? `<button class="icon-btn chart-fs__btn" id="chart-fs-btn" title="Chart im Vollbild" aria-label="Chart im Vollbild">${icons.maximize}</button>`
      : '';

    // Quelle benennen statt TwelveData zu unterstellen: die Kerzen kommen je
    // nach Titel von TD (US) oder Yahoo — geladene Analysen sagen es selbst,
    // vorher entscheidet der Ticker.
    const barSrc = c.swing_analysis?.source === 'yahoo' ? 'Yahoo'
      : c.swing_analysis?.source === 'twelvedata' ? 'TwelveData'
      : isUsTicker(c) ? 'TwelveData' : 'Yahoo';
    const head = want1J ? '' : `10-Tage-Verlauf + Volumen (LS)${hasLive ? ' · heute live' : ''}`;

    // Kerzen da, aber ihre Währung lässt sich nicht in die Anzeigewährung
    // bringen (wir haben nur USD↔EUR). Ohne diesen Zweig führte der Ladebutton
    // in eine Schleife: laden klappt, der Chart erscheint trotzdem nie.
    const barsUnconvertible = !canTd
      && Array.isArray(c.swing_analysis?.ohlc) && c.swing_analysis.ohlc.length >= 2;

    let body;
    if (want1J && barsUnconvertible) {
      body = `<div class="ls-chart chart-loading">Kerzen liegen in
        ${c.swing_analysis?.currency ?? '?'} vor, die Anzeige steht auf ${disp.cur} —
        umrechnen können wir nur USD↔EUR.</div>`;
    } else if (want1J && !canTd) {
      // 1J picked but candles not fetched yet → load prompt / spinner.
      body = c._swing_loading
        ? `<div class="ls-chart chart-loading"><span class="ls-loading"></span> Lade Tageskerzen (${barSrc}) …</div>`
        : `<button class="ls-chart chart-loading chart-loading--btn" id="td-load">📊 1 Jahr Tageskerzen laden (${barSrc})</button>`;
    } else {
      // Real chart → add the "Level" bar below it: the readout follows the
      // pointer over the chart, the ＋-button sets an alert at that level.
      body = `<div id="ls-chart" class="ls-chart"></div>
        <div class="chart-level" id="chart-level">
          <span class="chart-level__lbl">Level</span>
          <span class="chart-level__price" id="chart-level-price">—</span>
          ${want1J ? rangeAlarmBtn(c, disp) : ''}
          <button class="btn btn-sm btn-primary" id="chart-level-add" disabled>＋ Alert setzen</button>
        </div>`;
    }
    // Unter dem TD-Chart: Zoom-Presets + Indikator-Toggle, dann das Firmenprofil
    // (ersetzt die frühere Legende); unter dem LS-Chart bleibt die Legende, das
    // Profil folgt nur wenn es keine TD-Ansicht gibt.
    const zoomRow = (want1J && canTd)
      ? `<div class="chart-zoom" role="toolbar" aria-label="Chart-Zoom">
          ${['1M', '3M', '6M', 'ALL'].map((z) =>
            `<button class="seg-btn${(ui.zoom ?? 'ALL') === z ? ' active' : ''}" data-zoom="${z}">${z}</button>`).join('')}
          <button class="seg-btn chart-zoom__ind${ui.showInd ? ' active' : ''}" id="chart-ind"
            title="Indikatoren ein-/ausblenden: Bollinger (20,2) · Supertrend (10,3) · CCI 20 (untere Skala)">ƒ Ind.</button>
        </div>`
      : '';
    // Legende für die vier SMA-Kurven: vier Blautöne sind ohne Zuordnung nicht
    // auseinanderzuhalten, und die Kurven tragen im Chart selbst keine Labels.
    const smaLegend = (want1J && canTd)
      ? `<div class="chart-smaleg">${smaLegendHtml(ui.zoom)}</div>`
      : '';
    // Kopf + Chart + Level-Bar + Zoom-Zeile liegen zusammen in `#chart-fs` —
    // dieser Block wandert im Vollbild als Ganzes in den <body> (siehe
    // `enterChartFs`), damit Titel, Horizont-Umschalter und Zoom mitkommen.
    const profile = profileHTML(c);
    parts.push(`<div class="chart-fs${zoomRow ? ' chart-fs--zoom' : ''}" id="chart-fs">
        <div class="chart-head-row">
          <h4 class="pv-subhead"><span class="chart-fs__sym">${c.symbol}</span>${head}</h4>
          <div class="chart-fs__act">${toggle}${fsBtn}</div>
        </div>${body}${zoomRow}${smaLegend}
      </div>${profile}`);
  } else {
    parts.push(ls10dChartHTML(c, disp) + profileHTML(c));
  }

  // 3. Die Level-Tabelle „Kurs-Daten“ steht seit 27.12.2026 im Reiter Entry (David).

  // 4. Renditen, Range/Volatilität (der Live-Intraday-Verlauf steckt bereits
  //    im Chart oben — keine separate Sparkline mehr).
  if (tv) {
    const perf = perfBarsHTML(tv);
    if (perf) parts.push(`<h4 class="pv-subhead">Rendite je Zeitraum</h4>${perf}`);
    const ranges = rangeBandsHTML(tv);
    const vol = volStatsHTML(tv);
    const gauge = bollingerGaugeHTML(tv);
    if (ranges || vol || gauge) {
      parts.push(`<h4 class="pv-subhead">Range &amp; Volatilität (1M–52W)</h4>${ranges}${vol}${gauge}`);
    }
  }
  return parts.join('');
}

/* ── Firmenprofil unter dem Chart (TV business_description / Yahoo) ────────── */

const escProfile = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/* Business Focus: bis zu drei Schlagwörter aus dem Firmenprofil (regelbasiert, `lib/business-focus.js`), klein unter
   Sektor/Sub-Sektor, Tooltip = Fundstellen im Text. Am Ende der Pfeil zur Hypothese der Branche (Märkte › Sektoren). */
const ARROW_RIGHT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
// Lucide „ban“: Ablehnen, damit es sich vom ✕ zum Schließen in derselben Zeile unterscheidet
const BAN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>';
function focusHTML(c) {
  const f = businessFocus(c);
  if (!f.length && !c.sector) return '';
  // Themen im Format der Sektor-Pills, aber neutral (nicht antippbar); am Ende der Pfeil zur Hypothese
  const words = f.map((t) => `<span class="tag tag--focus" data-focus="${t.key}" title="Business Focus aus dem Firmenprofil: ${escProfile(t.hits.slice(0, 5).join(', '))}">${escProfile(t.label)}</span>`).join('');
  const link = c.sector ? `<button type="button" class="detail-focus__go" id="detail-hypo" title="Zur Hypothese: ${escProfile(c.sub_sector || c.sector)}" aria-label="Zur Investmenthypothese ${escProfile(c.sub_sector || c.sector)}">${f.length ? '' : 'Hypothese '}${ARROW_RIGHT}</button>` : '';
  return words + link;
}

/* Zugeklappte Zeile direkt unter dem Chart (seit 26.12.2026, David): Der frei gewordene Platz gehört dem Chart
   (`.chart-fs .ls-chart`). Offen steht der ganze Text; offen/zu merkt `TB_OPEN` für die Sitzung. */
function profileHTML(c) {
  // Statt „Firmenprofil“ steht hier der volle Firmenname (26.12.2026, David); im Kopf wird er gekürzt.
  const row = (value, body) => trendAcc('profile', escProfile(c.tv_data?.description || c.name || 'Firmenprofil'), value, `<div class="id-profile">${body}</div>`);
  if (c._profile_loading) {
    return row('<span class="ls-loading"></span> lädt …', '<p class="id-profile--loading">Lade Firmenprofil …</p>');
  }
  const p = c.company_profile;
  if (!p?.description) {
    // Das Sheet lädt das Profil beim Öffnen selbst; der Knopf bleibt für den
    // Fehlerfall und ohne Backend.
    return row('nicht geladen', `<button class="btn btn-sm btn-secondary" id="profile-load">Firmenprofil laden${p?.error ? ' (erneut versuchen)' : ''}</button>`);
  }
  const src = String(p.source ?? '').startsWith('wikipedia') ? 'Wikipedia'
    : p.source === 'roic' ? 'ROIC.ai' : 'Quelle';
  const link = p.url ?? p.website;
  const site = link ? ` · <a href="${escProfile(link)}" target="_blank" rel="noopener">${p.url ? 'Artikel' : 'Website'}</a>` : '';
  const f = p.facts ?? {};
  const facts = [
    f.ceo ? `CEO ${f.ceo}` : null,
    f.employees ? `${Number(f.employees).toLocaleString('de-DE')} MA` : null,
    f.ipo_date ? `IPO ${String(f.ipo_date).slice(0, 4)}` : null,
    f.industry ?? null,
    f.country ?? null,
  ].filter(Boolean);
  const factsLine = facts.length
    ? `<p class="id-profile__facts">${facts.map(escProfile).join(' · ')}</p>` : '';
  return row('', `
    <p class="id-profile__text">${escProfile(p.description)}</p>
    ${factsLine}
    <div class="id-profile__foot">
      <button class="id-profile__more id-profile__reload" id="profile-reload" title="Profil neu abrufen${p.fetched_at ? ` (gespeichert ${new Date(p.fetched_at).toLocaleDateString('de-DE')})` : ''}">neu laden</button>
      <span class="id-profile__src">Profil: ${src}${site}</span>
    </div>`);
}

/* ── Tab: News (ROIC.ai + TradingView, on-demand beim Tab-Öffnen) ─────────────
   Beide Quellen laden getrennt und liegen in eigenen Feldern (`company_news`,
   `tv_news`); gemischt wird nur hier bei der Anzeige. TV-Headlines verlinken auf
   einen ChatGPT-Chat, der den Artikel zusammenfasst (headline-prompt.js), das Icon rechts führt zur Quelle. Bestätigungen
   („belässt", `maintains`) stehen ausgegraut im Verlauf. */

function newsDay(iso) {
  if (!iso) return '';
  const t = new Date(iso);
  if (Number.isNaN(+t)) return '';
  const day = t.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
  // Uhrzeit nur anzeigen, wenn die Quelle eine mitliefert (nicht 00:00).
  return (t.getHours() || t.getMinutes())
    ? `${day} ${t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
    : day;
}

function renderNewsItem(it, c, tone = null) {
  const action = it.analyst ? ANALYST_ACTIONS[it.analyst.action] : null;
  const href = it.origin === 'tv' ? headlineUrl({ title: it.title, source: it.source, date: it.date, url: it.source_url, c }) : it.url;
  const tag = action
    ? ` · <span class="news-item__tag${action.tone ? ` news-item__tag--${action.tone}` : ''}">${escProfile(action.label)}</span>`
    : '';
  const sourceLink = it.source_url
    ? `<a class="link-chip news-item__src" href="${escProfile(it.source_url)}" target="_blank" rel="noopener"
         title="Quelle öffnen" aria-label="Quelle öffnen">${icons.externalLink}</a>`
    : '';
  const mark = tone ? `<i class="news-tone news-tone--${tone > 0 ? 'pos' : 'neg'}" title="${tone > 0 ? 'positiv' : 'negativ'} gewertet" role="img" aria-label="${tone > 0 ? 'positiv' : 'negativ'} gewertet"></i>` : '';
  return `<article class="news-item${it.analyst?.action === 'reiterate' ? ' news-item--quiet' : ''}">
    <div class="news-item__meta news-item__meta--row">
      <span>${mark}${newsDay(it.date)}${it.source ? ` · ${escProfile(it.source)}` : ''}${tag}</span>${sourceLink}
    </div>
    <div class="news-item__title">${href
      ? `<a href="${escProfile(href)}" target="_blank" rel="noopener"${it.origin === 'tv' ? ` title="${HEADLINE_TIP}"` : ''}>${escProfile(it.title)}</a>`
      : escProfile(it.title)}</div>
    ${it.text ? `<p class="news-item__text">${escProfile(it.text)}</p>` : ''}
  </article>`;
}

/* SEC-Pflichtmeldungen (8-K/6-K, US) aus dem Monitor-Lauf: Feld `sec_filings`
   (nicht-aufzählbar, aus dem analyst-Blob). Stehen über den News, weil sie Primärquelle sind. */
function renderSecBlock(c) {
  const list = c.sec_filings;
  if (!list?.length) return '';
  const rows = list.map((f) => {
    const tone = filingTone(f);
    return `<article class="news-item">
      <div class="news-item__meta news-item__meta--row">
        <span>${newsDay(f.date)} · SEC ${escProfile(f.form)}${tone ? ` · <span class="news-item__tag news-item__tag--${tone === 'neg' ? 'neg' : 'pos'}">${tone === 'neg' ? 'Warnzeichen' : 'wichtig'}</span>` : ''}</span>
        <a class="link-chip news-item__src" href="${escProfile(f.url)}" target="_blank" rel="noopener" title="Meldung bei der SEC öffnen" aria-label="Meldung bei der SEC öffnen">${icons.externalLink}</a>
      </div>
      <div class="news-item__title"><a href="${escProfile(f.url)}" target="_blank" rel="noopener">${escProfile(filingLabel(f))}</a></div>
    </article>`;
  }).join('');
  return `<details class="sec-block"${list.some((f) => filingTone(f)) ? ' open' : ''}>
    <summary>Pflichtmeldungen (SEC) · ${list.length}</summary>${rows}
    <p class="pv-muted">Stand Monitor-Lauf, letzte 60 Tage</p>
  </details>`;
}

function renderNewsTab(c) {
  return renderSecBlock(c) + renderNewsList(c);
}

function renderNewsList(c) {
  const sources = [['ROIC.ai', c.company_news], ['TradingView', c.tv_news]];
  const loading = c._news_loading || c._tv_news_loading;
  const failed = sources.filter(([, n]) => n?.error);
  const items = mergeNews(c.company_news?.items, c.tv_news?.items);
  if (!items.length) {
    if (loading) return `<p class="id-profile--loading"><span class="ls-loading"></span> Lade News …</p>`;
    if (!c.company_news && !c.tv_news) {
      return `<div class="news-empty">
        <button class="btn btn-sm btn-secondary" id="news-load">News laden</button>
      </div>`;
    }
    return `<div class="news-empty">
      ${failed.length ? '' : '<p class="pv-muted">Keine News gefunden.</p>'}
      <button class="btn btn-sm btn-secondary" id="news-load">${failed.length ? 'Erneut laden' : 'Aktualisieren'}</button>
      ${failed.map(([name, n]) => `<p class="pv-muted">${name}: ${escProfile(n.message ?? 'nicht verfügbar')}</p>`).join('')}
    </div>`;
  }
  const stamps = sources.map(([, n]) => n?.fetched_at).filter(Boolean).sort();
  const when = stamps.length
    ? new Date(stamps[stamps.length - 1]).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
  const names = sources.filter(([, n]) => n?.items).map(([name]) => name).join(' · ');
  const notes = [
    ...failed.map(([name]) => `${name} nicht verfügbar`),
    ...(loading ? ['lädt …'] : []),
  ];
  const tone = newsToneOf(c);
  const count = tone.n ? `<p class="news-tonebar"><b class="pos">${tone.up}</b> positiv · <b class="neg">${tone.down}</b> negativ · <b>${tone.flat}</b> neutral · 30 Tage${tone.score == null ? ' · zu wenige für einen Score' : ''}</p>` : '';
  return `${count}${items.map((it) => renderNewsItem(it, c, tone.toneOf(it))).join('')}
    <div class="news-foot">
      <span class="pv-muted">Quelle: ${names}${when ? ` · Stand ${when}` : ''}${notes.length ? ` · ${notes.join(' · ')}` : ''}</span>
      <button class="btn btn-sm btn-secondary" id="news-load" data-force="1">Aktualisieren</button>
    </div>`;
}

/* ── Analysten im Prog.-Tab ───────────────────────────────────────────────────
   Verteilung aus `tv_data`, Aktionen aus demselben Feed wie der News-Tab. Damit
   sind sie für jeden Titel da, nicht nur für den Ausschnitt des Monitor-Laufs. */

const fmtShortDay = (iso) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

function renderAnalystPanel(c) {
  const t = c.tv_data;
  const dist = t && 'rec_over' in t && t.recommendation_total > 0
    ? [['Str. Buy', t.rec_buy], ['Buy', t.rec_over], ['Hold', t.rec_hold], ['Sell', t.rec_under], ['Str. Sell', t.rec_sell]]
    : null;
  const news = c.tv_news;
  const actions = (news?.items ?? []).filter((it) => it.analyst && it.analyst.action !== 'reiterate').slice(0, 8);
  if (!dist && !actions.length && news) return '';
  const rows = actions.map((it) => {
    const a = ANALYST_ACTIONS[it.analyst.action];
    const detail = [it.analyst.rating, it.analyst.target].filter(Boolean).join(' · ');
    return `<div class="an-row">
      <span class="an-row__day">${fmtShortDay(it.date)}</span>
      <span class="news-item__tag${a.tone ? ` news-item__tag--${a.tone}` : ''}">${escProfile(a.label)}</span>
      <a class="an-row__firm" href="${escProfile(headlineUrl({ title: it.title, source: it.source, date: it.date, url: it.source_url, c }))}" target="_blank" rel="noopener" title="${HEADLINE_TIP}">${escProfile(it.analyst.firm)}</a>
      ${detail ? `<span class="an-row__detail">${escProfile(detail)}</span>` : ''}
    </div>`;
  }).join('');
  const status = c._tv_news_loading
    ? '<p class="ph-note"><span class="ls-loading"></span> Lade Analystenmeldungen …</p>'
    : !news || news.error
      ? `<button class="btn btn-sm btn-secondary" id="analyst-load">Analystenmeldungen laden</button>`
      : (actions.length ? '' : '<p class="ph-note">Keine Rating-Meldungen im aktuellen Nachrichtenfenster.</p>');
  return `<h4 class="pv-subhead">Analysten</h4>
    ${dist ? `<div class="an-dist">${dist.map(([label, n]) => `<div class="an-dist__cell"><b>${n ?? 0}</b><small>${label}</small></div>`).join('')}</div>` : ''}
    ${rows ? `<div class="an-list">${rows}</div>` : ''}
    ${status}`;
}

/* ── Reiter Entry (Schlüssel `trade`, live values from trade-setup / ls-history-signals) ─────── */

// Swing-Analyse card (TwelveData). Shows the zone ladder when computed, else a
// hint that the candles load with the sheet. Non-US tickers get a
// clear "US only" note (TwelveData Free is US-only). Marks a stale result
// (older than ~1 trading day for daily, ~1 week for weekly).
function swingAgeStale(a) {
  const t = Date.parse(a.checked_at);
  if (!Number.isFinite(t)) return false;
  const ageH = (Date.now() - t) / 3.6e6;
  return a.interval === 'weekly' ? ageH > 24 * 7 : ageH > 24;
}
function swingCard(c) {
  const a = c.swing_analysis;
  const head = (extra = '') => `<div class="ph-card__head">Swing-Analyse<span class="ph-tag">TwelveData</span>${extra}</div>`;
  if (c._swing_loading) {
    return `<div class="ph-card">${head()}<p><span class="ls-loading" title="lädt…"></span> Lade OHLC & berechne Zonen …</p></div>`;
  }
  if (a && !a.error) {
    const stale = swingAgeStale(a);
    const when = a.checked_at ? new Date(a.checked_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    return `<div class="ph-card ph-card--swing">
      ${head(stale ? '<span class="sw-stale" title="Älter als 1 Handelstag – neu berechnen">veraltet</span>' : '')}
      <div class="sw-viz">${swingLadderSVG(a)}</div>
      <p class="pv-muted">Stand ${when} · ${a.bars} Bars (${a.interval}). Zonen gelten bis gebrochen; Kursposition live via LS.</p>
    </div>`;
  }
  const hint = !isUsTicker(c)
    ? 'Nur US-Titel (TwelveData Free). Für diesen Titel nicht verfügbar.'
    : 'Die Kerzen laden beim Öffnen automatisch, für US-Titel braucht das einen TwelveData-Key.';
  return `<div class="ph-card">${head()}<p>${hint}</p></div>`;
}

/* Chance +20 % / Risiko −20 % in 3 Wochen (seit 24.12.2026, lib/move-odds.js): gemessene Häufigkeit, beide Seiten auf derselben Skala. */
function oddsBlock(c) {
  const o = moveOdds(c);
  if (!o) return '';
  const top = Math.max(25, o.up, o.down);
  const row = (label, v, cls) => `<div class="fm-row">
      <span class="fm-label">${label}</span>
      <span class="fm-bar"><i class="${cls}" style="left:0;width:${Math.max(1, v / top * 100).toFixed(1)}%"></i></span>
      <b class="fm-val ${cls}">${oddsText(v)}</b>
    </div>`;
  return `<h4 class="pv-subhead">Nächste 3 Wochen</h4>
    ${row('Chance +20 %', o.up, 'pos')}${row('Risiko −20 %', o.down, 'neg')}
    <p class="pv-muted">Mindestens ein Schlusskurs dort. Nach 3 Wochen noch bei +20 %: ${oddsText(o.end)}. So oft kam es bei Aktien aus ${o.region === 'US' ? 'den USA' : 'Europa'} mit ähnlicher ATRP (${fmtNum(o.atrp, 1)} %${o.estAtrp ? ', geschätzt' : ''}) vor, keine Prognose.${o.earnings ? ' <b>Quartalszahlen in dieser Zeit sind nicht eingerechnet.</b>' : ''}</p>`;
}

// One row of the vertical ticket scale: label · price · Δ% vs Kurs.
function ticketRow(label, value, kurs, cls = '', title = '') {
  const has = value != null;
  const delta = has && kurs != null && kurs > 0 && cls !== 'ticket__row--kurs'
    ? (value - kurs) / kurs * 100 : null;
  return `<div class="ticket__row ${cls}"${title ? ` title="${title}"` : ''}>
    <span class="ticket__lbl">${label}</span>
    <span class="ticket__val">${has ? fmtNum(value) : '—'}</span>
    <span class="ticket__delta ${delta == null ? '' : delta >= 0 ? 'pos' : 'neg'}">${delta != null ? fmtPct(delta) : ''}</span>
  </div>`;
}

function exitChips(list, skipKey = null) {
  if (!list?.length) return '';
  return `<div class="ticket__chips">${list.filter((x) => x.key !== skipKey).map((x) =>
    `<span class="ticket__chip" title="${x.label}">${x.label.split(' ')[0]} <b>${fmtNum(x.value)}</b></span>`).join('')}</div>`;
}

// Heuristic probability as a labelled progress bar (mobile-scannable).
function probBar(label, r, pctKey, codeMap, hist, dir) {
  if (!r) {
    const note = Array.isArray(hist) && hist.length
      ? `${hist.length}/${MAX_SNAPSHOTS}T Historie – ab ${MIN_SNAPSHOTS} Tagen`
      : 'keine LS-Historie (Watch-Bucket)';
    return `<div class="prob-row"><span class="prob-row__lbl">${label}</span>
      <span class="prob-row__note">${note}</span></div>`;
  }
  const pct = r[pctKey];
  const codes = Object.entries(codeMap).filter(([k]) => r.criteria[k]).map(([, v]) => v).join(' + ') || 'keine Kriterien';
  return `<div class="prob-row" title="Heuristik (max 90%) · Kriterien: ${codes}">
    <span class="prob-row__lbl">${label}</span>
    <div class="prob-row__track"><div class="prob-row__fill ${dir}" style="width:${pct}%"></div></div>
    <span class="prob-row__val ${pct >= 50 ? dir : ''}">${pct}%</span>
  </div>`;
}

function renderTradeTab(c, disp, pc, tl, side, archived = false) {
  const tv = disp.tv;
  if (!tv || !tl) return `<p class="pv-empty">Keine TV-Daten – „TV Daten“ in der Tabelle laden.</p>${renderRuleBlock(c)}`;
  const { cl, ex, kurs, target, entryL, stopL, rr, brk, lsF } = tl;
  const sup = pc?.nearestSup?.mid ?? null;
  const res = pc?.nearestRes?.mid ?? null;
  const bottom = detectBottomSignal(c.ls_history);
  const bottomVal = bottom?.isBottom && bottom.bottomPrice != null && lsF != null ? bottom.bottomPrice * lsF : null;
  const bottomTip = bottom == null
    ? 'Braucht ≥6 Tage LS-Historie'
    : bottom.isBottom
      ? (bottom.basis === 'swing-low' ? 'Bestätigtes Swing-Low' : 'Kapitulations-Tief')
      : `Kein Bottom · Trend ${bottom.criteria.trendFlattening ? '✓' : '✗'} · Vol@Support ${bottom.criteria.decliningVolumeNearSupport ? '✓' : '✗'} · Candle ${bottom.criteria.candleShift ? '✓' : '✗'} · Range ${bottom.criteria.rangeCompression ? '✓' : '✗'}`;
  const chandS = ex?.short?.find((x) => x.key === 'chand')?.value ?? null;
  const bo = detectBreakoutSetup(c.ls_history, cl?.avgVol);
  const bd = detectBreakdownRisk(c.ls_history, cl?.avgVol);

  // Ticket scale: ordered top→bottom by price side, Kurs highlighted.
  const ticket = side === 'long'
    ? [
      ['Target', target, 'ticket__row--target', `Kurs + ${cl?.gainPct ?? '–'}% (Cluster)`],
      ['Res-Cluster', res, '', pc?.nearestRes ? `Score ${pc.nearestRes.score} · ${pc.nearestRes.members.map((m) => m.label).join(' · ')}` : ''],
      ['Entry · Pivot R1|1W', entryL, 'ticket__row--entry', 'Long-Entry-Trigger'],
      ['KURS', kurs, 'ticket__row--kurs', ''],
      ['Sup-Cluster', sup, '', pc?.nearestSup ? `Score ${pc.nearestSup.score} · ${pc.nearestSup.members.map((m) => m.label).join(' · ')}` : ''],
      ['Stop', stopL, 'ticket__row--stop', ex?.primaryLong ? ex.primaryLong.label : ''],
    ]
    : [
      ['Chandelier-Stop', chandS, 'ticket__row--stop', `low|22 + ${cl?.atrMult ?? '–'}×ATR`],
      ['Entry · Breakout', brk, 'ticket__row--entry', 'high|20 + 0,01 %'],
      ['KURS', kurs, 'ticket__row--kurs', ''],
      ['Sup-Cluster', sup, '', pc?.nearestSup ? `Score ${pc.nearestSup.score}` : ''],
      ['Bottom-Signal', bottomVal, 'ticket__row--target', bottomTip],
    ];

  const otherExits = side === 'long' ? exitChips(ex?.long, ex?.primaryLong?.key) : exitChips(ex?.short, 'chand');
  const ticketHtml = `
    <div class="trade-head">
      ${cl ? `<span class="cluster-badge cluster-badge--${cl.key}" title="ATRP ${fmtNum(c.tv_data?.atrp, 1)}% · MCap ${formatMarketCap(c.tv_data?.market_cap)} · ATR-Mult ${cl.atrMult} · Vol-Basis ØV${cl.volBasis}">${cl.label}</span>` : ''}
      ${side === 'long' && rr != null ? `<span class="trade-head__target" title="Chance-Risiko: (Target − Entry) / (Entry − Stop)">R:R <b>${fmtNum(rr, 1)}</b></span>` : ''}
    </div>
    <div class="tab-bar ticket__seg" role="tablist">
      <button class="tab-btn${side === 'long' ? ' active' : ''}" data-side="long" role="tab" aria-selected="${side === 'long'}">Long</button>
      <button class="tab-btn${side === 'short' ? ' active' : ''}" data-side="short" role="tab" aria-selected="${side === 'short'}">Short</button>
    </div>
    <div class="ticket">${ticket.map(([lbl, v, cls, tip]) => ticketRow(lbl, v, kurs, cls, tip)).join('')}</div>
    ${otherExits ? `<h4 class="pv-subhead">Weitere Exits</h4>${otherExits}` : ''}`;
  const signals = `${volumeRow(c)}${probBar('Brk↑', bo, 'breakoutProbabilityPct', { extendedNarrowRange: 'Range', volumeConfirmation: 'Vol', moneyFlowBullish: 'Money-Flow', flatTopBullFlag: 'Flat-Top/Flag' }, c.ls_history, 'pos')}
    ${probBar('Brk↓', bd, 'breakdownProbabilityPct', { volumeSpikeNoFollowThrough: 'Spike o. Follow-Through', distributionDay: 'Distribution-Day', nearRecentHigh: 'Nähe Hoch' }, c.ls_history, 'neg')}`;
  const odds = moveOdds(c), pos = positionBlock(c), sh = c.mk_shares, px = c.ls_quote?.price;
  const pl = c.mk_entry > 0 && px != null ? (px / c.mk_entry - 1) * 100 : null;

  /* Aufbau seit 27.12.2026 (David): Handelsregel-Karte (ohne Trend-Ampel, die steht im Reiter Trend), schematischer Chart, vier Kacheln, alles Weitere als Zeile zum Aufklappen. */
  return `${renderRuleBlock(c)}${renderEntryBlock(c, disp, pc, tl, archived)}
    <div class="tb-accs">
      ${pos ? trendAcc('pos', 'Position', [sh != null ? `${Number(sh).toLocaleString('de-DE')} Stück` : null, pl == null ? null : `<b class="${pl >= 0 ? 'pos' : 'neg'}">${fmtPct(pl)}</b>`].filter(Boolean).join(' · '), pos) : ''}
      ${odds ? trendAcc('odds', 'Nächste 3 Wochen', `<span class="pos">+20 %: ${oddsText(odds.up)}</span> · <span class="neg">−20 %: ${oddsText(odds.down)}</span>`, oddsBlock(c)) : ''}
      ${trendAcc('ticket', 'Order-Marken', [rr != null && side === 'long' ? `R:R ${fmtNum(rr, 1)}` : null, side === 'long' ? 'Long' : 'Short'].filter(Boolean).join(' · '), ticketHtml)}
      ${trendAcc('brk', 'Ausbruchs-Signale', [bo ? `↑ ${bo.breakoutProbabilityPct}%` : null, bd ? `↓ ${bd.breakdownProbabilityPct}%` : null].filter(Boolean).join(' · ') || 'keine LS-Historie', signals)}
      ${trendAcc('swing', 'Swing-Zonen', c.swing_analysis && !c.swing_analysis.error ? `${c.swing_analysis.bars} Kerzen` : 'keine Kerzen', swingCard(c))}
      ${c.tv_data ? trendAcc('levels', 'Kurs-Daten', 'SMA · Pivots · Hochs/Tiefs', priceLevelsTable(c.tv_data)) : ''}
    </div>`;
}

/* Kauf- und Verkaufszonen (lib/entry-zones.js): Urteil der Handelsregel, wo der Kurs gerade steht, Chart, Kacheln, Zonen mit Grundlage. */
function renderEntryBlock(c, disp, pc, tl, archived = false) {
  const s = newScores(c).score, rule = tradeRule(c, marketRegime(regionOf(c.exchange)), ruleCtx());
  const z = entryZones(disp.tv, pc, { kurs: tl.kurs, stopPct: TR.stop, strong: !s?.proxy && s?.momentum >= TR.momentum });
  if (!z) return '';
  const a = c.swing_analysis, bf = Array.isArray(a?.ohlc) ? barsDisplayFactor(disp, a) : null;
  const closes = bf != null ? a.ohlc.slice(-60).map((b) => b.c * bf) : tl.lsF != null && Array.isArray(c.ls_history) ? c.ls_history.map((h) => h.close * tl.lsF).filter((v) => v > 0) : [];
  if (closes.length) closes.push(z.kurs);
  // Aktive Sup-/Res-Levels wie in Liste und 1J-Chart, samt Zustand des Range-Alarms.
  const rg = chartRange(c, disp);
  const levels = rg ? ['res', 'sup'].filter((side) => rg.v[side] > 0).map((side) => {
    const { state: st, thr } = levelAlarm(c, side, rg.v[side], rg.v.p, { archived });
    return { side, price: rg.v[side] * rg.k, alarm: st === 'armed' || st === 'fired' ? st : '', alarmAt: st === 'moved' ? thr * rg.k : null };
  }) : [];
  const off = !!rule?.block;
  const p1 = (v) => `${fmtN(Math.abs(v), 1)} %`, b1 = z.buys[0];
  const where = z.state === 'buy' ? 'Kurs steht in Kaufzone 1' : z.state === 'sell' ? 'Kurs steht in Verkaufszone 1'
    : `${b1 ? `${p1(z.distBuy)} über Kaufzone 1, ` : 'Keine Kaufzone in Reichweite, '}${p1(z.distSell)} bis Verkaufszone 1`;
  const hint = off ? 'Kaufzonen nur zur Orientierung, die Handelsregel sieht keinen Einstieg.' : '';   // Urteil selbst steht in der Karte darüber
  const me = momentumEntry(c), size = sizeFactor(c);
  const tile = (label, val, sub, cls = '', tip = '') => `<div class="tb-tile"${tip ? ` title="${tip}"` : ''}><span class="tb-tile__lbl">${label}</span><span class="tb-tile__val ${cls}">${val}</span><span class="tb-tile__sub">${sub}</span></div>`;
  const crv = z.crv == null ? null : Math.floor(Math.min(z.crv, 99) * 10) / 10;
  const row = (name, x, cls) => `<li><b class="${cls}">${name}</b><span>${zoneRange(x)}</span><small>${x.basis.slice(0, 4).join(' · ')}${x.basis.length > 4 ? ' …' : ''}</small></li>`;
  return `<section class="ez-card">
    <div class="ez-head"><div><div class="ez-where ${z.state === 'buy' && !off ? 'pos' : z.state === 'sell' ? 'neg' : ''}">${where}</div>${hint ? `<p class="neg">${hint}</p>` : ''}</div>${curToggle(disp, 'trade-head__cur')}</div>
    ${entryChartSVG(z, { closes, entry: mkEntryDisp(c, disp), off, levels })}
  </section>
  <div class="tb-tiles">
    ${tile('ME', me?.score ?? '—', !me ? 'kein Wert' : me.level !== 'none' ? ME_LEVEL[me.level].label : 'kein Einstieg', me ? { strong: 'pos', good: 'pos', near: 'qe-warn', lurk: 'qe-ai', none: '' }[me.level] : '')}
    ${tile('CRV', crv == null ? '—' : fmtN(crv, 1), z.state === 'buy' ? 'ab Kurs' : 'ab Kauf 1', crv == null ? '' : crv >= 2 ? 'pos' : crv < 1 ? 'neg' : '', 'Weg bis Verkaufszone 1 geteilt durch den Weg zum Stopp unter der Kaufzone. Die Spalte CRV rechnet ab dem aktuellen Kurs mit eigenem Mindest-Stopp.')}
    ${tile(`Stopp −${TR.stop} %`, zonePrice(z.stopRule), z.state === 'buy' ? 'ab Kurs' : b1 ? 'ab Kauf 1' : 'ab Kurs')}
    ${tile('Größe', size ? `${fmtN(size.factor, 2)}×` : '—', !size ? 'kein Wert' : rule?.risk?.over ? 'überdehnt, kleiner' : `ATRP ${fmtN(size.atrp, 1)} %`, rule?.risk?.over ? 'qe-warn' : '', 'Faktor auf eine übliche Position nach der Schwankung des Titels')}
  </div>
  ${trendAcc('zones', 'Zonen im Einzelnen', `${z.buys.length} Kauf · ${z.sells.length} Verkauf`, `<ul class="ez-list">${[...z.sells].reverse().map((x) => row(`Verkauf ${z.sells.indexOf(x) + 1}`, x, 'neg')).join('')}${z.buys.map((x, i) => row(`Kauf ${i + 1}`, x, 'pos')).join('')}</ul>
    <p class="tb-hint">Sup und Res sind die aktiven Levels aus Watch Ranges, wie in Liste und 1J-Chart; kräftig gestrichelt = Alarm scharf. Eine Zone entsteht, wo mehrere Marken dicht beieinander liegen (Hochs und Tiefs, SMA, Pivots).${z.breakout ? ` Ausbruch: Schlusskurs über dem 52-Wochen-Hoch ${zonePrice(z.breakout)}, nur bei starkem Momentum gezeigt.` : ''} Im Rückblick mit US-Titeln drehte der Kurs an solchen Zonen nicht öfter als an zufälligen Marken. Sie helfen bei Abstand, Chance-Risiko und Stopp, sind aber keine Prognose und keine Kaufempfehlung.</p>`)}`;
}

/* ── Tab 2: Trend ─────────────────────────────────────────────────────────────
 * Erklärt die Bias-Grafik aus der Tabelle und vertieft sie. Der obere Teil
 * (Bias-Kopf, Ebenen, Ring-Legende, Trendalter-Proxy) läuft für JEDEN Ticker
 * aus tv_data. Alles darunter braucht die TwelveData-Historie, die es auf dem
 * Free-Tier nur für US-Titel gibt — deshalb der klar getrennte zweite Block.
 */

const fmtN = (v, d = 1) => (v == null || Number.isNaN(v) ? '—'
  : Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmtPctS = (v, d = 1) =>
  (v == null || Number.isNaN(v) ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}%`);
const deDate = (s) => (s ? new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—');

/* Balken für einen Ebenen-Score −1…+1: Nulllinie in der Mitte, Ausschlag nach
   rechts (grün) oder links (rot) — ein reiner Füllstand könnte die Richtung
   nicht zeigen. */
function levelBar(v) {
  if (v == null) return '<span class="tb-bar tb-bar--empty"></span>';
  const w = Math.min(Math.abs(v), 1) * 50;
  const side = v >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`;
  return `<span class="tb-bar"><i class="tb-bar__fill ${v >= 0 ? 'pos' : 'neg'}" style="${side}"></i></span>`;
}

/* Die Einzelchecks je Ebene als Klartext — das ist die eigentliche Erklärung,
   warum ein Ring-Segment rot oder grün ist. */
function levelChecks(key, tv) {
  const close = tv.close_1m ?? tv.close;
  const relTxt = (a, b) => (a == null || b == null || !b ? null : fmtPctS((a - b) / Math.abs(b) * 100));
  if (key === 'regime') {
    return [
      relTxt(close, tv.sma200) && `Kurs ${relTxt(close, tv.sma200)} zur SMA200`,
      tv.sma50 != null && tv.sma200 != null && `SMA50 ${tv.sma50 > tv.sma200 ? '>' : '<'} SMA200 (${tv.sma50 > tv.sma200 ? 'Golden' : 'Death'} Cross)`,
      tv.ema20_1w != null && tv.ema50_1w != null && `Weekly-Stack ${tv.ema20_1w > tv.ema50_1w ? '▲' : '▼'}`,
    ].filter(Boolean);
  }
  if (key === 'trend') {
    const up = tv.aroon_up ?? tv.aroon_up_1m, dn = tv.aroon_down ?? tv.aroon_down_1m;
    return [
      tv.ema20 != null && tv.ema50 != null && `EMA-Stack ${tv.ema20 > tv.ema50 ? '▲' : '▼'}`,
      tv.adx != null && `ADX ${fmtN(tv.adx)}${tv.adx_plus_di != null ? ` (DI+ ${fmtN(tv.adx_plus_di, 0)} / DI− ${fmtN(tv.adx_minus_di, 0)})` : ''}`,
      up != null && dn != null && `Aroon ${fmtPctS(up - dn, 0).replace('%', '')}`,
      tv.perf_1m != null && `Perf1M ${fmtPctS(tv.perf_1m)}`,
    ].filter(Boolean);
  }
  const hist = tv.macd != null && tv.macd_signal != null ? tv.macd - tv.macd_signal : null;
  return [
    tv.perf_w != null && `PerfW ${fmtPctS(tv.perf_w)}`,
    tv.change_1d != null && `Δ1T ${fmtPctS(tv.change_1d)}`,
    hist != null && `MACD-Hist ${hist >= 0 ? '▲' : '▼'}`,
    tv.rsi != null && `RSI ${fmtN(tv.rsi, 0)}`,
  ].filter(Boolean);
}

/* Bias-Verlauf als Fläche um die Nulllinie. Bewusst kein Liniendiagramm: die
   Frage ist „wann war es positiv/negativ und wie lange", nicht der exakte Wert. */
function biasSparkSVG(series, w = 320, h = 56) {
  if (!series?.length) return '';
  const n = series.length, mid = h / 2;
  const x = (i) => (i / (n - 1)) * w;
  const y = (b) => mid - (Math.max(-100, Math.min(100, b)) / 100) * (mid - 2);
  const areaFor = (positive) => {
    // Nur den jeweiligen Halbraum füllen — an der Nulllinie abgeschnitten.
    let d = `M0 ${mid}`;
    series.forEach((p, i) => {
      const v = positive ? Math.max(0, p.b) : Math.min(0, p.b);
      d += ` L${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
    });
    return `${d} L${w} ${mid} Z`;
  };
  return `<svg class="tb-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img"
      aria-label="Bias-Verlauf ${n} Handelstage">
    <path class="tb-spark__pos" d="${areaFor(true)}"/>
    <path class="tb-spark__neg" d="${areaFor(false)}"/>
    <line class="tb-spark__zero" x1="0" y1="${mid}" x2="${w}" y2="${mid}"/>
  </svg>`;
}

/* Trend-Tab kompakt (seit 25.12.2026, David): oben Bias, Trend Score und vier Kennzahlen, alles Weitere als Zeile zum Aufklappen.
   Was offen ist, bleibt offen, auch nach dem Neuzeichnen und beim Blättern zum nächsten Titel (`TB_OPEN`, nur für die Sitzung). */
/* Score des offenen Reiters oben rechts im Kopf (seit 26.12.2026, David). `key` = Glossar-Eintrag, den Antippen öffnet. */
const LVL3 = { strong: 'STRONG', mid: 'MIXED', weak: 'WEAK' };
const newsToneOf = (c) => newsTone(mergeNews(c.company_news?.items, c.tv_news?.items, 120), {
  symbol: c.symbol, name: c.tv_data?.description ?? c.name,
  filings: (c.sec_filings ?? []).map((f) => ({ date: f.date, tone: filingTone(f) })),
});
const TAB_SCORES = {
  performance: { label: 'Score', key: 'score_neu', of: (c) => { const s = newScores(c).score; return { v: s.total, cls: NEW_SCORE_CLASS[s.level], note: s.total == null ? s.why : s.note }; } },
  trend: { label: 'Trend', key: 'sma_ts', of: (c) => { const s = smaTrendScore(c); return { v: s?.score ?? null, cls: { strong: 'STRONG', dev: 'MIXED', weak: 'WEAK' }[s?.status], note: s ? TREND_STATUS[s.status]?.label : 'SMA20, SMA50 oder SMA200 fehlt' }; } },
  forecast: { label: 'Prognose', key: 'prog_score', of: (c, fi) => { const s = forecastScore(fi); return { v: s.score, cls: LVL3[s.level], note: s.why }; } },
  trade: { label: 'Einstieg', key: 'q_entry', of: (c) => { const m = momentumEntry(c); return { v: m?.score ?? null, cls: { strong: 'STRONG', good: 'GOOD', near: 'MIXED' }[m?.level] ?? 'OFF', note: m ? `ME ${m.pass ? ME_LEVEL[m.level].label : 'Pflicht nicht erfüllt'}` : 'zu wenig TV-Daten' }; } },
  fundamental: { label: 'Substanz', key: 'substanz', of: (c) => { const s = newScores(c).sub; return { v: s.total, cls: NEW_SCORE_CLASS[s.level], note: s.total == null ? s.why : s.note }; } },
  news: { label: 'Tonalität', key: 'news_tone', of: (c) => {
    if (!c.company_news?.items && !c.tv_news?.items) return { v: null, note: c._news_loading || c._tv_news_loading ? 'News laden …' : 'keine News geladen' };
    const s = newsToneOf(c); return { v: s.score, cls: LVL3[s.level], note: s.score == null ? s.why : `${s.up} positiv, ${s.down} negativ, ${s.flat} neutral` };
  } },
};
function tabScoreHtml(c, tab, fi) {
  const t = TAB_SCORES[tab] ?? TAB_SCORES.performance;
  const { v, cls, note } = t.of(c, fi);
  return `${scoreRingSVG(v, cls ?? null, t.label, note ?? '')}<span class="detail-tabscore__lbl">${t.label}</span>`;
}

const TB_OPEN = new Set();
const CHART_MIN = 130, CHART_MAX = 640;   // px, siehe fitPerfChart
const TONE_CLS = { pos: 'pos', neg: 'neg', warn: 'qe-warn', wait: 'qe-wait', info: 'qe-ai', muted: '' };
function trendAcc(key, title, value, body) {
  return `<details class="tb-acc" data-tb-acc="${key}"${TB_OPEN.has(key) ? ' open' : ''}>
    <summary><span class="tb-acc__name">${title}</span><span class="tb-acc__val">${value}</span>${icons.chevronDown}</summary>
    <div class="tb-acc__body">${body}</div></details>`;
}
const explain = (html, label = 'Wie gerechnet?') => `<details class="tb-legend"><summary>${label}</summary><p>${html}</p></details>`;

function trendStat(label, value, sub = '', cls = '') {
  return `<div class="tb-stat"><span class="tb-stat__lbl">${label}</span>
    <span class="tb-stat__val ${cls}">${value}</span>
    ${sub ? `<span class="tb-stat__sub">${sub}</span>` : ''}</div>`;
}

/* Fragilität: Frühwarnung, ausdrücklich KEINE Prognose eines Wendepunkts. */
function fragilityItems(c, tv, bars) {
  const out = [];
  const close = tv.close_1m ?? tv.close;

  const div = bars ? detectDivergence(bars, detectPivots(bars, 3)) : null;
  if (div) {
    out.push({ warn: true, kind: 'div', div, txt: div.kind === 'bear'
      ? `Bearishe Divergenz: höheres Kurshoch am ${deDate(div.date)}, aber RSI ${fmtN(div.rsiLast, 0)} statt ${fmtN(div.rsiPrev, 0)}`
      : `Bullishe Divergenz: tieferes Tief am ${deDate(div.date)}, aber RSI ${fmtN(div.rsiLast, 0)} statt ${fmtN(div.rsiPrev, 0)}` });
  }

  if (tv.adx != null) {
    out.push({ warn: tv.adx < 20, kind: 'adx', adx: tv.adx,
      txt: tv.adx < 20 ? `ADX ${fmtN(tv.adx)} — Trend verliert Struktur` : `ADX ${fmtN(tv.adx)} — Struktur intakt` });
  }

  // Abstand zur Regime-Linie in ATR: „wie weit bis zum Bruch", vergleichbar
  // über Papiere hinweg (Prozent wäre bei volatilen Werten irreführend).
  const atr = tv.atr ?? (tv.atrp != null && close != null ? tv.atrp / 100 * close : null);
  for (const [lbl, sma] of [['SMA50', tv.sma50], ['SMA200', tv.sma200]]) {
    if (close == null || sma == null || !atr) continue;
    const d = (close - sma) / atr;
    out.push({ warn: Math.abs(d) < 1, kind: lbl === 'SMA200' ? 'sma200' : 'sma50', lbl, dist: d,
      txt: `Abstand zur ${lbl}: ${fmtN(Math.abs(d))} ATR ${d >= 0 ? 'darüber' : 'darunter'}` });
  }
  return out;
}

/* ── Fazit-Satz ───────────────────────────────────────────────────────────────
 * Ersetzt den früheren „Frühwarnung, keine Prognose"-Absatz: statt eines
 * Disclaimers eine Aussage, die alles darüber zusammenfasst. Bewusst
 * BESCHREIBEND formuliert („mahnt zur Vorsicht", „zieht noch nicht mit") und
 * nie vorhersagend — die Einordnung steckt damit in der Wortwahl statt in
 * einem eigenen Absatz.
 */
const LEVEL_NOUN = { regime: 'das Regime', trend: 'die Trend-Ebene', momentum: 'das Momentum' };

function trendSummary(b, age, frag, st) {
  const num = `${b.score > 0 ? '+' : b.score < 0 ? '−' : ''}${Math.abs(b.score)}`;
  if (b.neutral) {
    return `Kein klarer Trend: die Ebenen tragen sich gegenseitig nicht, das Bias liegt bei ${num}.`;
  }

  const want = b.sign > 0 ? 'up' : 'dn';
  const dirWord = b.sign > 0 ? 'Aufwärts' : 'Abwärts';
  let s = `${dirWord}trend${age ? ` seit ${age.label}` : ''}`;

  // Einigkeit der drei Ebenen
  const known = BIAS_LEVELS.filter(([k]) => b.dirs[k]);
  const agree = known.filter(([k]) => b.dirs[k] === want);
  const off   = known.filter(([k]) => b.dirs[k] !== want);
  if (off.length === 0) s += ', alle drei Ebenen einig';
  else if (agree.length >= 2) {
    const [k] = off[0];
    s += `, aber ${LEVEL_NOUN[k]} ${b.dirs[k] === 'flat' ? 'ist neutral' : 'zieht noch nicht mit'}`;
  } else if (agree.length === 1) s += `, getragen nur von ${LEVEL_NOUN[agree[0][0]]}`;
  else s += ', die Ebenen widersprechen sich';

  // Reifegrad aus der gemessenen Historie (nur wenn Richtung dazu passt)
  if (st?.percentile != null && st.current?.dir === b.sign) {
    s += ` und länger als ${st.percentile}% der bisherigen ${dirWord}phasen`;
  }

  // Stärkste Einschränkung, nach Gewicht sortiert
  const warn = ['div', 'adx', 'sma200', 'sma50']
    .map((k) => frag.find((f) => f.warn && f.kind === k)).find(Boolean);
  let tail = '';
  if (warn?.kind === 'div') {
    tail = warn.div.kind === 'bear'
      ? `die bearishe Divergenz am letzten Hoch (${deDate(warn.div.date)}) mahnt zur Vorsicht`
      : `die bullishe Divergenz am letzten Tief (${deDate(warn.div.date)}) stützt gegen den Trend`;
  } else if (warn?.kind === 'adx') {
    tail = `ADX ${fmtN(warn.adx, 0)}, die Struktur lässt nach`;
  } else if (warn) {
    tail = `der Kurs steht nur ${fmtN(Math.abs(warn.dist))} ATR ${warn.dist >= 0 ? 'über' : 'unter'} der ${warn.lbl}`;
  } else if (off.length === 0) {
    // „Struktur intakt" nur, wenn es nichts anderes zu sagen gibt — hängt man
    // es an eine bereits genannte Uneinigkeit, widerspricht es sich selbst.
    tail = 'Struktur intakt';
  }

  return `${s}${tail ? ` — ${tail}` : ''}.`;
}

/* ── SMA200-Trend (Trend-Tab) ────────────────────────────────────────────────
 * Ø-Wachstum der 200-Tage-Linie plus Richtungspfeil für den letzten Monat.
 * Währungsfrei — jede Zahl hier ist ein Verhältnis zweier Punkte derselben
 * Reihe, die Bar-Währung kürzt sich weg (deshalb kein barsDisplayFactor).
 */
/* 200er-Trend (lib/trend200.js, Spalte „200er“): Kurslage und Richtung der Linie zusammen, in einem Satz. */
function trend200Line(c) {
  const t = trend200(c);
  if (!t?.known) return '';
  const s = T200_STATE[t.state];
  return `<p class="tb-hint"><b class="${s.tone === 'warn' ? 'qe-warn' : s.tone}">${s.label}.</b> ${t.proxy ? s.text.replace('SMA200', lineName(anchorOf(c))) : s.text}${t.fading ? ' Die Linie flacht ab.' : ''}${t.over ? ` Der Kurs steht mehr als ${T200.over} % darüber, dort waren die Ausschläge in beide Richtungen deutlich größer.` : ''}</p>`;
}

function renderSma200Block(c) {
  const a = c.swing_analysis;
  const t = sma200Trend(a);
  const headline = `<h4 class="pv-subhead">SMA200-Trend</h4>${trend200Line(c)}`;

  if (!t) {
    if (shortNote(c)) return `${headline}
      <p class="tb-hint">Für die SMA200 fehlen noch Handelstage, das Wachstum je Monat gibt es deshalb noch nicht.</p>`;
    const src = isUsTicker(c) ? 'TD' : 'YF';
    return `${headline}
      <p class="tb-hint">Noch keine Tageskerzen geladen. Der 1-Jahres-Abruf im
      <b>Perf.</b>-Tab („1J ${src}") liefert die SMA-Reihen — erst daraus lässt sich
      das Wachstum der 200-Tage-Linie rechnen. Der TradingView-Wert in der
      Preis-Ansicht ist nur der Momentwert und trägt keine Richtung.</p>`;
  }

  // fmtN formatiert deutsch (Komma) wie überall sonst im Sheet.
  const pct = (v, d = 2) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v), d)}%`);
  const tone = t.dir === 'up' ? 'pos' : t.dir === 'down' ? 'neg' : '';
  const arrow = SMA_DIR_GLYPH[t.dir] ?? '·';
  const srcTxt = t.source === 'yahoo' ? 'Yahoo' : t.source === 'twelvedata' ? 'TwelveData' : 'Kerzen';

  return `${headline}
    <div class="tb-stats">
      ${trendStat('Richtung 1M', `${arrow} ${SMA_DIR_LABEL[t.dir] ?? '—'}`,
        `${pct(t.chg1mPct)} über ${MONTH_BARS} Handelstage · Band ±${fmtN(SIDE_BAND_PCT)}%`, tone)}
      ${trendStat('Ø Wachstum', `${pct(t.avgMonthlyPct)}`,
        `je Monat · ${pct(t.avgDailyPct, 3)} je Handelstag`, t.avgMonthlyPct >= 0 ? 'pos' : 'neg')}
      ${trendStat('3 Monate', pct(t.chg3mPct), 'Veränderung der SMA200')}
      ${trendStat('Fenster', `${t.days} T`,
        `${pct(t.totalPct, 1)} gesamt · ${srcTxt}${t.fromDate ? ` ab ${deDate(t.fromDate)}` : ''}`)}
    </div>
    ${explain(`Eine steigende SMA200 unter dem Kurs ist ein getragener Aufwärtstrend. Fällt die Linie,
    steht dieselbe Kursposition in einem absteigenden Umfeld.`, 'Wie lesen?')}`;
}

/* ── SMA Trend Strength (Trend-Tab, seit 26.11.2026) ───────────────────────────
 * Score 0–100 aus vier Komponenten (lib/sma-trend-score.js), alles prozentual. Balken je Komponente,
 * darunter die Rohwerte: Steigung jeder SMA über 20 Handelstage, Separation, Stabilität, Historie.
 */
function renderSmaScoreBlock(c) {
  const t = smaTrendScore(c);
  const headline = '<h4 class="pv-subhead">SMA Trend Strength</h4>';
  if (!t) return `${headline}<p class="tb-hint">Braucht SMA20, SMA50 und SMA200 aus den TV-Daten.</p>`;
  const W = SMA_TS.W, st = TREND_STATUS[t.status];
  const pct = (v, d = 2) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v), d)}%`);
  const bar = (label, pts, max, val) => `<div class="smts-bar"><span>${label}</span>
      <span class="smts-bar__track"><span class="smts-bar__fill${pts == null ? ' is-na' : ''}" style="width:${pts == null ? 0 : Math.round((pts / max) * 100)}%"></span></span>
      <span class="smts-bar__val">${pts == null ? '—' : `${Math.round(pts)}/${max}`}${val ? ` · ${val}` : ''}</span></div>`;
  const hist = t.src ? `${t.histDays} Handelstage · ${t.src}` : 'keine Historie';
  return `${headline}
    <div class="tb-stats">
      ${trendStat('Score', `<span style="color:var(${st?.tone ?? '--text'})">${t.partial ? '~' : ''}${t.score}</span>`, st?.label ?? '')}
      ${trendStat('SMA50 · 20 T', pct(t.slopes[50]), 'Steigung (y-Achse der Trend Map)', t.slopes[50] >= 0 ? 'pos' : 'neg')}
      ${trendStat('SMA200 · 20 T', pct(t.slopes[200]), 'Steigung', t.slopes[200] >= 0 ? 'pos' : 'neg')}
      ${trendStat('Separation', pct(t.sep, 1), 'SMA20 gegenüber SMA200', t.sep >= 0 ? 'pos' : 'neg')}
    </div>
    <div class="smts-bars">
      ${bar('Alignment', t.parts.align, W.align, '')}
      ${bar('Slope', t.parts.slope, W.slope, `S20 ${pct(t.slopes[20], 1)} · S100 ${pct(t.slopes[100], 1)}`)}
      ${bar('Separation', t.parts.sep, W.sep, '')}
      ${bar('Stabilität', t.parts.stab, W.stab, t.stabN ? `${t.stabDays}/${t.stabN} T` : '')}
    </div>
    ${explain(`Alignment = bullische Reihenfolge SMA20 &gt; 50 &gt; 100 &gt; 200 (Anteil geordneter Paare) ·
    Slope = Steigung je SMA über 20 Handelstage, volle Punkte ab +${[20, 50, 100, 200].map((n) => fmtN(SMA_TS.SLOPE_CAP[n], 1)).join(' / ')} % (SMA20/50/100/200) ·
    Separation voll ab +${SMA_TS.SEP_CAP} % · Stabilität = Tage mit bullischer Struktur.
    Historie: ${hist}${t.extrapolated ? ', Steigung auf 20 Tage hochgerechnet' : ''}${t.partial ? ` — Score auf ${t.max} verfügbare Punkte normiert, deshalb „~“` : ''}.
    Die Reihe wächst mit jeder TV-Anreicherung um einen Handelstag; geladene Tageskerzen liefern sie sofort.`)}`;
}

/* Momentum-Einstieg (lib/momentum-entry.js, seit 21.12.2026), wie Spalte „ME“ der Standard-Ansicht: Stufe, Pflichten,
   Balken je Baustein. Nur Prozentwerte — die Lib rechnet in TV-Währung, das Sheet zeigt Preise in EUR. */
function renderQEntryBlock(c) {
  const q = momentumEntry(c);
  const headline = '';
  if (!q) return `${headline}<p class="tb-hint">Braucht TV-Schluss und mindestens 10 Handelstage.</p>`;
  const tone = { strong: 'pos', good: 'pos', near: 'qe-warn', lurk: 'qe-ai', none: '' }[q.level];
  const pct = (v, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v), d)}%`);
  const bar = (p) => `<div class="smts-bar"><span>${p.label}</span>
      <span class="smts-bar__track"><span class="smts-bar__fill${p.missing ? ' is-na' : ''}" style="width:${Math.max(0, Math.round((p.pts / p.max) * 100))}%"></span></span>
      <span class="smts-bar__val">${p.missing ? '—' : `${p.pts < 0 ? '−' : ''}${fmtN(Math.abs(p.pts), 0)}/${p.max}`}</span><span class="smts-bar__note">${p.note}</span></div>`;
  const gates = q.gates.map((g) => `<span class="qe-gate ${g.ok ? 'is-ok' : 'is-miss'}">${g.ok ? '✓' : '✗'} ${g.label}</span>`).join('');
  const verdict = q.level === 'lurk'
    ? `Stufe <b>lauert</b>: ruhiger Rücksetzer (Qualitäts-Einstieg ${q.qe?.score}), aber noch nicht gedreht — erst über der EMA20 wird daraus ein Einstieg.`
    : q.level !== 'none'
    ? `Stufe <b>${ME_LEVEL[q.level].label}</b>: alle Pflichten erfüllt, ${q.score} von 100 Punkten.`
    : q.pass ? `Alle Pflichten erfüllt, aber nur ${q.score} Punkte (ab ${ME.levels.near} „nahe“).`
    : `Kein Einstieg im Sinne des Indikators: ${q.gates.filter((g) => !g.ok).map((g) => g.label).join(', ')} nicht erfüllt.`;
  const notes = [
    q.earn != null ? `<span class="qe-gate is-miss">Earnings in ${q.earn} T</span>` : '',
    q.regimeWeak ? `<span class="qe-gate is-miss">Vorsicht, Markt schwach: nur ${Math.round(q.breadth50)} % über SMA50</span>` : '',
  ].join('');
  return `${headline}
    <div class="tb-stats">
      ${trendStat('M-Einstieg', `<span class="${tone}">${q.score}</span>`, q.level !== 'none' ? ME_LEVEL[q.level].label : 'kein Einstieg')}
      ${trendStat('Chance-Risiko', q.crv == null ? '—' : `${fmtN(Math.floor(q.crv * 10) / 10, 1)}:1`, q.room == null ? '' : `+${fmtN(q.room, 1)}% / −${fmtN(q.risk, 1)}%`)}
      ${trendStat('EMA20', q.dEmaAtr == null ? '—' : `${q.dEmaAtr >= 0 ? '+' : '−'}${fmtN(Math.abs(q.dEmaAtr), 1)} ATR`, 'Abstand')}
      ${trendStat('RSI', q.rsi == null ? '—' : fmtN(q.rsi, 0), `heiß ab ${ME.rsiHi}, voll ab ${ME.rsiHot}`)}
    </div>
    <div class="qe-gates">${gates}${notes}</div>
    <div class="smts-bars smts-bars--note">${q.parts.map(bar).join('')}</div>
    <p class="tb-hint">${verdict} Im Rückblick schlugen stark und gut den Durchschnitt nicht.</p>
    ${explain(`Gesucht ist der Rücksetzer im Aufwärtstrend, der gerade dreht: über steigender ${q.lineLabel}, zurück über der EMA20 mit
    steigendem Volumen, wenig Verkaufsvolumen auf dem Weg nach unten und Chance-Risiko bis zum nächsten Widerstand oder Kurshoch ab ${ME.crvZero}:1, voll ab
    ${ME.crvFull}:1. Eine fallende ${q.lineLabel} zieht Punkte ab.${q.quality < 100 ? ` Daten: ${q.quality} %.` : ''}
    Allzeithoch ${q.athDist == null ? '—' : pct(-q.athDist)}. Keine Kaufempfehlung.`)}`;
}

/* Technisches Tagesurteil von TradingView (Recommend.All), seit 25.12.2026 hier statt im Fund.-Tab unter der Substanz. Wie Spalte „TV·1T“. */
function renderTvRatingBlock(c) {
  const r = c.tv_data?.rating;
  if (r == null) return '';
  return `<h4 class="pv-subhead">TradingView-Technik (Tag)</h4>
    <div class="tb-stats">${trendStat('Urteil', `<span class="tv-rating tv-rating--${tvRatingClass(r)}">${tvRatingLabel(r)}</span>`, `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmtN(Math.abs(r), 2)} auf −1 bis +1`)}</div>
    <p class="tb-hint">Fasst gleitende Durchschnitte und Indikatoren wie RSI und MACD auf Tagesbasis zusammen. Keine Analystenmeinung, sagt nichts über Firma oder Preis.</p>`;
}

/* Kurze Historie (lib/short-history.js, seit 25.12.2026): ein Hinweis für alle Ersatzwerte im Reiter Trend. */
function renderShortBlock(c) {
  if (!isShort(c)) return '';
  const s = newScores(c).score, a = anchorOf(c);
  return `<p class="tb-hint tb-short"><b class="qe-warn">Kurze Historie: ${shortNote(c)}.</b></p>
    ${explain(`${s?.note ? `${s.note.replace('Ersatzwert: ', 'Score: ')}. ` : ''}${a?.src === 'Lage der Linien' ? 'Mit geladenen Tageskerzen wird die Richtung genauer. ' : ''}Im Rückblick sagten diese Werte die nächsten 3 Monate nach einem Börsengang nicht verlässlich voraus. In dieser Zeit schlossen 39 % der jungen Aktien in den USA und 23 % in Europa zwischendurch mindestens 20 % tiefer.`, 'Was das heißt')}`;
}

/* Vier Kennzahlen in einer Zeile: Score · ME · TW · 200er. */
function trendTiles(c) {
  const s = newScores(c).score, q = momentumEntry(c), t = trendRisk(c), l = trend200(c), st = l?.state ? T200_STATE[l.state] : null;
  const tile = (label, val, sub, cls = '') => `<div class="tb-tile"><span class="tb-tile__lbl">${label}</span><span class="tb-tile__val ${cls}">${val}</span><span class="tb-tile__sub">${sub}</span></div>`;
  return `<div class="tb-tiles">
    ${tile('Score', s?.total ?? '—', s?.level ?? 'kein Wert')}
    ${tile('ME', q?.score ?? '—', !q ? 'kein Wert' : q.level !== 'none' ? ME_LEVEL[q.level].label : 'kein Einstieg', q ? { strong: 'pos', good: 'pos', near: 'qe-warn', lurk: 'qe-ai', none: '' }[q.level] : '')}
    ${tile('TW', t?.score ?? '—', t?.score == null ? 'kein Wert' : t.level === 'off' ? 'kein Trend' : TW_LEVEL[t.level].short, t?.score == null ? '' : { ok: 'pos', tired: 'qe-warn', raised: 'neg', strong: 'neg', off: '' }[t.level])}
    ${tile(l?.proxy ? `SMA${l.n}` : '200er', l?.dist == null ? '—' : `${l.dist >= 0 ? '+' : '−'}${fmtN(Math.abs(l.dist), 0)}%`, st ? st.chip : 'kein Wert', st ? TONE_CLS[st.tone] : '')}
  </div>`;
}

/* Handelsregel, Fassung 2 (lib/trade-rules.js, seit 26.12.2026, David; seit 27.12.2026 oben im Reiter Entry): Urteil · drei Einstiegskriterien · Risikosteuerung (Branche, Überdehnung; seit 29.12.2026 ohne Einfluss auf das Urteil). Position und Stopp stehen in den Kacheln darunter. Keine Rechenwege auf der Karte, ab den Einstiegskriterien zugeklappt (`crit`),
   die stehen im Glossar (i-Knopf). Branche weist Sektor, Sub-Sektor, jedes Thema, These und Gesamtmarkt einzeln aus. */
// Lucide „triangle-alert“, lokal wie STANCE_FLAT.
const WARN_TRI = STANCE_FLAT.replace('<path d="M5 12h14"/>', '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>');
const RULE_ICON = { ok: () => icons.check, near: () => icons.check, stop: () => icons.xMark, warn: () => WARN_TRI, na: () => STANCE_FLAT };
const VOTE_CLS = (v) => (v == null ? 'na' : v > 0 ? 'ok' : v < 0 ? 'stop' : 'warn');
let ruleCtx = () => ({});   // { desk, themes } für die Branche im Risikoteil, gesetzt im Konstruktor
const pctD = (v, d = 0) => `${v < 0 ? '−' : '+'}${fmtN(Math.abs(v), d)} %`;
function rulePart(p) {
  const st = VOTE_CLS(p.vote), val = p.breadth != null ? `${fmtN(p.breadth, 0)} %` : '';
  const tag = p.text ?? (p.vote == null ? '' : FIT_WORD[p.vote]);
  const sub = p.kind === 'Gesamtmarkt' && p.dist != null ? `${p.index} ${pctD(p.dist, 1)} zur SMA200` : p.lead ? 'maßgeblich' : '';
  return `<li class="tb-env tb-env--${st}${p.lead ? ' is-lead' : ''}"><span class="tb-env__kind">${p.kind}</span>
      <span class="tb-env__name">${escProfile(p.name)}${sub ? `<small>${escProfile(sub)}</small>` : ''}</span>
      ${p.breadth != null ? `<span class="tb-env__val" title="Anteil der Aktien über SMA200"><b>${val}</b><i class="tb-env__bar"><i style="width:${Math.max(0, Math.min(100, p.breadth)).toFixed(0)}%"></i></i></span>` : `<span class="tb-env__tag">${escProfile(tag)}</span>`}</li>`;
}
function renderRuleBlock(c) {
  const x = tradeRule(c, marketRegime(regionOf(c.exchange)), ruleCtx());
  if (!x) return '';
  const k = comboOf(newScores(c).score?.total ?? null, momentumEntry(c), trendRisk(c));
  const cond = (q) => `<span class="tb-cond tb-cond--${q.ok == null ? 'na' : q.ok === 'near' ? 'near' : q.ok ? 'ok' : 'off'}"><small>${q.label}</small><b>${q.val ?? '—'}</b><small>${q.goal}</small></span>`;
  const row = (r) => `<li class="tb-rule tb-rule--${r.state}"><div class="tb-rule__top"><span class="tb-rule__ic" aria-hidden="true">${RULE_ICON[r.state]()}</span><b>${r.label}</b><span class="tb-rule__tag">${r.rating}</span></div>
      ${r.note ? `<p>${escProfile(r.note)}</p>` : ''}
      ${r.conds ? `<div class="tb-conds">${r.conds.map(cond).join('')}</div>` : ''}</li>`;
  const q = x.risk, e = q.env;
  const branch = `<div class="tb-rule tb-rule--${e.state}"><div class="tb-rule__top"><span class="tb-rule__ic" aria-hidden="true">${RULE_ICON[e.state]()}</span><b>Branche</b><span class="tb-rule__tag">${e.rating}</span></div>
      <ul class="tb-envs">${e.parts.map(rulePart).join('')}</ul></div>`;
  return `<section class="tb-rulecard tb-rulecard--${x.tone}">
    <div class="tb-rulecard__kick">Handelsregel${x.marketKnown ? '' : ' · ohne Marktlage'}<button type="button" class="tb-rulecard__info" data-rule-info aria-label="Berechnung im Glossar" title="Berechnung im Glossar">${icons.info}</button></div>
    <div class="tb-rulecard__title ${TONE_CLS[x.tone]}">${x.title}</div>
    <p>${escProfile(x.text)}</p>
    <details class="tb-rulecard__crit" data-tb-acc="crit"${TB_OPEN.has('crit') ? ' open' : ''}><summary><span>Einstiegskriterien</span><span class="rl-cell__dots" role="img" aria-label="${x.rules.map((r) => `${r.label} ${r.rating}`).join(', ')}">${x.rules.map((r) => `<i class="is-${r.state}"></i>`).join('')}</span>${icons.chevronDown}</summary>
    <ol class="tb-rules">${x.rules.map(row).join('')}</ol>
    <h4 class="tb-rulecard__h">Risikosteuerung</h4>
    ${branch}
    ${q.known ? `<p class="tb-hint"><b class="${q.over ? 'qe-warn' : ''}">Überdehnung ${q.over ? 'erhöht' : 'normal'}</b>${q.dist == null ? '' : `: ${pctD(q.dist)} zur ${q.line}`}${q.over ? ', kleiner einsteigen' : ''}</p>` : ''}
    ${k ? `<p class="tb-hint"><b class="${TONE_CLS[k.tone]}">Score, ME und TW: ${k.title}.</b> ${k.text}</p>` : ''}
    </details></section>`;
}

/* Trendwendegefahr (lib/trend-risk.js, seit 25.12.2026), wie Spalte „TW“. */
function renderTwBlock(c) {
  const t = trendRisk(c), head = '';
  if (!t) return '';
  if (t.score == null) return `${head}<p class="tb-hint">Zu wenige Daten (${t.quality} %). Mit geladenen Tageskerzen wird der Wert gerechnet.</p>`;
  const tone = { ok: 'pos', tired: 'qe-warn', raised: 'neg', strong: 'neg', off: '' }[t.level];
  const d = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}`);
  const bar = (p) => `<div class="smts-bar"><span>${p.label}</span>
      <span class="smts-bar__track"><span class="smts-bar__fill${p.missing ? ' is-na' : ''}" style="width:${Math.round((p.pts / p.max) * 100)}%"></span></span>
      <span class="smts-bar__val">${p.missing ? '—' : `${fmtN(p.pts, 0)}/${p.max}`}</span><span class="smts-bar__note">${p.note}</span></div>`;
  return `${head}
    <div class="tb-stats">
      ${trendStat('TW', `<span class="${tone}">${t.score}</span>`, TW_LEVEL[t.level].label)}
      ${trendStat('5 Tage', d(t.d5), 'nur aus Kursdaten')}
      ${trendStat('20 Tage', d(t.d20), 'nur aus Kursdaten')}
      ${trendStat('Daten', `${t.quality}%`, t.partial ? 'unvollständig' : 'vollständig genug')}
    </div>
    <div class="smts-bars smts-bars--note">${t.parts.map(bar).join('')}</div>
    <p class="tb-hint">Beschreibung, kein Verkaufssignal: Im Rückblick sagte ein hoher Wert keine Einbrüche voraus, die nicht schon die ATRP erklärt.</p>
    ${explain(`Hoch = mehr Warnzeichen. Ab ${TW.tired} erste Ermüdung, ab ${TW.raised} erhöht, ab ${TW.strong} stark.${t.level === 'off' ? ` Der Titel steht unter der SMA${t.t200.n}, es gibt also keinen Aufwärtstrend, der kippen könnte.` : ''}${t.capped ? ` Struktur, Momentum und Trendbruch zählen zusammen höchstens ${TW.capUnconfirmed}, weil weder Volumen noch Sektorvergleich sie bestätigen.` : ''}
    „Analysten“ ersetzt Gewinnrevisionen, für die es keine kostenlose Historie gibt.`)}`;
}

/* Sektor-Entwicklung (lib/sector-context.js, geladen über Aktion `sectorContext` in app.js beim Öffnen des
   Trend-Tabs): Aktie gegen Sub-Sektor- und Sektor-Median aus dem eigenen Bestand und gegen den Branchen-ETF
   (Korrelation/Beta der Tagesrenditen über 60 Tage, relative Stärke, Linie 6M). Nur Prozente. */
function sectorLineSVG(line, w = 600, h = 130) {
  if (!line?.length) return '';
  const vals = line.flatMap((p) => [p.s, p.e]);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08 || 1;
  const x = (i) => (i / (line.length - 1)) * w;
  const y = (v) => h - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * h;
  const path = (k) => line.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(' ');
  return `<svg class="sc-line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Aktie gegen Branchen-ETF, 6 Monate, Start = 100">
    <line class="sc-line__base" x1="0" y1="${y(100).toFixed(1)}" x2="${w}" y2="${y(100).toFixed(1)}"/>
    <path class="sc-line__etf" d="${path('e')}"/>
    <path class="sc-line__stock" d="${path('s')}"/>
  </svg>`;
}

function renderSectorBlock(c) {
  const head = '';
  if (!c.sector) return `${head}<p class="tb-hint">Kein Sektor hinterlegt (ETF oder ohne TV-Daten).</p>`;
  const sc = c._sc;
  if (!sc) return `${head}<p class="tb-hint">${c._sc_loading ? 'Lade Branchenvergleich …' : 'Branchenvergleich wird beim Öffnen des Tabs geladen.'}</p>`;
  if (sc.error) return `${head}<p class="tb-hint is-warn">${sc.error}</p>`;
  const { peers, etf, rel } = sc;
  const pct = (v) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v), 1)}%`);
  const cls = (v) => (v == null ? '' : v >= 0 ? 'pos' : 'neg');
  const v = sectorVerdict(rel, peers);

  const stats = `<div class="tb-stats">
    ${trendStat('Korrelation 60T', rel?.corr60 == null ? '—' : fmtN(rel.corr60, 2), v.tie ? `${v.tie} an der Branche` : 'kein ETF-Vergleich')}
    ${trendStat('Beta 60T', rel?.beta60 == null ? '—' : fmtN(rel.beta60, 2), rel?.beta60 == null ? '' : rel.beta60 > 1.2 ? 'schwankt stärker' : rel.beta60 < 0.8 ? 'schwankt schwächer' : 'wie die Branche')}
    ${trendStat('Rel. Stärke 3M', `<span class="${cls(v.rs3)}">${v.rs3 == null ? '—' : `${v.rs3 >= 0 ? '+' : '−'}${fmtN(Math.abs(v.rs3), 1)} pp`}</span>`, v.lead ? `${v.lead} als ${rel ? 'ETF' : 'Sub-Sektor'}` : '')}
    ${trendStat('Rang Sub-Sektor', peers.rank ? `${peers.rank.pos} / ${peers.rank.n}` : '—', peers.rank ? 'nach 3M im Bestand' : 'keine Peers im Bestand')}
  </div>`;

  const row = (label, n, get) => `<tr><th>${label}${n != null ? ` <span class="muted">· ${n}</span>` : ''}</th>${
    SC_HORIZONS.map((h) => { const x = get(h.key); return `<td class="num ${cls(x)}">${pct(x)}</td>`; }).join('')}</tr>`;
  const table = `<table class="sc-table">
    <thead><tr><th></th>${SC_HORIZONS.map((h) => `<th class="num">${h.label}</th>`).join('')}</tr></thead>
    <tbody>
      ${row(`<b>${c.symbol}</b>`, null, (k) => peers.self[k])}
      ${peers.sub.name && peers.sub.n ? row(peers.sub.name, peers.sub.n, (k) => peers.sub.med[k]) : ''}
      ${row(peers.sec.name, peers.sec.n, (k) => peers.sec.med[k])}
      ${rel ? row(etf.sym, null, (k) => rel.etfPerf[k]) : ''}
    </tbody></table>`;

  const chart = rel?.line?.length ? `<div class="sc-chart">${sectorLineSVG(rel.line)}
      <div class="sc-legend"><span class="sc-key sc-key--stock">${c.symbol}</span><span class="sc-key sc-key--etf">${etf.sym}</span>
      <span class="muted">6 Monate, Start = 100 · Stand ${rel.asOf}</span></div></div>` : '';

  const etfNote = !etf ? 'Für diesen Sektor ist kein Branchen-ETF hinterlegt.'
    : rel ? `Vergleich mit ${etf.label} über ${rel.days} gemeinsame Handelstage${isUsTicker(c) ? '' : ' (US-ETF als Näherung für einen Nicht-US-Titel)'}.`
    : sc.etfError ? `${etf.label}: ${sc.etfError}.`
    : sc.bars ? `${etf.label}: zu wenige gemeinsame Handelstage.` : `${etf.label}: erst mit geladenen Tageskerzen (Perf.-Chart).`;
  const read = v.tie === 'eng' ? 'Der Kurs folgt vor allem der Branche: Sektorwende = Kurswende, Einzelnachrichten wirken schwächer.'
    : v.tie === 'lose' ? 'Der Kurs läuft weitgehend eigenständig: titelspezifische Treiber (Zahlen, Nachrichten) dominieren.'
    : v.tie === 'mittel' ? 'Branche und Einzeltitel wirken beide auf den Kurs.' : '';
  return `${head}${stats}${table}${chart}
    ${read ? `<p class="tb-hint">${read}</p>` : ''}
    ${explain(`Peers = alle Titel desselben Sub-Sektors bzw. Sektors in Watchlist, Archiv, Export und Inbox (Median, Zahl hinter dem Namen). ${etfNote}`, 'Womit verglichen?')}`;
}

/* Trend Score kompakt mit Trend-Ampel (seit 27.12.2026, David): SMA Trend Strength (Wert im Ring des Reiters), vier Bausteine als Balken, daneben die Ampel.
   Rechenweg und Rohwerte stehen unter „SMA-Linien“. */
function trendScoreCard(c) {
  const t = smaTrendScore(c), tl = trendLight(c), txt = tl ? trendLightText(tl) : null;
  if (!t && !tl) return '';
  const st = t ? TREND_STATUS[t.status] : null, W = SMA_TS.W;
  const part = (label, pts, max) => `<div class="tb-tscore__part" title="${label} ${pts == null ? '—' : `${Math.round(pts)} von ${max}`}"><small>${label}</small><span class="smts-bar__track"><span class="smts-bar__fill${pts == null ? ' is-na' : ''}" style="width:${pts == null ? 0 : Math.round((pts / max) * 100)}%"></span></span></div>`;
  return `<section class="tb-tscore">
    <div class="tb-tscore__top"><div><div class="tb-rulecard__kick">Trend Score</div>
      <div class="tb-biascard__num"><span style="color:var(${st?.tone ?? '--text'})">${t ? `${t.partial ? '~' : ''}${t.score}` : '—'}</span> <small>${st?.label ?? 'SMA20, SMA50 oder SMA200 fehlt'}</small></div></div>
      ${tl ? `<span class="tb-tscore__tl" role="img" aria-label="Trend-Ampel: ${txt.join(' ')}">${trendLightSVG(tl)}</span>` : ''}</div>
    ${t ? `<div class="tb-tscore__parts">${part('Reihenfolge', t.parts.align, W.align)}${part('Steigung', t.parts.slope, W.slope)}${part('Abstand', t.parts.sep, W.sep)}${part('Stabilität', t.parts.stab, W.stab)}</div>` : ''}
    ${tl ? `<p class="tb-hint"><b>Trend-Ampel: ${txt[0]}.</b> ${txt.slice(1).join(' ')}</p>` : ''}
  </section>`;
}

/* Aufklappbare Zeilen im Reiter Trend unter Bias und Trend Score. */
function trendSections(c) {
  const q = momentumEntry(c), t = trendRisk(c), a = smaTrendScore(c), sc = c._sc, r = c.tv_data?.rating, st = c.st_sentiment;
  const pp = (v) => `${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v), 0)}`;
  const tw = renderTwBlock(c);
  const v = sc && !sc.error ? sectorVerdict(sc.rel, sc.peers) : null;
  const sec = !c.sector ? 'kein Sektor' : !sc ? (c._sc_loading ? 'lädt …' : '') : sc.error ? 'Fehler'
    : [v.rs3 == null ? null : `<span class="${v.rs3 >= 0 ? 'pos' : 'neg'}">${pp(v.rs3)} pp in 3M</span>`, sc.peers.rank ? `Rang ${sc.peers.rank.pos}/${sc.peers.rank.n}` : null].filter(Boolean).join(' · ') || '—';
  const miss = q ? q.gates.filter((g) => !g.ok).length : 0;
  return `<div class="tb-accs">
    ${trendAcc('me', 'Einstieg (ME)', !q ? '—' : [miss ? `${miss} ${miss === 1 ? 'Pflicht' : 'Pflichten'} offen` : 'alle Pflichten erfüllt', q.crv == null ? null : `CRV ${fmtN(Math.floor(q.crv * 10) / 10, 1)}`].filter(Boolean).join(' · '), renderQEntryBlock(c))}
    ${tw ? trendAcc('tw', 'Warnzeichen (TW)', t.score == null ? 'zu wenige Daten' : `${TW_LEVEL[t.level].label}${t.d5 ? ` · 5 T ${pp(t.d5)}` : ''}`, tw) : ''}
    ${trendAcc('sector', 'Sektor', sec, renderSectorBlock(c))}
    ${trendAcc('sma', 'SMA-Linien', a ? `Stärke ${a.partial ? '~' : ''}${a.score} · ${TREND_STATUS[a.status]?.label ?? ''}` : '—', renderSma200Block(c) + renderSmaScoreBlock(c))}
    ${trendAcc('mood', 'Technik und Stimmung', [r == null ? null : `TV ${tvRatingLabel(r)}`, st?.bullish != null ? `${fmtNum(st.bullish, 0)}% Bullen` : null].filter(Boolean).join(' · ') || '—', renderTvRatingBlock(c) + renderStocktwitsBlock(c))}
  </div>`;
}

function renderTrendTab(c) {
  const tv = c.tv_data;
  const b = tv ? computeBias(tv) : null;
  if (!b) {
    // Die Retail-Stimmung hängt nicht an den TV-Daten — sie bleibt auch ohne
    // berechenbares Bias sichtbar, sonst wäre der Tab hier komplett leer.
    return `<p class="pv-empty">Kein Bias berechenbar – „TV Daten" in der Subbar laden.</p>`
      + trendScoreCard(c) + trendTiles(c) + renderShortBlock(c) + trendSections(c);
  }

  const age  = b.neutral ? null : trendAge(tv, b.sign);
  const num  = `${b.score > 0 ? '+' : b.score < 0 ? '−' : ''}${Math.abs(b.score)}`;

  /* 2 · Ebenen-Aufschlüsselung */
  const weights = { regime: 40, trend: 35, momentum: 25 };
  const levels = BIAS_LEVELS.map(([key, label]) => {
    const v = b.levels[key];
    return `<div class="tb-level">
      <div class="tb-level__top">
        <span class="tb-level__dot bias-seg--${b.dirs[key] ?? 'flat'}"></span>
        <span class="tb-level__name">${label}</span>
        ${levelBar(v)}
        <span class="tb-level__val ${v == null ? '' : v >= 0 ? 'pos' : 'neg'}">${v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2)}</span>
        <span class="tb-level__w">${weights[key]}%</span>
      </div>
      <div class="tb-level__checks">${levelChecks(key, tv).join(' · ') || '—'}</div>
    </div>`;
  }).join('');

  const meta = `<div class="tb-meta">
    Volumen ×${b.volBoost}${b.volBoost > 1 ? ' (bestätigt)' : b.volBoost < 1 ? ' (dünn)' : ''}
    · Datenabdeckung ${Math.round(b.coverage * 100)}%</div>`;

  /* 3 · Ring-Legende — eingeklappt: der Text erklärt einmal, danach steht er
     nur im Weg. <details> statt eigenem Toggle, wie bei .pv-levels-details. */
  const legend = `<details class="tb-legend">
    <summary>Was der Ring zeigt</summary>
    <p>Drei Segmente im Uhrzeigersinn ab 12 Uhr: <b>Regime</b> → <b>Trend</b> → <b>Momentum</b>.
    Grün = aufwärts, rot = abwärts, grau = neutral. Ein durchgehend grüner Ring heißt,
    dass alle drei Ebenen einig sind; ein gemischter Ring zeigt, dass eine Ebene bereits
    dreht — ein frischer Ausbruch gegen ein noch negatives Regime liest sich als rot/grün/grün.
    Die Zahl daneben ist die gewichtete Summe (−100…+100), das Icon ihre Richtung.</p>
  </details>`;

  /* 4 · Historie (TwelveData) */
  const hist = c.swing_analysis?.bias_history;
  const bars = Array.isArray(c.swing_analysis?.ohlc)
    ? c.swing_analysis.ohlc.map((o) => ({ date: o.date, open: o.o, high: o.h, low: o.l, close: o.c, volume: o.v }))
    : null;

  // Vor dem Historien-Block berechnet, weil der Fazit-Satz unten den Reifegrad
  // mitnimmt.
  const st = hist?.series?.length ? regimeStats(hist.series) : null;

  let histBlock, histStats = '';
  if (hist?.series?.length) {
    const cur = st?.current;
    const dirTxt = cur ? (cur.dir > 0 ? 'bullish' : 'bearish') : '—';
    /* Live-Bias und Verlaufsende können auseinanderlaufen: tv_data ist von
       heute, der letzte TD-Bar oft einen Tag oder mehr älter. Das kommentarlos
       nebeneinander zu stellen (Kopf „bullish", Historie „bearish seit …")
       wäre irreführend — also benennen. */
    const mismatch = cur && !b.neutral && cur.dir !== b.sign;
    histBlock = `
      <h4 class="pv-subhead">Bias-Verlauf · ${hist.series.length} Handelstage</h4>
      ${mismatch ? `<p class="tb-hint is-warn">Der Verlauf endet am ${deDate(hist.to)}
        ${dirTxt}, das aktuelle Bias oben ist ${b.sign > 0 ? 'bullish' : 'bearish'} —
        die Wende liegt nach dem letzten geladenen Kurstag. Verlauf neu laden für
        ein aktuelles Alter.</p>` : ''}
      ${biasSparkSVG(hist.series)}
      <div class="tb-spark__axis"><span>${deDate(hist.from)}</span><span>${deDate(hist.to)}</span></div>`;
    histStats = `<div class="tb-stats">
        ${trendStat('Gemessenes Alter', cur ? `${cur.days} T` : '—', cur ? `${dirTxt} seit ${deDate(cur.start)}` : '')}
        ${trendStat('Reifegrad', st?.percentile != null ? `${st.percentile}%` : '—',
          st?.percentile != null ? `länger als ${st.percentile}% der bisherigen ${dirTxt}en Phasen` : 'keine Vergleichsphase')}
        ${trendStat('Ø-Dauer', `${st?.avgBull != null ? Math.round(st.avgBull) : '—'} / ${st?.avgBear != null ? Math.round(st.avgBear) : '—'} T`,
          `bull / bear · ${st?.countBull ?? 0} + ${st?.countBear ?? 0} Phasen`)}
        ${trendStat('Richtungswechsel', `${st?.flips ?? 0}`, 'im Auswertungsfenster')}
        ${trendStat('Marktstruktur', STRUCT_LABEL[c.swing_analysis.structure] ?? '—', 'aus den Swing-Punkten')}
      </div>`;
  } else if (isUsTicker(c) || yahooChartSymbol(c) != null) {
    const src = isUsTicker(c) ? 'TwelveData' : 'Yahoo';
    histBlock = `<h4 class="pv-subhead">Bias-Verlauf</h4>
      <p class="tb-hint">Noch keine Tageskerzen geladen.</p>
      <button class="btn btn-sm btn-secondary" id="tb-load">${icons.candlestick} Verlauf laden (${src})</button>`;
  } else {
    // Übrig bleiben Titel ohne auflösbares Yahoo-Suffix — praktisch nur
    // Euronext-Notierungen ohne `yahoo_symbol`, weil unser kanonischer Code
    // Paris/Amsterdam/Brüssel zusammenfasst und Yahoo sie trennt.
    histBlock = `<h4 class="pv-subhead">Bias-Verlauf</h4>
      <p class="tb-hint">Für diesen Titel fehlt das Yahoo-Symbol samt Börsensuffix
      (z. B. <code>.PA</code> oder <code>.AS</code>) — ohne das lassen sich keine
      Tageskerzen holen. Im Abschnitt „Links" lässt sich die Yahoo-URL ergänzen.
      Das Trendalter oben bleibt so lange die Untergrenze aus den
      Performance-Fenstern.</p>`;
  }

  /* 6 · Fragilität */
  const frag = fragilityItems(c, tv, bars);
  const fragBlock = {
    summary: `<p class="tb-summary">${trendSummary(b, age, frag, st)}</p>`,
    list: frag.length ? `<h4 class="pv-subhead">Fragilität</h4>
      <ul class="tb-frag">${frag.map((f) => `<li class="${f.warn ? 'is-warn' : ''}">${f.warn ? '⚠' : '·'} ${f.txt}</li>`).join('')}</ul>` : '',
  };

  /* Bias-Karte (seit 27.12.2026, David): Ring, Zahl, Alter, Fazit und Verlauf offen, Ebenen und Kennzahlen darunter aufklappbar. */
  const word = biasLabel(b.score), tone = b.neutral ? '' : b.sign > 0 ? 'pos' : 'neg';
  const biasCard = `<section class="tb-biascard">
    <div class="tb-biascard__top"><span class="tb-biascard__ring">${biasRingSVG(b, { size: 56, icon: b.sign > 0 ? icons.bull : icons.bear })}</span>
      <div><div class="tb-rulecard__kick">Bias</div><div class="tb-biascard__num ${tone}">${num} <small>${word}${age ? ` · ${b.sign > 0 ? 'auf' : 'ab'} seit ${age.label}` : ''}</small></div></div></div>
    ${fragBlock.summary}
    ${histBlock}
    ${trendAcc('bias', 'Bias im Einzelnen', `${b.volBoost !== 1 ? `Volumen ×${b.volBoost} · ` : ''}${frag.filter((f) => f.warn).length || 'keine'} Warnung${frag.filter((f) => f.warn).length === 1 ? '' : 'en'}`,
    `<div class="tb-levels">${levels}${meta}</div>` + legend + histStats + fragBlock.list)}
  </section>`;
  return biasCard + trendScoreCard(c) + trendTiles(c) + renderShortBlock(c) + trendSections(c);
}

const STRUCT_LABEL = { up: '▲ Aufwärts (HH/HL)', down: '▼ Abwärts (LH/LL)', range: '↔ Seitwärts' };

/* ── StockTwits: Retail-Stimmung ──────────────────────────────────────────────
   Bewusst unter dem Bias-Block, aber klar abgesetzt: das hier ist die Meinung
   der Menge, kein Qualitätsmaß und kein Score. Es wird deshalb nirgends mit den
   TV-Ebenen verrechnet — es steht daneben und darf ihnen widersprechen.
   Die Sparkline teilt sich die Grafik mit dem Bias-Verlauf darüber (Nulllinie =
   50% neutral), damit beide Verläufe in derselben Bildsprache lesbar sind. */
function renderStocktwitsBlock(c) {
  const head = `<h4 class="pv-subhead">Retail-Stimmung · StockTwits</h4>`;
  const s = c.st_sentiment;

  if (c._st_loading) return head + `<p class="tb-hint">Lade Bull/Bear-Quote …</p>`;

  if (!s) {
    if (!isUsTicker(c)) {
      return head + `<p class="tb-hint">Nur für US-Titel: StockTwits führt für
        europäische Notierungen keine Sentiment-Reihe.</p>`;
    }
    return head + `<p class="tb-hint">Öffentliche Bull/Bear-Quote der letzten
      ~60 Tage — zeigt, ob die Netz-Stimmung den Kurs bestätigt oder ihm
      widerspricht.</p>
      <button class="btn btn-sm btn-secondary" id="st-load">${icons.messageSquare} Stimmung laden (StockTwits)</button>`;
  }

  if (s.unsupported) {
    return head + `<p class="tb-hint">Nur für US-Titel: StockTwits führt für
      europäische Notierungen keine Sentiment-Reihe.</p>`;
  }
  if (s.error) {
    return head + `<p class="tb-hint is-warn">${s.error}</p>
      <button class="btn btn-sm btn-secondary" id="st-load">${icons.messageSquare} Erneut versuchen</button>`;
  }

  const bullCls = s.bullish >= 50 ? 'pos' : 'neg';
  const dCls    = s.delta7 == null ? '' : s.delta7 >= 0 ? 'pos' : 'neg';
  const dTxt    = s.delta7 == null ? '—'
    : `${s.delta7 >= 0 ? '+' : '−'}${fmtNum(Math.abs(s.delta7), 1)} pp`;

  /* Bull/Bear-Prozent (0…100, neutral 50) auf die Bias-Skala (−100…+100,
     neutral 0) mappen, damit dieselbe Sparkline-Funktion greift. */
  const spark = s.series?.length
    ? biasSparkSVG(s.series.map((v) => ({ b: (v - 50) * 2 })))
    : '';

  const extremeHint = s.extreme
    ? `<p class="tb-hint is-warn">Die Menge steht mit ${fmtNum(s.bullish, 0)}%
       ${s.extreme === 'bull' ? 'bullish' : 'bearish'} sehr einseitig. Einseitige
       Retail-Positionierung ist historisch eher Kontra-Indikator als Bestätigung —
       als Warnsignal lesen, nicht als Rückenwind.</p>`
    : '';

  return head + spark + `
    <div class="tb-stats">
      ${trendStat('Bullen', `${fmtNum(s.bullish, 1)}%`, `${fmtNum(s.bearish, 1)}% bearish`, bullCls)}
      ${trendStat('Ø 7 Tage', s.avg7 == null ? '—' : `${fmtNum(s.avg7, 1)}%`,
        s.avg30 == null ? '' : `Ø 30 T ${fmtNum(s.avg30, 1)}%`)}
      ${trendStat('Momentum', dTxt, 'heute vs. Ø 7 Tage', dCls)}
    </div>
    ${extremeHint}
    <p class="tb-hint">${s.days} Tage Reihe${s.date ? ` bis ${deDate(s.date)}` : ''} ·
      Stimmung der StockTwits-Nutzer, kein Qualitätsmaß — sie fließt in keinen Score ein.</p>
    <button class="btn btn-sm btn-secondary" id="st-load">${icons.refreshCw} Aktualisieren</button>`;
}

/* ── Tab: Forecast ────────────────────────────────────────────────────────────
 * Drei Szenarien über 6 Monate (Spec: docs/FORECAST_SPEC.md). Die Rechnung liegt
 * in `tv-forecast.js` und ist währungsfrei — hier wird alles VORHER in die
 * Anzeigewährung gebracht, sonst mischen sich Bar-Währung (Yahoo/TD), EUR (LS)
 * und Börsenwährung (TV) im selben Chart:
 *   - Bars  → `barsDisplayFactor`
 *   - LS    → `lsDisplayFactor`
 *   - tv_data steht in `disp.tv` bereits umgerechnet.
 */

// Alle Eingänge des Modells in Anzeigewährung, plus die Zusatzlinien.
function forecastInput(c, disp) {
  const tv = disp.tv;
  if (!tv) return null;
  const lsF = lsDisplayFactor(disp);
  const lsPrice = (c.ls_quote?.price != null && lsF != null) ? c.ls_quote.price * lsF : null;
  const p0 = lsPrice ?? tv.close_1m ?? tv.close ?? null;
  if (p0 == null) return null;

  const a = c.swing_analysis;
  const barsF = barsDisplayFactor(disp, a);
  const zoneMids = (list) => (barsF == null || !Array.isArray(list) ? [] : list.map((z) => z.mid * barsF));

  // Bremslevel: Swing-Zonen (echte, mehrfach getestete Kurse) + die TV-Extreme.
  // 52W-Hoch bremst, ATH ist die Wand dahinter; nach unten spiegelbildlich.
  const resistances = [...zoneMids(a?.resistance), tv.high_1m, tv.high_3m, tv.high_6m, tv.price_52_week_high];
  const supports    = [...zoneMids(a?.support),    tv.low_1m,  tv.low_3m,  tv.low_6m];

  const fv = fairValue(tv, lsPrice != null ? { price: lsPrice } : {});

  /* Analysten-Kursziel: TV zuerst (steckt schon in `disp.tv`, also bereits in
     Anzeigewährung), sonst ein nachgeladenes Yahoo-Ergebnis. Yahoo liefert
     seine eigene Währung mit — die muss umgerechnet werden, sonst stünde ein
     EUR-Ziel neben einem USD-Kurs. Geht das nicht (nur USD↔EUR haben wir),
     fällt das Ziel weg statt falsch dazustehen. */
  const conv = (raw) => {
    if (!raw) return null;
    const f = raw.source === 'tv' ? 1 : curDisplayFactor(disp, raw.currency);
    if (f == null) return null;
    const x = (v) => (v == null ? null : v * f);
    return { ...raw, mean: x(raw.mean), high: x(raw.high), low: x(raw.low), median: x(raw.median) };
  };
  const shown = analystTargets(c, tv);
  const analyst = conv(shown);
  // Yahoo als zweite Meinung — nur wenn oben gerade TV steht, sonst wäre es
  // dieselbe Zahl zweimal.
  const analystYh = conv(yahooExtra(c, shown));

  return {
    p0, lsPrice, barsF, analyst, analystYh,
    fc: buildForecast({
      tv, p0,
      biasScore: computeBias(c.tv_data)?.score ?? 0,
      resistances, supports,
      cap: tv.high_all ?? null,
      floor: tv.price_52_week_low ?? null,
    }),
    ath: tv.high_all ?? null,
    low52: tv.price_52_week_low ?? null,
    fair: fv?.error ? null : (fv?.fair_price ?? null),
  };
}

/** Prognose-Score eines Titels für die Tabelle: dieselben Eingänge wie der Reiter „Prog.“, je TV-, LS- und Kerzenstand einmal gerechnet. */
const PROG_CACHE = new WeakMap();
export function prognoseOf(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const hit = PROG_CACHE.get(tv), ls = c.ls_quote?.price ?? null, eb = eurBasisFactor(c), fx = resolveFx();
  if (hit && hit.ls === ls && hit.sw === c.swing_analysis && hit.yh === c.yh_targets && hit.eb === eb && hit.fx === fx) return hit.r;
  const r = forecastScore(forecastInput(c, CandidateDetail.prototype.displayInfo.call({}, c)));
  PROG_CACHE.set(tv, { ls, sw: c.swing_analysis, yh: c.yh_targets, eb, fx, r });
  return r;
}

const FC_CLS = { breakout: 'pos', status: 'muted', breakdown: 'neg' };
const FC_COLOR = { breakout: '--pos', status: '--muted', breakdown: '--neg' };
/** Historie im Forecast-Chart: ~3 Monate Handelstage. */
const FC_HISTORY_BARS = 66;

/**
 * Series-Primitive für die Fächer-Fläche (Lightweight Charts v4). Zeichnet zwei
 * Polygone — Breakout↔Status Quo und Status Quo↔Breakdown — unter den Linien.
 *
 * Die Pixel werden bei JEDEM Zeichnen neu aus Zeit/Preis geholt, sonst hinge
 * die Fläche beim Zoomen und Scrollen fest. Punkte, deren Zeit gerade nicht auf
 * der Achse liegt, fallen still heraus.
 */
function forecastFanPrimitive(seriesData, colors) {
  let chart = null;
  let series = null;

  const coords = (data) => {
    const ts = chart?.timeScale();
    if (!ts || !series) return null;
    return data.map((p) => {
      const x = ts.timeToCoordinate(p.time);
      const y = series.priceToCoordinate(p.value);
      return (x == null || y == null) ? null : { x, y };
    });
  };

  const band = (ctx, a, b, fill, hr, vr) => {
    // Nur Indizes, an denen BEIDE Ränder eine Koordinate haben — sonst entstünde
    // ein Polygon, das quer durch den Chart springt.
    const pairs = a.map((p, i) => (p && b[i] ? [p, b[i]] : null)).filter(Boolean);
    if (pairs.length < 2) return;
    ctx.beginPath();
    pairs.forEach(([p], i) => (i ? ctx.lineTo(p.x * hr, p.y * vr) : ctx.moveTo(p.x * hr, p.y * vr)));
    for (let i = pairs.length - 1; i >= 0; i--) ctx.lineTo(pairs[i][1].x * hr, pairs[i][1].y * vr);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const renderer = {
    draw(target) {
      const up = coords(seriesData.breakout ?? []);
      const st = coords(seriesData.status ?? []);
      const dn = coords(seriesData.breakdown ?? []);
      if (!up || !st || !dn) return;
      target.useBitmapCoordinateSpace(({ context, horizontalPixelRatio: hr, verticalPixelRatio: vr, bitmapSize }) => {
        const x = chart?.timeScale()?.timeToCoordinate(colors.anchor);
        /* Analysten-Fächer zuerst, damit der Szenario-Fächer darüber liegt:
           Fläche zwischen Tief- und Hoch-Pfad plus deren gestrichelte Kanten.
           Ohne die Kanten wäscht die Fläche aus — Analystenspannen reichen oft
           über den sichtbaren Bereich hinaus. */
        if (colors.analyst) {
          const hi = coords(seriesData.analystHi ?? []);
          const lo = coords(seriesData.analystLo ?? []);
          if (hi && lo) {
            band(context, hi, lo, colors.analyst.fill, hr, vr);
            context.save();
            context.setLineDash([3 * hr, 3 * hr]);
            context.strokeStyle = colors.analyst.edge;
            context.lineWidth = Math.max(1, hr);
            for (const path of [hi, lo]) {
              context.beginPath();
              let started = false;
              for (const pt of path) {
                if (!pt) continue;
                if (started) context.lineTo(pt.x * hr, pt.y * vr);
                else { context.moveTo(pt.x * hr, pt.y * vr); started = true; }
              }
              if (started) context.stroke();
            }
            context.restore();
          }
        }
        band(context, up, st, colors.up, hr, vr);
        band(context, st, dn, colors.dn, hr, vr);
        // Trennlinie „hier endet die Messung": ohne sie ist im Chart nicht zu
        // sehen, wo die letzte echte Kerze steht und die Rechnung anfängt.
        if (x == null) return;
        context.save();
        context.beginPath();
        context.setLineDash([4 * hr, 4 * hr]);
        context.strokeStyle = colors.edge;
        context.lineWidth = Math.max(1, hr);
        context.moveTo(x * hr, 0);
        context.lineTo(x * hr, bitmapSize.height);
        context.stroke();
        context.restore();
      });
    },
  };
  const view = { renderer: () => renderer, zOrder: () => 'bottom' };

  return {
    attached(param) { chart = param.chart; series = param.series; },
    detached() { chart = null; series = null; },
    updateAllViews() { /* Koordinaten entstehen beim Zeichnen */ },
    paneViews() { return [view]; },
  };
}

function forecastRow(s) {
  // `atBound` = der Pfad hat ATH bzw. 52W-Tief erreicht; dahinter läuft er nur
  // noch im Zeitlupentempo weiter (BEYOND_BOUND_SLOPE), steht aber nicht still.
  const note = s.brake == null ? 'freier Lauf'
    : s.atBound ? `${s.mult >= 0 ? 'ATH' : '52W-Tief'} ${fmtNum(s.brake)} erreicht`
      : `gebremst ${fmtNum(s.brake)}`;
  const cls = FC_CLS[s.key];
  return `<div class="fc-row fc-row--${s.key}">
    <span class="fc-row__dot fc-row__dot--${cls}"></span>
    <div class="fc-row__id"><b>${s.label}</b><small>${note}</small></div>
    <div class="fc-row__val"><b>${fmtNum(s.target)}</b><small class="${s.changePct >= 0 ? 'pos' : 'neg'}">${fmtPct(s.changePct)}</small></div>
    <div class="fc-row__prob"><b>${s.prob == null ? '—' : `${Math.round(s.prob)}%`}</b><small>P</small></div>
  </div>`;
}

function renderForecastTab(c, disp, fi) {
  const tv = disp.tv;
  if (!tv) return `<p class="pv-empty">Keine TV-Daten – „TV Daten“ in der Tabelle laden.</p>`;
  if (!fi?.fc) {
    return `<p class="pv-empty">Für die Projektion fehlt aus den TV-Daten die
      Volatilität (ATRP/ATR) oder der Kurs.</p>`;
  }
  const { fc } = fi;
  const cur = disp.cur;
  const parts = [];

  parts.push(`<div class="trade-head trade-head--fc">
    <span class="fc-head__sig" title="Erwartete Streuung über die 6 Monate: Tages-σ aus ATRP × ${SIGMA_FROM_ATRP}, mit √t skaliert">σ <b>±${fmtNum(fc.horizonSigmaPct, 1)}%</b></span>
    <span class="fc-head__sig" title="Ø-Monatswachstum aus Perf.1M/3M/6M (50/30/20), gedämpft ×${DRIFT_DAMPING}">ØGr/M <b>${fc.monthlyDrift == null ? '—' : fmtPct(fc.monthlyDrift)}</b></span>
    <span class="fc-head__sig" title="Bias aus tv-sentiment.js – verlängert den Ast in seine Richtung">Bias <b>${Math.round(fc.bias)}</b></span>
    ${curToggle(disp, 'trade-head__cur')}
  </div>`);

  const ps = forecastScore(fi);
  if (ps.parts.length) {
    const shown = { model: (p) => `${Math.round(p.raw)} % Chance`, analyst: (p) => fmtPct(p.raw), fair: (p) => fmtPct(p.raw) };
    parts.push(`<div class="fc-score" title="Teile des Prognose-Scores. Modell: Wahrscheinlichkeit, in 6 Monaten über dem heutigen Kurs zu liegen">${ps.parts.map((p) => `<div class="fc-score__it"><small>${p.label}</small><b>${p.pts}</b><small>${shown[p.key](p)}</small></div>`).join('')}</div>`);
  }

  // Chart: 3 Monate echte Kerzen + 6 Monate gestrichelte Szenarien. Braucht die
  // Tageskerzen — ohne sie derselbe Ladeweg wie im Perf-Tab (ein Abruf versorgt
  // beide Tabs, `swing_analysis` wird persistiert).
  const canBars = Array.isArray(c.swing_analysis?.ohlc) && c.swing_analysis.ohlc.length >= 2 && fi.barsF != null;
  const barsLoadable = isUsTicker(c) || yahooChartSymbol(c) != null;
  const barSrc = c.swing_analysis?.source === 'yahoo' ? 'Yahoo'
    : c.swing_analysis?.source === 'twelvedata' ? 'TwelveData'
    : isUsTicker(c) ? 'TwelveData' : 'Yahoo';

  let chartBody;
  if (canBars && window.LightweightCharts) {
    chartBody = `<div id="fc-chart" class="ls-chart"></div>`;
  } else if (Array.isArray(c.swing_analysis?.ohlc) && fi.barsF == null) {
    chartBody = `<div class="ls-chart chart-loading">Kerzen liegen in
      ${c.swing_analysis?.currency ?? '?'} vor, die Anzeige steht auf ${cur} —
      umrechnen können wir nur USD↔EUR.</div>`;
  } else if (c._swing_loading) {
    chartBody = `<div class="ls-chart chart-loading"><span class="ls-loading"></span> Lade Tageskerzen (${barSrc}) …</div>`;
  } else if (barsLoadable) {
    chartBody = `<button class="ls-chart chart-loading chart-loading--btn" id="fc-load">${icons.candlestick} 1 Jahr Tageskerzen laden (${barSrc}) – für den Verlauf</button>`;
  } else {
    chartBody = `<div class="ls-chart chart-loading">Keine Kursquelle für diesen Titel –
      die Szenarien unten rechnen trotzdem aus den TV-Daten.</div>`;
  }
  /* Der Chart skaliert auf Kerzen + Szenarien; waagerechte Linien zählen dabei
     nicht mit. Ein Fair Value von 213 bei Kurs 92 liegt damit außerhalb des
     Bildes — die Legende nennt ihn trotzdem, sagt aber dazu, dass er nicht zu
     sehen ist. Sonst sucht man eine Linie, die es im Ausschnitt nicht gibt. */
  const seen = canBars
    ? c.swing_analysis.ohlc.slice(-FC_HISTORY_BARS).flatMap((b) => [b.l * fi.barsF, b.h * fi.barsF])
      .concat(fc.scenarios.flatMap((s) => [s.points[s.points.length - 1].value, fc.p0]))
      // Das Analysten-Ziel zieht die Skala mit (siehe autoscaleInfoProvider),
      // gilt hier also nie als „außerhalb".
      .concat(fi.analyst?.mean != null ? [fi.analyst.mean] : [])
    : [];
  const lo = seen.length ? Math.min(...seen) : null;
  const hi = seen.length ? Math.max(...seen) : null;
  const offRange = (v) => (lo != null && (v < lo || v > hi) ? ' <small>(außerhalb)</small>' : '');
  parts.push(`<div class="chart-head-row"><h4 class="pv-subhead">3 Monate Verlauf + 6 Monate Projektion</h4></div>
    ${chartBody}
    <div class="fc-legend">
      <span class="fc-legend__it"><i class="fc-legend__dash fc-legend__dash--pos"></i>Breakout</span>
      <span class="fc-legend__it"><i class="fc-legend__dash fc-legend__dash--muted"></i>Status Quo</span>
      <span class="fc-legend__it"><i class="fc-legend__dash fc-legend__dash--neg"></i>Breakdown</span>
      ${fi.ath != null ? `<span class="fc-legend__it"><i class="fc-legend__line fc-legend__line--ath"></i>ATH ${fmtNum(fi.ath)}${offRange(fi.ath)}</span>` : ''}
      ${fi.fair != null ? `<span class="fc-legend__it"><i class="fc-legend__line fc-legend__line--fair"></i>Fair Value ${fmtNum(fi.fair)}${offRange(fi.fair)}</span>` : ''}
      ${fi.analyst?.mean != null ? `<span class="fc-legend__it"><i class="fc-legend__dash fc-legend__dash--analyst"></i>Analysten Ø ${fmtNum(fi.analyst.mean)}${offRange(fi.analyst.mean)}</span>` : ''}
    </div>`);

  /* Analystenzeile: dasselbe Format wie die Szenarien, aber sichtbar als
     Fremdmeinung markiert (eigener Punkt, Quelle in der Unterzeile). Die
     Wahrscheinlichkeit kommt aus derselben Lognormal-Annahme — nur so ist das
     Konsensziel mit den drei Pfaden vergleichbar statt bloss danebengestellt. */
  const a = fi.analyst;
  const analystRow = a?.mean == null ? '' : (() => {
    const spread = [a.low, a.high].every((v) => v != null)
      ? `${fmtNum(a.low)}–${fmtNum(a.high)}` : null;
    /* Kurz halten, damit die Zeile so hoch bleibt wie die drei Szenarien: die
       Spanne steht als Band im Chart und hier im Tooltip, nicht im Klartext. */
    const who = a.source === 'tv'
      ? (a.ratings?.total != null ? `TV · ${a.ratings.total} Ratings` : 'TradingView')
      : (a.analysts != null ? `Yahoo · ${a.analysts} Schätzungen` : 'Yahoo');
    const prob = probAtOrAbove(fc, a.mean);
    const chg = (a.mean / fc.p0 - 1) * 100;
    const tip = `Analysten-Konsens${spread ? `, Spanne ${spread} ${cur}` : ''}`
      + `${a.recommendation ? ` · Empfehlung ${a.recommendation}` : ''}`;
    return `<div class="fc-row fc-row--analyst" title="${tip}">
      <span class="fc-row__dot fc-row__dot--analyst"></span>
      <div class="fc-row__id"><b>Analysten Ø</b><small>${who}</small></div>
      <div class="fc-row__val"><b>${fmtNum(a.mean)}</b><small class="${chg >= 0 ? 'pos' : 'neg'}">${fmtPct(chg)}</small></div>
      <div class="fc-row__prob"><b>${prob == null ? '—' : `${Math.round(prob)}%`}</b><small>P</small></div>
    </div>`;
  })();

  /* Yahoo steht als zweite Meinung darunter, nicht statt TV: andere Panels,
     anderer Stichtag — und als Einzige nennt Yahoo die Zahl der Schätzungen.
     Eigene Zeile statt Zusatz in der TV-Zeile, damit klar bleibt, dass das zwei
     Erhebungen sind und nicht eine mit zwei Zahlen. */
  const y = fi.analystYh;
  const yahooRow = y?.mean == null ? '' : (() => {
    const prob = probAtOrAbove(fc, y.mean);
    const chg = (y.mean / fc.p0 - 1) * 100;
    const spread = [y.low, y.high].every((v) => v != null) ? `${fmtNum(y.low)}–${fmtNum(y.high)}` : null;
    return `<div class="fc-row fc-row--analyst fc-row--analyst2"
      title="Zweite Erhebung${spread ? `, Spanne ${spread} ${cur}` : ''}${y.recommendation ? ` · Empfehlung ${y.recommendation}` : ''}">
      <span class="fc-row__dot fc-row__dot--analyst2"></span>
      <div class="fc-row__id"><b>Analysten Ø</b><small>Yahoo${y.analysts != null ? ` · ${y.analysts} Schätzungen` : ''}</small></div>
      <div class="fc-row__val"><b>${fmtNum(y.mean)}</b><small class="${chg >= 0 ? 'pos' : 'neg'}">${fmtPct(chg)}</small></div>
      <div class="fc-row__prob"><b>${prob == null ? '—' : `${Math.round(prob)}%`}</b><small>P</small></div>
    </div>`;
  })();

  /* Wichtigster Unterschied für den Leser: „TV kennt kein Kursziel für diesen
     Titel" ist etwas anderes als „die gespeicherten TV-Daten sind älter als das
     Kursziel-Feld". Im zweiten Fall hilft kein Yahoo-Abruf, sondern ein neuer
     TV-Abruf — die Spalten kommen erst mit dem nächsten Scan mit. Erkennbar an
     der reinen KEY-Existenz: ein Titel ohne Kursziel hat `pt_average: null`,
     ein alter Datenstand hat das Feld gar nicht. */
  const tvStale = tv && !('pt_average' in tv);
  const staleHint = (!a && tvStale)
    ? `<p class="ph-note">Die gespeicherten TV-Daten stammen von vor dieser Funktion —
       Analysten-Kursziele kommen erst mit dem nächsten Abruf mit
       („TV Daten“ in der Tabelle).</p>` : '';

  /* Kein TV-Ziel (ETFs, viele Small Caps) → Yahoo on demand nachladen. Kein
     Button mehr, wenn Yahoo bereits geantwortet hat: „keins vorhanden" und
     „liegt in einer Währung vor, die wir nicht umrechnen können" ändern sich
     durch einen zweiten Klick nicht. */
  const yhDone = c.yh_targets != null;
  const yhLoad = (!yhDone && yahooSymbol(c))
    ? (c._yh_loading
      ? `<button class="btn btn-sm btn-secondary" disabled>Yahoo wird gefragt …</button>`
      : `<button class="btn btn-sm btn-secondary" id="yh-load">${icons.refreshCw} Analysten-Kursziel bei Yahoo holen</button>`)
    : '';
  const yhMiss = !a && c.yh_targets?.error === 'none'
    ? `<p class="ph-note">Auch Yahoo führt für diesen Titel kein Analysten-Kursziel.</p>`
    : (!a && c.yh_targets?.mean != null
      ? `<p class="ph-note">Yahoos Kursziel steht in ${c.yh_targets.currency ?? '?'} —
         umrechnen können wir nur USD↔EUR, deshalb bleibt es hier weg.</p>` : '');

  parts.push(`<h4 class="pv-subhead">Szenarien in 6 Monaten (${cur})</h4>
    <div class="fc-table">${fc.scenarios.map((s) => forecastRow(s)).join('')}${analystRow}${yahooRow}</div>
    ${staleHint}${yhMiss}${yhLoad}
    <p class="ph-note">Start ${fmtNum(fc.p0)} ${cur} (${fi.lsPrice != null ? 'Lang &amp; Schwarz, live' : 'TV-Close'}) ·
      P = Wahrscheinlichkeit unter derselben Lognormal-Annahme, die drei Werte ergänzen sich zu 100 %.</p>`);

  parts.push(renderAnalystPanel(c));

  // Kurzfristiges Gegengewicht: die 10-Tage-Heuristik aus der LS-Historie. Sie
  // misst ein Setup von heute, nicht den 6-Monats-Pfad — deshalb eigener Block
  // mit eigener Zeitangabe, nicht in die Szenario-Tabelle gemischt.
  const cl = classifyCluster(c.tv_data);
  parts.push(`<h4 class="pv-subhead">Kurzfrist-Setup (LS, nächste ~10 T)</h4>
    ${probBar('Brk↑', detectBreakoutSetup(c.ls_history, cl?.avgVol), 'breakoutProbabilityPct', { extendedNarrowRange: 'Range', volumeConfirmation: 'Vol', moneyFlowBullish: 'Money-Flow', flatTopBullFlag: 'Flat-Top/Flag' }, c.ls_history, 'pos')}
    ${probBar('Brk↓', detectBreakdownRisk(c.ls_history, cl?.avgVol), 'breakdownProbabilityPct', { volumeSpikeNoFollowThrough: 'Spike o. Follow-Through', distributionDay: 'Distribution-Day', nearRecentHigh: 'Nähe Hoch' }, c.ls_history, 'neg')}`);

  return parts.join('');
}

/* ── Tab 3: Fundamentaldaten (TV) ─────────────────────────────────────────── */

function kv(label, value, cls = '') {
  return `<div class="tv-kv"><span>${label}</span><strong class="${cls}">${value}</strong></div>`;
}

/* FMP-Zweitmeinung: ein mechanischer DCF aus fremder Hand. Der Mehrwert liegt
   nicht im absoluten Wert, sondern im Vergleich — deshalb wird FMPs Fair Value
   durch UNSERE Bisektion zurückgerechnet: welches Wachstum müsste gelten,
   damit unser Modell auf FMPs Zahl kommt? Erst dadurch stehen Markt, eigenes
   Modell und FMP auf derselben Skala statt Betrag gegen Prozent. */
function renderFmpRow(c, tv, disp, { standalone = false } = {}) {
  // Eigene Überschrift nur, wenn die Zeile allein steht — sonst gehört sie
  // sichtbar zum Reverse-DCF-Block darüber.
  const head = standalone ? `<h4 class="pv-subhead">Bewertung · FMP</h4>` : '';
  const f = c.fmp_valuation;
  if (c._fmp_loading) return head + `<p class="tb-hint">Lade FMP-Bewertung …</p>`;

  if (!f) {
    if (!isUsTicker(c)) return '';                       // stumm: FMP kann Nicht-US nicht
    return head + `<p class="tb-hint"><button class="btn btn-sm btn-secondary" id="fmp-load">${icons.scale} FMP-Zweitmeinung laden</button></p>`;
  }
  if (f.unsupported) return '';
  if (f.error) {
    // Originalmeldung mitzeigen: die gemappte Fassung allein hat schon einmal
    // in die falsche Richtung gewiesen.
    return head + `<p class="tb-hint is-warn">${fmpErrorText(f.error)}${f.symbol ? ` (${f.symbol})` : ''}
      ${f.detail ? `<br><span class="pv-muted">FMP: ${String(f.detail).replace(/[<>]/g, '')}</span>` : ''}
      <button class="btn btn-sm btn-secondary" id="fmp-load">${icons.refreshCw} Erneut</button></p>`;
  }

  const pct = (v, dec = 1) => (v == null ? '—' : `${fmtNum(v * 100, dec)} %`);
  const upCls = f.upside == null ? '' : f.upside >= 0 ? 'pos' : 'neg';
  const upTxt = f.upside == null ? '—'
    : `${f.upside >= 0 ? '+' : '−'}${fmtNum(Math.abs(f.upside) * 100, 0)} %`;

  // FMPs Wert je Aktie → Eigenkapitalwert, damit unsere Rechnung greifen kann.
  // Ohne TV-Daten entfällt nur der Vergleich, nicht die Zeile.
  const rd = tv ? reverseDcf(tv) : { error: 'no_data' };
  const fmpValue = (!rd.error && f.upside != null) ? rd.market_cap * (1 + f.upside) : null;
  const fmpGrowth = fmpValue == null ? null : impliedGrowthForValue(tv, fmpValue);

  return head + `
    <div class="tb-stats">
      ${trendStat('FMP Fair Value', f.dcf == null ? '—' : `${fmtNum(f.dcf)} ${disp.cur}`,
        f.date ? `Stand ${deDate(f.date)}` : 'mechanischer DCF')}
      ${trendStat('zum Kurs', upTxt, f.price == null ? '' : `Kurs ${fmtNum(f.price)}`, upCls)}
      ${trendStat('FMP-Rating', f.rating ?? '—',
        f.scores?.overall == null ? '' : `${f.scores.overall} von 5`)}
    </div>
    <p class="tb-hint">${fmpGrowth == null ? ''
      : `Auf unsere Skala gebracht: FMPs Wert entspräche <b>${fmtNum(fmpGrowth * 100, 1)} % Wachstum</b>,
         der Markt preist ${fmtNum(rd.implied_growth * 100, 1)} % ein.
         ${Math.abs(fmpGrowth - rd.implied_growth) > 0.05
           ? 'Die beiden Modelle sind sich deutlich uneinig — die Differenz steckt in FMPs Annahmen, nicht in den Zahlen.'
           : 'Beide Modelle liegen nah beieinander.'} `}
      FMPs DCF ist mechanisch und mit konservativen Standardannahmen gerechnet, kein Analysten-Fair-Value.
      <button class="btn btn-sm btn-secondary" id="fmp-load">${icons.refreshCw} Aktualisieren</button></p>`;
}

/* Szenario-Leiter: derselbe Rechenkern vorwärts. Eingeklappt, damit der
   Fund.-Tab nicht länger wird — wie die Ring-Legende im Trend-Tab.
   Der Balken ist bei ±150 % gekappt: die Spanne reicht real bis weit über
   +800 %, linear ungekappt wären alle unteren Zeilen unsichtbar. */
function renderLadderDetails(tv, disp, price = null) {
  const L = growthLadder(tv, price != null ? { price } : {});
  if (L.error || !L.rows?.length) return '';   // Fehler meldet schon der Hauptblock

  const CAP = 1.5;
  const rows = L.rows.map((r) => {
    const dir = r.upside >= 0 ? 'pos' : 'neg';
    const w = (Math.min(Math.abs(r.upside), CAP) / CAP) * 50;
    const up = `${r.upside >= 0 ? '+' : '−'}${fmtNum(Math.abs(r.upside) * 100, 0)} %`;
    return `<div class="fm-row">
      <span class="fm-label">${fmtNum(r.growth * 100, 0)} %</span>
      <span class="fm-price">${r.fair_price == null ? '—' : fmtNum(r.fair_price)}</span>
      <span class="fm-bar fm-bar--signed"><i class="${dir}" style="${
        r.upside >= 0 ? 'left:50%' : 'right:50%'};width:${w.toFixed(1)}%"></i></span>
      <b class="fm-val ${dir}">${up}</b>
    </div>`;
  }).join('');

  // Erste Zeile mit nicht-negativem Auf-/Abschlag — dort kippt es.
  const cross = L.rows.find((r) => r.upside >= 0);

  return `<details class="tb-legend dcf-ladder">
    <summary>Szenarien: was wäre die Aktie wert?</summary>
    ${rows}
    <p class="tb-hint">Fairer Kurs in ${disp.cur}. ${cross
      ? `Ab rund ${fmtNum(cross.growth * 100, 0)} % Wachstum liegt der faire Kurs über dem aktuellen —
         die eingepreiste Rate von ${fmtNum(L.implied_growth * 100, 1)} % ist genau der Punkt, an dem er ihn trifft.`
      : `Selbst bei ${fmtNum(L.rows[L.rows.length - 1].growth * 100, 0)} % Wachstum bliebe der faire Kurs unter dem aktuellen.`}
      ${L.terminal_share == null ? '' : `<b>${fmtNum(L.terminal_share * 100, 0)} % des Werts stammen aus der ewigen Rente</b> —
      das Ergebnis hängt damit stärker am Diskontsatz (${fmtNum(L.rate * 100, 1)} %) und am ewigen Wachstum
      als an der Wachstumsannahme selbst.`}</p>
  </details>`;
}

/* ── Reverse-DCF: welches FCF-Wachstum preist der Markt ein? ─────────────────
   Kontextwert, kein Score — er fliesst in keine der TV-Kennzahlen ein. Die
   Annahmenzeile ist Pflicht, nicht Deko: die eingepreiste Rate reagiert
   deutlich auf den Diskontsatz (ERP 4 statt 6 % verschiebt sie um rund 4 pp),
   und ohne sichtbare Annahmen liest sich eine Rechnung wie eine Messung. */
function renderReverseDcfBlock(c, tv, disp) {
  const head = `<h4 class="pv-subhead">Fairer Kurs · DCF</h4>`;
  /* Referenzkurs ist der LS-Kurs — derselbe, den die Hero-Zeile und das Ticket
     zeigen, und der Preis, den man auf TR tatsächlich zahlt. Er steht in EUR,
     `lsDisplayFactor` bringt ihn in die Anzeigewährung (USD/EUR-Umschalter).
     Ohne LS-Quote (oder ohne umrechenbaren Kurs) fällt es auf den TV-Close
     zurück, der in `disp.tv` bereits in Anzeigewährung steht. */
  const lsF = lsDisplayFactor(disp);
  const lsPrice = (c.ls_quote?.price != null && lsF != null) ? c.ls_quote.price * lsF : null;
  const f = fairValue(tv, lsPrice != null ? { price: lsPrice } : {});
  const priceSrc = lsPrice != null ? 'Lang &amp; Schwarz, live' : 'TV-Close';

  if (f.error === 'negative_fcf') {
    return head + `<p class="tb-hint">Der freie Cashflow ist negativ — jeder Wachstumspfad
      darauf ergäbe einen negativen Barwert. Für diesen Titel lässt sich kein fairer
      Kurs rechnen.</p>`;
  }
  if (f.error) {
    return head + `<p class="tb-hint">Nicht berechenbar: es fehlen Marktkapitalisierung
      oder P/FCF aus den TV-Daten.</p>`;
  }

  const pct = (v, dec = 1) => (v == null ? '—' : `${fmtNum(v * 100, dec)} %`);
  const cur = nativeCur(c);
  const a = f.assumptions;
  const upCls = f.upside == null ? '' : f.upside >= 0 ? 'pos' : 'neg';
  const upTxt = f.upside == null ? '—'
    : `${f.upside >= 0 ? '+' : '−'}${fmtNum(Math.abs(f.upside) * 100, 0)} %`;

  /* Break-even je Stellschraube: welchen Wert müsste genau dieser Eingang
     annehmen, damit der faire Kurs auf den Marktkurs fällt? Nachprüfbare
     TV-Felder tragen ihren Namen aus dem Block „Bewertung & Rendite" darüber,
     damit man sie dort direkt gegenlesen kann. Die erklärende Zeile darüber ist
     bewusst weg — „Break-even" steht deshalb in jeder Kachel selbst. */
  const driverCards = f.drivers.map((d) => {
    const fmtD = (v) => (v == null ? '—' : d.unit === '%' ? pct(v) : `${fmtNum(v, 2)}${d.unit}`);
    const quelle = d.verifiable ? 'TV-Feld' : 'Annahme';
    return trendStat(d.label, fmtD(d.breakeven),
      `Break-even · aktuell ${fmtD(d.current)} · ${quelle}`,
      d.verifiable ? '' : 'pv-muted');
  }).join('');

  return head + `
    <div class="tb-stats">
      ${trendStat('Fairer Kurs', f.fair_price == null ? '—' : `${fmtNum(f.fair_price)} ${disp.cur}`,
        `bei ${pct(f.base_growth)} Wachstum`, upCls)}
      ${trendStat('Kurs', f.price == null ? '—' : `${fmtNum(f.price)} ${disp.cur}`, priceSrc)}
      ${trendStat('Abstand', upTxt, f.upside == null ? '' : f.upside >= 0 ? 'unterbewertet' : 'überbewertet', upCls)}
    </div>
    <p class="tb-hint">Wachstumsannahme ${pct(f.base_growth)}: ${{
      none:     'kein FCF-Wachstum in den TV-Daten, deshalb ein neutraler Mittelwert',
      capped:   `beobachtet sind ${pct(f.base_observed)} (FCF YoY), gedeckelt auf ${pct(f.base_cap, 0)} — über zehn Jahre halten wenige Firmen mehr durch`,
      floored:  `beobachtet sind ${pct(f.base_observed)} (FCF YoY); Schrumpfung wird nicht fortgeschrieben, deshalb 0 %`,
      observed: `entspricht dem beobachteten FCF YoY von ${pct(f.base_observed)}`,
    }[f.base_source] ?? ''}.</p>

    <div class="tb-stats tb-stats--pairs">${driverCards}</div>
    ${f.leverage_warn ? `<p class="tb-hint is-warn">Debt/Equity über 1,5: gerechnet wird der
      gesamte FCF gegen die Marktkapitalisierung mit Eigenkapitalkosten. Bei dieser
      Verschuldung fällt der faire Kurs dadurch zu hoch aus — als Obergrenze lesen.</p>` : ''}
    <p class="tb-hint">Diskontsatz ${pct(f.rate)} (β ${fmtNum(f.beta, 2)} · risikofrei
      ${pct(a.riskFree, 1)} · Risikoprämie ${pct(a.erp, 1)}) · ewiges Wachstum
      ${pct(a.terminalGrowth, 1)} · FCF ${formatMarketCap(f.fcf)} ${cur} ·
      ${pct(f.terminal_share, 0)} des Werts aus der ewigen Rente.
      Kein Score — steht neben den Kennzahlen, nicht in ihnen.</p>
    ${renderFmpRow(c, tv, disp)}
    ${renderLadderDetails(tv, disp, lsPrice)}`;
}

const mcText = (v) => (v >= 1e12 ? `${fmtNum(v / 1e12, 2)} Bio.` : v >= 1e9 ? `${fmtNum(v / 1e9, v >= 100e9 ? 0 : 1)} Mrd.` : `${fmtNum(v / 1e6, 0)} Mio.`);
/** Börsenwert als Lage auf der Größenskala, dazu die übrigen Titel der Branche (lib/mcap-scale.js). */
function mcapBlock(c, universe) {
  const m = mcapScale(c, universe);
  if (!m) return '';
  const cur = String(c.currency ?? 'USD').toUpperCase();
  const x = m.median ? m.usd / m.median : null;
  const cmp = x == null ? '' : x >= 1.15 ? `${fmtNum(x, x < 10 ? 1 : 0)}× Median` : x <= 0.87 ? `${fmtNum(1 / x, 1 / x < 10 ? 1 : 0)}× kleiner als Median` : 'etwa Median';
  return `<div class="mc" role="img" aria-label="Börsenwert ${mcText(m.usd)} US-Dollar, ${m.cls} Cap${m.rank ? `, Platz ${m.rank} von ${m.n} in ${m.group}` : ''}">
      <div class="mc__head"><span class="mc__lbl">Börsenwert</span><b>${cur === 'USD' ? '' : '≈ '}${mcText(m.usd)} $</b><span class="mc__cls">${m.cls} Cap</span></div>
      <div class="mc__track">
        ${MC_ZONES.map((z) => `<i class="mc__zone${z.label === m.cls ? ' is-on' : ''}" style="left:${z.from.toFixed(1)}%;width:${z.width.toFixed(1)}%"></i>`).join('')}
        ${m.peers.map((p) => `<i class="mc__peer" style="left:${mcPos(p.usd).toFixed(1)}%" title="${p.sym} · ${mcText(p.usd)} $"></i>`).join('')}
        ${m.median ? `<i class="mc__med" style="left:${mcPos(m.median).toFixed(1)}%" title="Median ${mcText(m.median)} $"></i>` : ''}
        <i class="mc__dot" style="left:${mcPos(m.usd).toFixed(1)}%"></i>
      </div>
      <div class="mc__scale">${MC_ZONES.map((z) => `<span class="${z.label === m.cls ? 'is-on' : ''}" style="width:${z.width.toFixed(1)}%">${z.label}</span>`).join('')}</div>
      ${m.rank ? `<div class="mc__sub"><b>Platz ${m.rank} von ${m.n}</b> · ${cmp} · ${m.group}</div>` : ''}
    </div>`;
}

function renderFundamentalTab(c, disp, universe = []) {
  const tv = disp?.tv ?? c.tv_data;
  if (!tv) {
    // Kennzahlen, Reverse-DCF und Szenarien brauchen die TV-Felder (Marktkap.,
    // P/FCF). Die FMP-Zeile nicht — die fragt FMP direkt per Symbol und bleibt
    // deshalb sichtbar, statt mit auszusteigen.
    return `<p class="pv-empty">Keine TV-Daten – „TV Daten“ in der Tabelle laden.
      Kennzahlen, Reverse-DCF und Szenarien brauchen sie (Marktkapitalisierung + P/FCF).</p>`
      + renderFmpRow(c, null, disp, { standalone: true });
  }

  const su = newScores(c).sub;
  const fmtSigned = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;

  // Signierter Meter (Wachstum): Nulllinie in der Mitte, Balken nach rechts/links.
  const meter = (label, v, max = 50) => {
    if (v == null) return '';
    const w = (Math.min(Math.abs(v), max) / max) * 50;
    const dir = v >= 0 ? 'pos' : 'neg';
    return `<div class="fm-row">
      <span class="fm-label">${label}</span>
      <span class="fm-bar fm-bar--signed"><i class="${dir}" style="${v >= 0 ? `left:50%` : `right:50%`};width:${w.toFixed(1)}%"></i></span>
      <b class="fm-val ${dir}">${fmtSigned(v)}</b>
    </div>`;
  };
  // Absoluter Meter (Margen): 0 → max, Farbe nach Güte.
  const meterAbs = (label, v, { max = 50, good = 15 } = {}) => {
    if (v == null) return '';
    const cls = v < 0 ? 'neg' : v >= good ? 'pos' : 'mid';
    const w = (Math.min(Math.max(v, 0), max) / max) * 100;
    return `<div class="fm-row">
      <span class="fm-label">${label}</span>
      <span class="fm-bar"><i class="${cls}" style="left:0;width:${w.toFixed(1)}%"></i></span>
      <b class="fm-val ${cls}">${v.toFixed(1)}%</b>
    </div>`;
  };
  const stat = (v, label, cls = '') =>
    `<div class="fund-stat"><b class="${cls}">${v ?? '—'}</b><span>${label}</span></div>`;
  const band = (v, bands) => {           // [posMax, neutralMax, midMax] aufsteigend
    if (v == null) return '';
    return v < bands[0] ? 'pos' : v <= bands[1] ? '' : v <= bands[2] ? 'mid' : 'neg';
  };
  const roeCls = (v) => (v == null ? '' : v < 0 ? 'neg' : v >= 15 ? 'pos' : 'mid');

  const meters = (rows) => rows.filter(Boolean).join('');
  const growth = meters([
    meter('Umsatz YoY', tv.total_revenue_yoy_growth_ttm),
    meter('EBITDA YoY', tv.ebitda_yoy_growth_ttm),
    meter('FCF YoY', tv.free_cash_flow_yoy_growth_ttm, 100),
    meter('EPS YoY (dil.)', tv.earnings_per_share_diluted_yoy_growth_ttm, 100),
  ]);
  const margins = meters([
    meterAbs('Brutto-Marge', tv.gross_margin, { max: 80, good: 40 }),
    meterAbs('OP-Marge', tv.operating_margin, { max: 50, good: 15 }),
    meterAbs('Netto-Marge', tv.after_tax_margin, { max: 40, good: 10 }),
    meterAbs('FCF-Marge', tv.free_cash_flow_margin_ttm, { max: 40, good: 10 }),
  ]);

  return `
    <div class="fund-head">
      <div class="fund-head__info">
        <div class="fund-head__title">Substanz${su.total != null ? ` ${su.total}` : ''}${su.level ? ` · <span class="fund-head__label">${su.level}</span>` : ''}</div>
        <div class="fund-head__sub">${su.total == null ? su.why : `2 bis 3 Jahre · Firma ${su.firma} · Preis ${su.preis}${su.proxy ? ' · Zahlen des letzten Geschäftsjahres' : ''}`}</div>
        ${tv.earnings_next_date ? `<div class="fund-head__meta"><span class="fund-earn" title="Nächste Earnings">📅 ${formatDate(new Date(tv.earnings_next_date * 1000).toISOString())}</span></div>` : ''}
        <div class="fund-head__sub">Beta ${tv.beta != null ? tv.beta.toFixed(2) : '—'} · Stand ${formatDate(tv.fetched_at) || '—'}</div>
      </div>
    </div>
    ${mcapBlock(c, universe)}

    ${growth ? `<h4 class="pv-subhead">Wachstum YoY (TTM)</h4>${growth}` : ''}
    ${margins ? `<h4 class="pv-subhead">Profitabilität</h4>${margins}` : ''}

    <h4 class="pv-subhead">Bewertung &amp; Rendite</h4>
    <div class="fund-stats">
      ${stat(tv.pe_ttm != null ? tv.pe_ttm.toFixed(1) : null, 'KGV TTM', band(tv.pe_ttm, [15, 30, 50]))}
      ${stat(tv.enterprise_value_ebitda_ttm != null ? tv.enterprise_value_ebitda_ttm.toFixed(1) : null, 'EV/EBITDA', band(tv.enterprise_value_ebitda_ttm, [10, 18, 25]))}
      ${stat(tv.price_free_cash_flow_ttm != null ? tv.price_free_cash_flow_ttm.toFixed(1) : null, 'P/FCF', band(tv.price_free_cash_flow_ttm, [15, 30, 50]))}
      ${stat(tv.dividend_yield != null ? tv.dividend_yield.toFixed(2) + '%' : null, 'Dividende')}
      ${stat(tv.return_on_equity != null ? tv.return_on_equity.toFixed(1) + '%' : null, 'ROE', roeCls(tv.return_on_equity))}
      ${stat(tv.return_on_invested_capital != null ? tv.return_on_invested_capital.toFixed(1) + '%' : null, 'ROIC', roeCls(tv.return_on_invested_capital))}
      ${stat(ratioVal(tv.debt_to_equity), 'Debt/Eq', band(tv.debt_to_equity, [0.5, 1.5, 3]))}
      ${stat(ratioVal(tv.total_debt_to_ebitda_fy), 'Debt/EBITDA', band(tv.total_debt_to_ebitda_fy, [2, 4, 6]))}
    </div>

    ${renderReverseDcfBlock(c, tv, disp)}

    <h4 class="pv-subhead">Earnings Call</h4>
    ${transcriptHTML(c)}
  `;
}

/* Earnings-Call-Transcript (ROIC): Headline + Datum, Copy-Button kopiert
 * Analyse-Prompt + Volltext für den LLM. Manueller Abruf (Rate-Limit). */
function transcriptHTML(c) {
  if (c._transcript_loading) {
    return `<p class="id-profile--loading"><span class="ls-loading"></span> Lade Transcript (ROIC.ai) …</p>`;
  }
  const tr = c.company_transcript;
  if (!tr || tr.error) {
    return `<div class="news-empty">
      <button class="btn btn-sm btn-secondary" id="transcript-load">🎙 Letztes Transcript laden (ROIC)${tr?.error ? ' — erneut' : ''}</button>
      ${tr?.error && tr.message ? `<p class="pv-muted">Letzter Versuch: ${escProfile(tr.message)}</p>` : ''}
    </div>`;
  }
  const day = tr.date ? new Date(tr.date) : null;
  const dayStr = day && !Number.isNaN(+day)
    ? day.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : (tr.date ?? '');
  return `<div class="tr-call">
    <div class="tr-call__head"><b>${escProfile(tr.title)}</b>${dayStr ? ` <span class="pv-muted">· ${dayStr}</span>` : ''}</div>
    <div class="tr-call__actions">
      <button class="btn btn-sm btn-primary" id="transcript-copy">📋 Für LLM kopieren</button>
      <span class="pv-muted">${Math.round(tr.text.length / 1000)}k Zeichen · Prompt: CFO-Guidance, Q&amp;A, Ausweichmanöver</span>
    </div>
  </div>`;
}

/* ── Tab 4: Meta (Quellen + Merkliste-Mapping) ────────────────────────────── */

function renderSource(source, idx) {
  const rawJson = JSON.stringify(source.raw_signal ?? {}, null, 2);
  return `
    <details class="source-item" ${idx === 0 ? 'open' : ''}>
      <summary>
        <span class="source-adapter">${source.adapter}</span>
        <span class="source-signal">${source.signal_type}</span>
        <small>${formatDate(source.discovered_at)}</small>
      </summary>
      <div class="source-body">
        <p class="source-snippet">${source.info_snippet ?? ''}</p>
        <a href="${source.source_url}" target="_blank" rel="noopener">Quelle öffnen ↗</a>
        <details class="raw-signal">
          <summary>Raw Signal</summary>
          <pre>${rawJson}</pre>
        </details>
      </div>
    </details>
  `;
}

/* ── Enrichment (footer) ──────────────────────────────────────────────────── */

function renderEnrichment(enrichment) {
  if (!enrichment) return '';
  const confidenceColor = { high: '#2ecc71', medium: '#f39c12', low: '#e74c3c' }[enrichment.confidence] ?? '#999';
  const upsideProb = enrichment.upside_20pct_probability;
  const upsideColor = upsideProb == null ? '#999' : upsideProb >= 60 ? '#2ecc71' : upsideProb >= 30 ? '#f39c12' : '#e74c3c';
  return `
    <div class="enrichment-result">
      <div class="enrichment-meta">
        <span class="badge" style="background:#6c3483;color:#fff">${enrichment.model}</span>
        <span class="badge confidence" style="color:${confidenceColor}">
          ${enrichment.confidence} confidence
        </span>
        ${upsideProb != null ? `
        <span class="badge confidence" style="color:${upsideColor}" title="${enrichment.upside_reasoning ?? ''}">
          ${upsideProb}% Chance auf +20% (1M)
        </span>
        ` : ''}
        <small>${formatDate(enrichment.enriched_at)}</small>
      </div>
      <div class="enrichment-tags">
        ${enrichment.sector ? `<span class="tag">${enrichment.sector}</span>` : ''}
        ${enrichment.industry ? `<span class="tag">${enrichment.industry}</span>` : ''}
        ${enrichment.market_cap_bucket ? `<span class="tag">${enrichment.market_cap_bucket} cap</span>` : ''}
        ${enrichment.region ? `<span class="tag">${enrichment.region}</span>` : ''}
      </div>
      <div class="enrichment-thesis">
        <p><strong>These:</strong> ${enrichment.thesis_short ?? ''}</p>
        ${enrichment.thesis_long ? `<details><summary>Ausführliche These</summary><div class="thesis-long">${enrichment.thesis_long.replace(/\n/g, '<br>')}</div></details>` : ''}
        ${upsideProb != null && enrichment.upside_reasoning ? `<p><strong>Upside-Einschätzung:</strong> ${enrichment.upside_reasoning}</p>` : ''}
      </div>
      ${enrichment.risks?.length ? `
        <div class="enrichment-section">
          <strong>Risiken:</strong>
          <ul>${enrichment.risks.map((r) => `<li>${r}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${enrichment.catalysts?.length ? `
        <div class="enrichment-section">
          <strong>Katalysatoren:</strong>
          <ul>${enrichment.catalysts.map((c) => `<li>${c}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${enrichment.recent_news?.length ? `
        <div class="enrichment-section">
          <strong>Aktuelle News:</strong>
          <ul>${enrichment.recent_news.map((n) => `<li>${n}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${enrichment.sentiment ? `
        <div class="enrichment-section">
          <strong>Sentiment:</strong> <span class="tag">${enrichment.sentiment}</span>
        </div>
      ` : ''}
    </div>
  `;
}

/* ── Component ────────────────────────────────────────────────────────────── */

export class CandidateDetail {
  constructor(sheetEl, { onAction, onClose, getSiblings, getDesk, getThemes, getUniverse }) {
    this.el = sheetEl;
    this.onAction = onAction;
    this.onClose = onClose;
    this.getSiblings = getSiblings;   // () => ordered candidate list (current table sort)
    this.getUniverse = getUniverse;   // () => Titel aller geladenen Buckets (Größenvergleich im Reiter Fund.)
    this.getDesk = getDesk;           // () => Sektor-Hypothesen ({hypo, trend} aus deskOf) oder null
    ruleCtx = () => ({ desk: getDesk?.() ?? null, themes: getThemes?.() ?? null });
    this.candidate = null;
    this.bucket = null;       // aktiver Blob (Watch-Label-Toggle nur im Watch-Bucket)
    this.activeTab = 'performance';
    this.altCurrency = false; // false = EUR (Standard), true = USD
    this.tradeSide = 'long';  // Trade-Ticket side (Long | Short segmented control)
    this.chartHorizon = '1J'; // Performance chart: '1J' TD-Tageskerzen | '10T' LS-Intraday
    this.horizonPicked = false; // 1J bewusst gewählt: dann auch Ladeknopf statt LS-Rückfall
    this.chartZoom = 'ALL';    // TD-Chart Zoom-Preset (1M/3M/6M/ALL)
    this.showInd = localStorage.getItem('discovery_chart_ind') === '1'; // BB/Supertrend/CCI
    this._chart = null;       // Lightweight Charts instance (destroyed on re-render)
    this._fcChart = null;     // Forecast-Chart (Prog.-Tab), lazy beim Tab-Wechsel
    this._fcCtx = null;       // { c, disp, fi } für die späte Chart-Erzeugung
    this.chartFs = false;     // Perf-Chart im Vollbild (LS wie TD)
    this._chartWrap = null;   // #chart-fs (auch wenn er gerade im <body> hängt)
    this._fsAnchor = null;    // Platzhalter, an den der Block zurückwandert
    this._fsKey = null;       // Escape-Handler des Vollbilds
    // Drehen, geteilter Bildschirm, Browserleiste: neu einpassen, aber nicht mitten im Scrollen
    window.addEventListener('resize', () => {
      if (!this.candidate || this.activeTab !== 'performance') return;
      const col = this.el.querySelector('.detail-col--main');
      if (this.el.scrollTop < 4 && (col?.scrollTop ?? 0) < 4) this.fitPerfChart();
    });
    // Aufgeklappte Zeilen im Trend-Tab merken (toggle steigt nicht auf, deshalb in der Capture-Phase)
    sheetEl.addEventListener('toggle', (e) => { const k = e.target.dataset?.tbAcc; if (k) TB_OPEN[e.target.open ? 'add' : 'delete'](k); }, true);
    // Trade › Position: Nachkauf-Rechner (delegiert, übersteht jedes Neuzeichnen)
    sheetEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-rule-info]')) this.onAction?.('glossary', { key: 'handelsregel' });
      if (e.target.closest('[data-nachkauf]') && this.candidate) this.onAction?.('openNachkauf', this.candidate);
    });
  }

  destroyChart() {
    try { this._chart?.remove(); } catch { /* already gone */ }
    this._chart = null;
    this._chartLate = null;
    try { this._fcChart?.remove(); } catch { /* already gone */ }
    this._fcChart = null;
  }

  /* ── Chart-Vollbild ──────────────────────────────────────────────────────
   * Der Chart-Block wird nach `document.body` verschoben statt nur per CSS
   * aufgezogen: die Detail-Sheet trägt ein `transform`, damit wäre ein
   * `position:fixed`-Kind auf die Sheet-Breite (max. 480px) eingesperrt.
   * Verschieben erhält die bereits gebundenen Listener; Lightweight Charts
   * läuft mit `autoSize` und wächst per ResizeObserver von selbst mit.
   * Kein natives `requestFullscreen()` — iOS Safari kennt es für Nicht-Video
   * nicht, das CSS-Overlay funktioniert überall gleich. */
  setFsBtn(wrap, on) {
    const btn = wrap?.querySelector('#chart-fs-btn');
    if (!btn) return;
    const label = on ? 'Vollbild beenden' : 'Chart im Vollbild';
    btn.innerHTML = on ? icons.minimize : icons.maximize;
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  /* Perf.-Chart so hoch, dass Level-Leiste und Firmenprofil-Zeile beim Öffnen ohne Scrollen im Bild sind (26.12.2026, David).
     Gemessen statt fest, weil Kopf, Kurszeile und Bildschirm je Titel und Gerät verschieden hoch sind. Zu wenig Platz: CHART_MIN. */
  /* Link-Leiste (27.12.2026, David): im Perf.-Tab direkt unter dem Firmennamen, sonst am Ende des Reiters. */
  placeLinks() {
    const links = this.el.querySelector('#detail-links');
    const profile = this.el.querySelector('[data-panel="performance"] [data-tb-acc="profile"]');
    const after = this.activeTab === 'performance' && profile ? profile : this.el.querySelector('.detail-tabpanes');
    if (links && after && links.previousElementSibling !== after) after.after(links);
  }

  fitPerfChart() {
    const chart = this.el.querySelector('#chart-fs .ls-chart');
    const last = this.el.querySelector('[data-tb-acc="profile"] > summary');
    if (!chart || !last || !chart.offsetHeight) return;   // Reiter zu oder Chart im Vollbild
    const col = this.el.querySelector('.detail-col--main');
    const box = col && getComputedStyle(col).display !== 'contents' ? col : this.el;   // Desktop scrollt die rechte Spalte
    const rect = box.getBoundingClientRect();
    const k = box.offsetHeight ? rect.height / box.offsetHeight || 1 : 1;   // Desktop öffnet mit scale(.99)
    // Ist das Profil aufgeklappt, zählt nur seine Kopfzeile plus die Link-Leiste darunter
    const links = this.el.querySelector('[data-panel="performance"] .detail-toolbar')?.offsetHeight ?? 0;
    const bottom = (last.getBoundingClientRect().bottom - rect.top) / k + box.scrollTop + links;
    const h = Math.floor(chart.offsetHeight + box.clientHeight - bottom - 4);
    this.el.style.setProperty('--perf-chart-h', `${Math.max(CHART_MIN, Math.min(CHART_MAX, h))}px`);
  }

  enterChartFs() {
    const wrap = this._chartWrap;
    if (!wrap || wrap.classList.contains('is-fs') || !wrap.parentNode) return;
    this._fsAnchor = document.createComment('chart-fs');
    wrap.parentNode.insertBefore(this._fsAnchor, wrap);
    document.body.appendChild(wrap);
    wrap.classList.add('is-fs');
    document.body.classList.add('has-chart-fs');
    this.setFsBtn(wrap, true);
    this.chartFs = true;
    // Escape schließt nur das Vollbild, nicht die Detail-Sheet darunter — außer
    // ein Modal liegt darüber (z. B. der Alert-Editor), das hat Vorrang.
    this._fsKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('.modal-overlay')) return;
      e.preventDefault();
      e.stopPropagation();
      this.exitChartFs();
    };
    document.addEventListener('keydown', this._fsKey, true);
  }

  // `keepFlag` = das Vollbild soll den Re-Render überleben: der Block wandert
  // zurück in die (gleich ersetzte) Sheet, `chartFs` bleibt gesetzt, und
  // `render()` betritt das Vollbild danach mit dem neuen Block erneut.
  exitChartFs(keepFlag = false) {
    if (this._fsKey) { document.removeEventListener('keydown', this._fsKey, true); this._fsKey = null; }
    document.body.classList.remove('has-chart-fs');
    const wrap = this._chartWrap;
    if (wrap?.classList.contains('is-fs')) {
      wrap.classList.remove('is-fs');
      if (this._fsAnchor?.parentNode) this._fsAnchor.parentNode.insertBefore(wrap, this._fsAnchor);
      else wrap.remove();
      this.setFsBtn(wrap, false);
    }
    this._fsAnchor?.remove();
    this._fsAnchor = null;
    if (!keepFlag) this.chartFs = false;
  }

  // Interactive 10-day LS chart (Lightweight Charts): area price series from
  // the per-day intraday snapshots, volume histogram with Ø10d/Ø30d reference
  // lines, and price lines for Sup/Res clusters + target. Display currency.
  initLsChart(c, disp, pc, tl) {
    const el = this.el.querySelector('#ls-chart');
    if (!el || !window.LightweightCharts) return;
    const lsF = lsDisplayFactor(disp);
    if (lsF == null) return;
    // Historie darf leer sein — die Live-Intraday-Serie allein trägt den Chart.
    // Dedupe nach Datum, damit doppelte Snapshot-Tage nicht doppelt gezeichnet
    // werden; bei Duplikaten gewinnt der Eintrag mit Intraday-Serie (reicher).
    const hasSeries = (s) => Array.isArray(s?.series) && s.series.length > 1;
    const byDate = new Map();
    for (const s of (Array.isArray(c.ls_history) ? c.ls_history : [])) {
      if (!s?.date) continue;
      const prev = byDate.get(s.date);
      if (!prev || hasSeries(s) || !hasSeries(prev)) byDate.set(s.date, s);
    }
    const hist = [...byDate.values()];

    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(n).trim();
    const chart = window.LightweightCharts.createChart(el, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: col('--muted'), fontSize: 11 },
      grid: { vertLines: { color: col('--surface-3') }, horzLines: { color: col('--surface-3') } },
      rightPriceScale: { borderColor: col('--border') },
      timeScale: { borderColor: col('--border'), timeVisible: false },
      crosshair: { mode: 0 },
    });

    const area = chart.addAreaSeries({
      lineColor: col('--accent'), lineWidth: 2,
      topColor: `${col('--accent')}33`, bottomColor: `${col('--accent')}05`,
      priceLineVisible: true, lastValueVisible: true,
    });
    // Today's LIVE intraday series (ls_quote.series, EUR) is appended as the
    // freshest segment. If the nightly snapshot already captured today, the
    // live series supersedes it (skip that history day below).
    const q = c.ls_quote;
    const liveSeries = Array.isArray(q?.series) && q.series.length > 1 ? q.series : null;
    const liveDay = liveSeries ? String(q.checked_at ?? '').slice(0, 10) : null;
    const spread = (base, arr, j) => base + 8 * 3600 + (arr.length > 1 ? j / (arr.length - 1) : 0) * 14 * 3600;

    const points = [];
    for (const s of hist) {
      const base = Date.parse(s.date) / 1000;
      if (!Number.isFinite(base)) continue;
      // Live-Serie ist für ihren Tag (und alles danach) maßgeblich — Snapshots
      // desselben Tages würden sonst doppelt über die Live-Kurve gezeichnet.
      if (liveDay && s.date >= liveDay) continue;
      const ser = Array.isArray(s.series) && s.series.length > 1 ? s.series : [s.close];
      ser.forEach((v, j, arr) => { if (v != null) points.push({ time: spread(base, arr, j), value: v * lsF }); });
    }
    if (liveSeries && Number.isFinite(Date.parse(liveDay))) {
      const base = Date.parse(liveDay) / 1000;
      liveSeries.forEach((v, j, arr) => { if (v != null) points.push({ time: spread(base, arr, j), value: v * lsF }); });
    }
    // Lightweight Charts needs strictly-ascending unique times; sort + dedupe.
    points.sort((a, b) => a.time - b.time);
    const clean = [];
    for (const p of points) if (!clean.length || p.time > clean[clean.length - 1].time) clean.push(p);

    // Defensive: unparsable dates would leave an empty chart — SVG fallback.
    // Ohne interaktiven Chart ergibt auch das Vollbild keinen Sinn.
    if (clean.length < 2) {
      chart.remove();
      el.closest('.chart-fs')?.querySelector('#chart-fs-btn')?.remove();
      el.outerHTML = ls10dChartHTML(c, disp);
      return;
    }
    area.setData(clean);

    const vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
    vol.setData(hist.filter((s) => Number.isFinite(Date.parse(s.date))).map((s) => ({
      time: Date.parse(s.date) / 1000 + 15 * 3600,
      value: s.volume ?? 0,
      color: (s.change_pct ?? 0) >= 0 ? `${col('--pos')}77` : `${col('--neg')}77`,
    })));
    const v10 = c.tv_data?.avg_vol_10d, v30 = c.tv_data?.average_volume_30d_calc;
    if (v10 > 0) vol.createPriceLine({ price: v10, color: col('--muted'), lineWidth: 1, lineStyle: 2, title: 'Ø10d' });
    if (v30 > 0) vol.createPriceLine({ price: v30, color: col('--muted'), lineWidth: 1, lineStyle: 3, title: 'Ø30d' });

    // S/R clusters + target as price lines (all already in display currency).
    const line = (price, color, title, style = 0, width = 2) => {
      if (price != null) area.createPriceLine({ price, color, lineWidth: width, lineStyle: style, title });
    };
    if (pc?.nearestSup) line(pc.nearestSup.mid, col('--pos'), `Sup ${pc.nearestSup.score}`);
    if (pc?.nearestRes) line(pc.nearestRes.mid, col('--neg'), `Res ${pc.nearestRes.score}`);
    if (tl?.target != null) line(tl.target, col('--pos'), 'Target', 2, 1);
    if (tl?.stopL != null) line(tl.stopL, col('--neg'), 'Stop', 2, 1);

    // Portfolio-Einstand (Merkliste, EUR → Anzeige) — violett, klar getrennt
    // von Sup/Res (grün/rot) und den SMAs (blau).
    const mkE = mkEntryDisp(c, disp);
    const mkCol = document.documentElement.dataset.theme === 'dark' ? '#c084fc' : '#9333ea';
    if (mkE != null) line(mkE, mkCol, '★ Einstand', 0, 2);

    // SMA 20/50/200 (TV daily values, already display currency via disp.tv) —
    // hier bleiben es waagerechte Linien: zehn Tage Snapshots tragen keinen
    // SMA-Verlauf (die 20er allein bräuchte doppelt so viel Historie). Der
    // 1J-Chart zeichnet dieselben Mittel als Kurven. Farben aus der SMA-Rampe,
    // damit beide Charts dieselbe Sprache sprechen.
    const smaTv = disp?.tv ?? {};
    line(smaTv.sma200, col('--sma-200'), 'SMA200', 0, 2);
    line(smaTv.sma50, col('--sma-50'), 'SMA50', 2, 1);
    line(smaTv.sma20, col('--sma-20'), 'SMA20', 1, 1);

    // Auto-trendlines from the LS swing points (diagonal, dashed — distinct from
    // the horizontal SMA/cluster lines). Support green, resistance red.
    const trend = (data, color) => {
      if (!data) return;
      const s = chart.addLineSeries({ color, lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
      s.setData(data);
    };
    trend(autoTrendline(hist, 'day_low', lsF), col('--pos'));
    trend(autoTrendline(hist, 'day_high', lsF), col('--neg'));

    this.wireLevelDrag(el, chart, area, this.alarmLines(c, disp, area, col), disp);
    this.wireChartLevelReadout(el, area, disp);
    chart.timeScale().fitContent();
    this._chart = chart;
  }

  // Move over the chart → live-update the price readout in the "Level" bar
  // below it (no tap in the chart opens anything, so pan/zoom stays free). The
  // ＋-button in that bar opens the Trigger editor with the shown level.
  // `series.coordinateToPrice(y)` maps the container-relative y to a price; the
  // chart runs in display currency → divide by the EUR→display factor for EUR.
  /* Alle aktiven Alarm-Levels eines Titels als Preislinien auf `series` (Anzeigewährung), gemeinsam für
     1J-Kerzen, 10T-LS und Prog.-Chart. Gibt die ziehbaren Linien für `wireLevelDrag` zurück.
     - Range Sup/Res (`chartRange`, wie Liste und Modal): scharf = gestrichelt/kräftig („Sup Alarm"),
       sonst gepunktet/dünn (nur angezeigt).
     - Preis-Alerts (`price_above/below`) und abweichende Range-Alarme (`wr_sup_/wr_res_`): gestrichelt.
     - Dynamische Alarme: `ma20/50/200_below` auf dem aktuellen SMA-Wert, `cross_below_sup/above_res`
       auf dem aktuellen Cluster (Werte aus `candidateQuoteEur`, dieselben, gegen die geprüft wird).
       Ziehen macht daraus einen festen Preis-Alert (`moveAlert`).
     RSI/MACD haben kein Preislevel und erscheinen nicht. */
  alarmLines(c, disp, series, col) {
    const drags = [];
    const rg = chartRange(c, disp);
    const armed = armedLevels(c);
    const alarmOn = rangeAlarmOn(c);
    const onLevel = (thr, lvl) => thr > 0 && lvl > 0 && Math.abs(thr / lvl - 1) < 0.002;
    const rangeLine = (side, lvl, color, name) => {
      if (!rg || !(lvl > 0)) return;
      const on = alarmOn && onLevel(armed[side], lvl);
      const price = lvl * rg.k;
      const line = series.createPriceLine({ price, color, lineWidth: on ? 2 : 1, lineStyle: on ? 2 : 1, title: `${name}${on ? ' Alarm' : ''}` });
      drags.push({ line, price, kind: side, k: rg.k, color });
    };
    rangeLine('sup', rg?.v.sup, col('--pos'), 'Sup');
    rangeLine('res', rg?.v.res, col('--neg'), 'Res');
    const alertF = lsDisplayFactor(disp);
    if (alertF == null) return drags;
    let q = null;
    const quote = () => (q ??= candidateQuoteEur(c));
    const DYN = {
      ma20_below: ['ma20', '--sma-20', '≤ SMA20'], ma50_below: ['ma50', '--sma-50', '≤ SMA50'],
      ma200_below: ['ma200', '--sma-200', '≤ SMA200'],
      cross_below_sup: ['sup', '--pos', '≤ Sup-Cluster'], cross_above_res: ['res', '--neg', '≥ Res-Cluster'],
    };
    for (const al of c.alerts ?? []) {
      if (!al || al.enabled === false) continue;
      let eur, color, title;
      if (al.type === 'price_above' || al.type === 'price_below') {
        if (!(al.threshold > 0) || onLevel(al.threshold, rg?.v.sup) || onLevel(al.threshold, rg?.v.res)) continue;
        const wr = /^wr_(sup|res)_/.exec(String(al.id ?? ''))?.[1];
        eur = al.threshold;
        color = wr === 'sup' ? col('--pos') : wr === 'res' ? col('--neg') : col('--accent');
        title = wr ? `${wr === 'sup' ? 'Sup' : 'Res'} Alarm` : `Alert ${al.type === 'price_above' ? '≥' : '≤'}`;
        const price = eur * alertF;
        const line = series.createPriceLine({ price, color, lineWidth: 2, lineStyle: 2, title });
        // Ein abweichender Range-Alarm verschiebt die Range-Seite, nicht nur den Alert.
        drags.push(wr && rg ? { line, price, kind: wr, k: rg.k, color } : { line, price, kind: 'alert', alert: al, k: alertF, color });
        continue;
      }
      const dyn = DYN[al.type];
      if (!dyn) continue;
      eur = quote()[dyn[0]];
      if (!(eur > 0)) continue;
      color = col(dyn[1]) || col('--accent');
      title = `Alarm ${dyn[2]}`;
      const price = eur * alertF;
      const line = series.createPriceLine({ price, color, lineWidth: 2, lineStyle: 2, title });
      drags.push({ line, price, kind: 'alert', alert: al, k: alertF, color });
    }
    return drags;
  }

  /* Alarm-Linien im Kerzen-Chart ziehen (Maus und Touch). Ein Druck nahe einer Linie (±10 px, Touch
     ±18 px) greift sie, Scrollen/Zoomen des Charts und das Wischen des Sheets ruhen solange. Beim
     Loslassen: Sup/Res → manuelles Level auf dieser Seite, Range-Alarm scharf (`moveRangeLevel`);
     Preis-Alert → neue Schwelle, aktiv, Richtung nach Lage zum Kurs (`moveAlert`). Ein kurzes
     Antippen ohne Bewegung (< 3 px) ändert nichts. Nur in der vergrösserten Ansicht (`.chart-fs.is-fs`),
     im normalen Sheet bleiben die Linien fest, damit Scrollen und Wischen nichts verschieben. */
  wireLevelDrag(el, chart, series, drags, disp) {
    if (!drags.length) return;
    const enlarged = () => !!el.closest('.chart-fs.is-fs');
    const sym = disp.cur === 'EUR' ? '€' : disp.cur === 'USD' ? '$' : disp.cur;
    const yOf = (e) => {
      const t = e.touches?.[0] ?? e.changedTouches?.[0] ?? e;
      return t.clientY - el.getBoundingClientRect().top;
    };
    const hit = (y, tol) => {
      let best = null, bd = tol;
      for (const d of drags) {
        let py; try { py = series.priceToCoordinate(d.price); } catch { continue; }
        if (py == null) continue;
        const dist = Math.abs(py - y);
        if (dist <= bd) { bd = dist; best = d; }
      }
      return best;
    };
    let cur = null, y0 = 0, moved = false, newPrice = null;
    const title0 = (d) => d.line.options().title;
    const move = (e) => {
      if (!cur) return;
      e.preventDefault(); e.stopPropagation();
      const y = yOf(e);
      if (Math.abs(y - y0) >= 3) moved = true;
      if (!moved) return;
      let p; try { p = series.coordinateToPrice(y); } catch { return; }
      if (!(p > 0)) return;
      newPrice = p;
      cur.line.applyOptions({ price: p, lineStyle: 2, lineWidth: 2, title: `${cur.t0.replace(/ Alarm$/, '')} → ${fmtNum(p, 2)} ${sym}` });
    };
    const end = (e) => {
      if (!cur) return;
      e?.preventDefault?.();
      const d = cur; cur = null;
      window.removeEventListener('mousemove', move, true);
      window.removeEventListener('mouseup', end, true);
      window.removeEventListener('touchmove', move, { capture: true });
      window.removeEventListener('touchend', end, true);
      window.removeEventListener('touchcancel', end, true);
      chart.applyOptions({ handleScroll: true, handleScale: true });
      el.classList.remove('is-dragging-level');
      if (!moved || !(newPrice > 0)) { d.line.applyOptions({ price: d.price, title: d.t0 }); return; }
      const value = +(newPrice / d.k).toFixed(4);   // Anzeige → EUR (bzw. Range-Einheit)
      d.line.applyOptions({ title: `${d.t0.replace(/ Alarm$/, '')} Alarm` });
      if (d.kind === 'alert') this.onAction?.('moveAlert', this.candidate, { alertId: d.alert.id, priceEur: value });
      else this.onAction?.('moveRangeLevel', this.candidate, { side: d.kind, value });
    };
    const start = (e) => {
      if (e.button != null && e.button !== 0) return;
      if (e.touches && e.touches.length !== 1) return;
      if (!enlarged()) return;
      const d = hit(yOf(e), e.touches ? 18 : 10);
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      cur = d; d.t0 = title0(d); y0 = yOf(e); moved = false; newPrice = null;
      chart.applyOptions({ handleScroll: false, handleScale: false });
      el.classList.add('is-dragging-level');
      window.addEventListener('mousemove', move, true);
      window.addEventListener('mouseup', end, true);
      window.addEventListener('touchmove', move, { capture: true, passive: false });
      window.addEventListener('touchend', end, true);
      window.addEventListener('touchcancel', end, true);
    };
    el.addEventListener('mousedown', start, true);
    el.addEventListener('touchstart', start, { capture: true, passive: false });
    // Maus: Zeiger zeigt an, wo sich eine Linie greifen lässt.
    el.addEventListener('mousemove', (e) => {
      if (!cur) el.classList.toggle('can-drag-level', enlarged() && !!hit(yOf(e), 10));
    });
    el.addEventListener('mouseleave', () => el.classList.remove('can-drag-level'));
  }

  wireChartLevelReadout(el, series, disp) {
    const lsF = lsDisplayFactor(disp);
    if (!el || lsF == null) return;
    const priceEl = this.el.querySelector('#chart-level-price');
    const addBtn = this.el.querySelector('#chart-level-add');
    const sym = disp.cur === 'EUR' ? '€' : disp.cur === 'USD' ? '$' : disp.cur;
    const setLevel = (dispPrice) => {
      if (dispPrice == null || !Number.isFinite(dispPrice) || dispPrice <= 0) return;
      this._chartLevelEur = +(dispPrice / lsF).toFixed(4);
      if (priceEl) priceEl.textContent = `${fmtNum(dispPrice, 2)} ${sym}`;
      if (addBtn) addBtn.disabled = false;
    };
    // Seed with the live price so the bar is meaningful before any move.
    const seedEur = this.candidate?.ls_quote?.price ?? null;
    if (seedEur != null) setLevel(seedEur * lsF);
    else { const close = disp.tv?.close_1m ?? disp.tv?.close; if (close != null) setLevel(close); }

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      let d; try { d = series.coordinateToPrice(e.clientY - rect.top); } catch { return; }
      setLevel(d);
    }, true);
    addBtn?.addEventListener('pointerup', () => {
      if (this._chartLevelEur != null) this.onAction?.('chartAlert', this.candidate, { priceEur: this._chartLevelEur });
    });
  }

  // Dispatch the Performance chart to LS-intraday (10T) or TD daily candles (1J)
  // per the resolved horizon.
  initChart(c, disp, pc, tl) {
    const { active } = resolveChartHorizon(c, disp, this.chartHorizon);
    if (active === '1J') this.initTdChart(c, disp);
    else if (active === '10T') this.initLsChart(c, disp, pc, tl);
  }

  // 1-year TwelveData daily candlestick chart, converted to the display currency
  // (USD native → ×1 / ÷fx), with volume, the swing support/resistance zones as
  // price lines, the TV SMAs, and the live LS price as a marker line.
  initTdChart(c, disp) {
    const el = this.el.querySelector('#ls-chart');
    const a = c.swing_analysis;
    const f = barsDisplayFactor(disp, a);
    if (!el || !window.LightweightCharts || !Array.isArray(a?.ohlc) || a.ohlc.length < 2 || f == null) return;

    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(n).trim();
    const chart = window.LightweightCharts.createChart(el, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: col('--muted'), fontSize: 11 },
      grid: { vertLines: { color: col('--surface-3') }, horzLines: { color: col('--surface-3') } },
      rightPriceScale: { borderColor: col('--border') },
      timeScale: { borderColor: col('--border'), timeVisible: false },
      crosshair: { mode: 0 },
    });

    // Candles need strictly-ascending unique daily times ('YYYY-MM-DD').
    const seen = new Set();
    const candles = [];
    const bars = [];   // Roh-Bars parallel zu candles (für Indikator-Berechnung)
    for (const b of a.ohlc) {
      if (!b.date || seen.has(b.date) || b.o == null || b.h == null || b.l == null || b.c == null) continue;
      seen.add(b.date);
      candles.push({ time: b.date, open: b.o * f, high: b.h * f, low: b.l * f, close: b.c * f });
      bars.push(b);
    }
    if (candles.length < 2) { chart.remove(); return; }
    const candle = chart.addCandlestickSeries({
      upColor: col('--pos'), downColor: col('--neg'), borderVisible: false,
      wickUpColor: col('--pos'), wickDownColor: col('--neg'),
    });
    candle.setData(candles);

    const vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    vol.setData(a.ohlc.filter((b) => b.date && seen.has(b.date)).map((b) => ({
      time: b.date, value: b.v ?? 0,
      color: (b.c ?? 0) >= (b.o ?? 0) ? `${col('--pos')}77` : `${col('--neg')}77`,
    })));

    // Swing zones (USD → display) as price lines; opacity by touches is not
    // available on price lines, so width marks the stronger (more-tested) zones.
    const zoneLine = (z, color) => candle.createPriceLine({
      price: z.mid * f, color, lineWidth: z.touches >= 3 ? 2 : 1, lineStyle: 0,
      title: `${color === col('--pos') ? 'S' : 'R'} ${z.touches}×`,
    });
    (a.support ?? []).forEach((z) => zoneLine(z, col('--pos')));
    (a.resistance ?? []).forEach((z) => zoneLine(z, col('--neg')));

    // Alle aktiven Alarm-Levels (Range Sup/Res, Preis-, SMA- und Cluster-Alarme), im Vollbild ziehbar.
    const drags = this.alarmLines(c, disp, candle, col);
    this.el.querySelector('#chart-range-alarm')?.addEventListener('click', () => {
      this.onAction?.('rangeAlarm', c, { on: !rangeAlarmOn(c) });
    });
    this.wireLevelDrag(el, chart, candle, drags, disp);

    /* SMA 20/50/100/200 als Kurven statt als waagerechte Linien: der TV-Wert ist
       ein Momentwert, gezeigt werden soll der Verlauf (läuft der Kurs auf die
       SMA200 zu oder von ihr weg? kreuzt die 50 die 200?).
       Quelle der Werte, in dieser Reihenfolge:
       1. `analysis.sma` — beim Abruf über die VOLLEN ~500 Bars gerechnet und auf
          das 180-Bar-Fenster beschnitten. Nur so steht auch die SMA200 über die
          ganze Chartbreite (180 gespeicherte Bars allein reichen dafür nie).
       2. Lokal aus den vorhandenen Bars — für Analysen, die vor dieser Änderung
          gespeichert wurden. Die Kurve beginnt dann erst nach dem Vorlauf, die
          SMA200 fehlt dort ganz.
       3. Kein Vorlauf für eine Periode → der TV-Momentwert als waagerechte
          Linie, ausdrücklich als „(TV)" markiert, damit nichts stillschweigend
          verschwindet. */
    const smaTv = disp?.tv ?? {};
    const smaStored = a.sma ?? null;
    // analysis.sma ist index-gleich zu analysis.ohlc; die Chart-Bars sind davon
    // die dublettenfreie Teilmenge → über das Datum zuordnen, nicht über i.
    const storedByDate = (n) => {
      const arr = smaStored?.[n];
      if (!Array.isArray(arr) || arr.length !== a.ohlc.length) return null;
      const m = new Map();
      a.ohlc.forEach((b, i) => { if (b?.date && arr[i] != null) m.set(b.date, arr[i]); });
      return m.size ? m : null;
    };
    // Der Periodensatz hängt am Zoom (SMA_ZOOM_PERIODS): beim Wechsel des Ausschnitts
    // werden die Kurven ersetzt, die Legende darunter zieht mit.
    let smaDrawn = [];   // [{ series } | { line }] der aktuell gezeichneten Mittel
    const drawSmas = (zoom) => {
      for (const d of smaDrawn) { if (d.series) chart.removeSeries(d.series); else candle.removePriceLine(d.line); }
      smaDrawn = [];
      smaPeriodsFor(zoom).forEach((n, idx) => {
        const color = col(`--sma-${smaSlot(idx)}`);
        const stored = storedByDate(n);
        const local = stored ? null : smaSeries(bars, n);
        const data = bars.map((b, i) => {
          const v = stored ? stored.get(b.date) : local[i];
          // Whitespace-Punkt vor dem Vorlauf: hält die Zeitachse lückenlos.
          return v == null ? { time: b.date } : { time: b.date, value: v * f };
        });
        if (data.some((p) => p.value != null)) {
          // `title` = Beschriftung an der Preisachse, auf Höhe des letzten Werts
          // der Kurve. Sie sagt direkt am Kurvenende, welche Periode dort liegt —
          // die Legende unten ordnet zusätzlich die Farben zu.
          const series = chart.addLineSeries({
            color, lineWidth: idx === 3 ? 3 : 2,
            lastValueVisible: false, priceLineVisible: false,
            crosshairMarkerVisible: false, title: `SMA${n}`,
          });
          series.setData(data);
          smaDrawn.push({ series });
        } else if (smaTv[`sma${n}`] != null) {
          smaDrawn.push({ line: candle.createPriceLine({ price: smaTv[`sma${n}`], color,
            lineWidth: 1, lineStyle: 2, title: `SMA${n} (TV)` }) });
        }
      });
    };
    drawSmas(this.chartZoom);

    // Live LS price (EUR → display) as a distinct marker line.
    const lsF = lsDisplayFactor(disp);
    if (c.ls_quote?.price != null && lsF != null) {
      candle.createPriceLine({ price: c.ls_quote.price * lsF, color: col('--accent'), lineWidth: 2, lineStyle: 0, title: 'LS live' });
    }

    // Portfolio-Einstand (Merkliste) — violett wie im LS-Chart.
    const mkE = mkEntryDisp(c, disp);
    if (mkE != null) {
      const mkCol = document.documentElement.dataset.theme === 'dark' ? '#c084fc' : '#9333ea';
      candle.createPriceLine({ price: mkE, color: mkCol, lineWidth: 2, lineStyle: 0, title: '★ Einstand' });
    }

    // Optionale Indikatoren (ƒ Ind.-Toggle): Bollinger + Supertrend als Overlays,
    // CCI 20 auf eigener unterer Skala. Whitespace-Punkte ({time}) für Warmup.
    if (this.showInd && bars.length >= 21) {
      const ws = (b) => ({ time: b.date });
      const lineSeries = (opts) => chart.addLineSeries({
        lineWidth: 1, lastValueVisible: false, priceLineVisible: false,
        crosshairMarkerVisible: false, ...opts,
      });
      const bb = bollinger(bars);
      const bbCol = document.documentElement.dataset.theme === 'dark' ? '#94a3b8' : '#64748b';
      const bbData = (k) => bars.map((b, i) => (bb[i] ? { time: b.date, value: bb[i][k] * f } : ws(b)));
      lineSeries({ color: bbCol, lineStyle: 2, title: 'BB↑' }).setData(bbData('upper'));
      lineSeries({ color: bbCol, lineStyle: 1 }).setData(bbData('mid'));
      lineSeries({ color: bbCol, lineStyle: 2, title: 'BB↓' }).setData(bbData('lower'));

      const st = supertrend(bars);
      const stData = (up) => bars.map((b, i) => (st[i] && st[i].up === up ? { time: b.date, value: st[i].value * f } : ws(b)));
      lineSeries({ color: col('--pos'), lineWidth: 2, title: 'ST' }).setData(stData(true));
      lineSeries({ color: col('--neg'), lineWidth: 2 }).setData(stData(false));

      const cciVals = cci(bars);
      const cciSeries = lineSeries({ color: '#a855f7', priceScaleId: 'cci', title: 'CCI20' });
      chart.priceScale('cci').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
      cciSeries.setData(bars.map((b, i) => (cciVals[i] != null ? { time: b.date, value: cciVals[i] } : ws(b))));
      cciSeries.createPriceLine({ price: 100, color: '#a855f766', lineWidth: 1, lineStyle: 2, title: '' });
      cciSeries.createPriceLine({ price: -100, color: '#a855f766', lineWidth: 1, lineStyle: 2, title: '' });
    }

    this.wireChartLevelReadout(el, candle, disp);

    // Zoom-Presets unter dem Chart (1M/3M/6M/ALL, Handelstage). Gesucht wird ab
    // dem Chart-Block, nicht ab der Sheet — im Vollbild hängt er im <body>.
    const root = el.closest('.chart-fs') ?? this.el;
    const applyZoom = (z) => {
      if (z !== this.chartZoom) drawSmas(z);
      this.chartZoom = z;
      const leg = root.querySelector('.chart-smaleg');
      if (leg) leg.innerHTML = smaLegendHtml(z);
      const ts = chart.timeScale();
      const days = { '1M': 22, '3M': 66, '6M': 132 }[z];
      if (!days || candles.length <= days) ts.fitContent();
      else ts.setVisibleRange({ from: candles[candles.length - days].time, to: candles[candles.length - 1].time });
      root.querySelectorAll('.chart-zoom [data-zoom]').forEach((b) =>
        b.classList.toggle('active', b.dataset.zoom === z));
    };
    root.querySelectorAll('.chart-zoom [data-zoom]').forEach((btn) =>
      btn.addEventListener('pointerup', () => applyZoom(btn.dataset.zoom)));
    root.querySelector('#chart-ind')?.addEventListener('pointerup', () => {
      this.showInd = !this.showInd;
      try { localStorage.setItem('discovery_chart_ind', this.showInd ? '1' : '0'); } catch { /* ignore */ }
      this.render();
    });

    chart.timeScale().fitContent();
    if (this.chartZoom && this.chartZoom !== 'ALL') applyZoom(this.chartZoom);
    this._chart = chart;
  }

  /* ── Forecast-Chart (Prog.-Tab) ────────────────────────────────────────────
   * 3 Monate echte Tageskerzen + 6 Monate gestrichelte Szenarien, dazu ATH und
   * Fair Value als waagerechte Linien. Wird NICHT in `render()` gebaut, sondern
   * erst wenn der Tab sichtbar ist: alle Tab-Panels liegen gleichzeitig im DOM,
   * ein verstecktes hat Breite 0 — Lightweight Charts zeichnete dann ins Leere.
   */
  initForecastChart() {
    const ctx = this._fcCtx;
    if (!ctx || this._fcChart) return;
    const el = this.el.querySelector('#fc-chart');
    if (!el || !window.LightweightCharts) return;
    const { c, disp, fi } = ctx;
    const a = c.swing_analysis;
    const f = fi?.barsF;
    const fc = fi?.fc;
    if (!fc || f == null || !Array.isArray(a?.ohlc) || a.ohlc.length < 2) return;

    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(n).trim();
    const chart = window.LightweightCharts.createChart(el, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: col('--muted'), fontSize: 11 },
      grid: { vertLines: { color: col('--surface-3') }, horzLines: { color: col('--surface-3') } },
      rightPriceScale: { borderColor: col('--border') },
      timeScale: { borderColor: col('--border'), timeVisible: false, rightOffset: 2 },
      crosshair: { mode: 0 },
    });

    // Historie: die letzten ~3 Monate, strikt aufsteigend und dublettenfrei.
    const seen = new Set();
    const candles = [];
    for (const b of a.ohlc) {
      if (!b.date || seen.has(b.date) || b.o == null || b.h == null || b.l == null || b.c == null) continue;
      seen.add(b.date);
      candles.push({ time: b.date, open: b.o * f, high: b.h * f, low: b.l * f, close: b.c * f });
    }
    const hist = candles.slice(-FC_HISTORY_BARS);
    if (hist.length < 2) { chart.remove(); return; }

    /* Die Preisskala richtet sich nach Kerzen + Szenarien. Das Analysten-Ziel
       liegt oft knapp darüber und wäre dann unsichtbar — es wird deshalb in die
       Skalierung einbezogen. ATH und Fair Value bewusst NICHT: ein Fair Value
       von 329 bei Kurs 88 würde den ganzen Chart zusammenstauchen. */
    const ptMean = fi.analyst?.mean ?? null;
    const candle = chart.addCandlestickSeries({
      upColor: col('--pos'), downColor: col('--neg'), borderVisible: false,
      wickUpColor: col('--pos'), wickDownColor: col('--neg'),
      priceLineVisible: false,
      autoscaleInfoProvider: (original) => {
        const res = original();
        if (ptMean == null || !res?.priceRange) return res;
        return {
          ...res,
          priceRange: {
            minValue: Math.min(res.priceRange.minValue, ptMean),
            maxValue: Math.max(res.priceRange.maxValue, ptMean),
          },
        };
      },
    });
    candle.setData(hist);

    // Zukunft: Handelstage ab dem letzten Bar. Alle drei Pfade starten am
    // selben Punkt (LS-Kurs bzw. TV-Close), damit die Naht zur Kerze sitzt.
    const anchor = hist[hist.length - 1].time;
    const dates = futureBusinessDays(anchor, fc.days);
    const seriesData = {};
    for (const s of fc.scenarios) {
      const data = [{ time: anchor, value: fc.p0 }];
      for (const p of s.points) {
        if (p.t === 0) continue;
        const d = dates[p.t - 1];
        if (d) data.push({ time: d, value: p.value });
      }
      seriesData[s.key] = data;
      chart.addLineSeries({
        color: col(FC_COLOR[s.key]),
        lineWidth: 2,
        lineStyle: 2,                 // dashed = Projektion, keine Messung
        // Nur der Name an der Achse, kein Wert: die drei Zielpreise stehen
        // darunter in der Tabelle, an der Achse würden sie die Skala zupflastern.
        lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
        title: s.label,
      }).setData(data);
    }

    /* Analysten-Konsens als eigener Verlauf statt als waagerechte Linie: der
       Ø-Kurs als gestrichelte Mittellinie, Tief und Hoch als Fächer darum. Der
       Pfad ist eine gleichmässige Rate von p0 zum Ziel (linear im Log-Raum) —
       Analysten nennen ein Ziel auf Sicht 12 Monate ohne Pfad, mehr als „von
       hier gleichmässig dorthin" lässt sich daraus ehrlich nicht machen.
       Auf 6 Monate skaliert, weil der Chart 6 Monate zeigt. */
    const ptPath = (target) => {
      if (target == null || !(fc.p0 > 0) || !(target > 0)) return null;
      const rate = Math.log(target / fc.p0) / fc.days;
      const out = [{ time: anchor, value: fc.p0 }];
      dates.forEach((dt, i) => out.push({ time: dt, value: fc.p0 * Math.exp(rate * (i + 1)) }));
      return out;
    };
    const ptMid = ptPath(fi.analyst?.mean);
    if (ptMid) {
      seriesData.analystHi = ptPath(fi.analyst?.high);
      seriesData.analystLo = ptPath(fi.analyst?.low);
      chart.addLineSeries({
        color: col('--accent'), lineWidth: 2, lineStyle: 2,
        lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
        title: 'Analyst',
      }).setData(ptMid);
    }

    // Zusatzlinien: ATH als Deckel, Fair Value als Bewertungsanker.
    this.alarmLines(c, disp, candle, col);   // aktive Alarm-Levels (hier ohne Ziehen, kein Vollbild)
    if (fi.ath != null) {
      candle.createPriceLine({ price: fi.ath, color: col('--warn'), lineWidth: 1, lineStyle: 2, title: 'ATH', axisLabelVisible: false });
    }
    if (fi.fair != null) {
      candle.createPriceLine({ price: fi.fair, color: col('--ai'), lineWidth: 1, lineStyle: 0, title: 'Fair Value', axisLabelVisible: false });
    }

    /* Der Fächer: die Fläche zwischen Breakout- und Status-Quo-Pfad (grün) und
       zwischen Status Quo und Breakdown (rot). Lightweight Charts kann keine
       Band-Füllung zwischen zwei Serien — das übernimmt ein Series-Primitive,
       das die drei Pfade bei jedem Neuzeichnen selbst in Pixel umrechnet
       (Zoom/Scroll bleiben damit korrekt). Fehlt die API (ältere Version),
       bleiben die drei Linien allein stehen. */
    if (typeof candle.attachPrimitive === 'function') {
      candle.attachPrimitive(forecastFanPrimitive(seriesData, {
        up: `${col('--pos')}1f`, dn: `${col('--neg')}1f`, edge: col('--border'), anchor,
        // Analysten-Fächer: Fläche zwischen Tief- und Hoch-Pfad, am Startkurs
        // zusammenlaufend wie der Szenario-Fächer. Die Spanne ist die
        // ehrlichere Aussage als der Mittelwert allein — bei SMCI reicht sie
        // von 15 bis 60.
        analyst: (seriesData.analystHi && seriesData.analystLo)
          ? { fill: `${col('--accent')}14`, edge: `${col('--accent')}66` }
          : null,
      }));
    }

    chart.timeScale().fitContent();
    this._fcChart = chart;
  }

  // Display-currency context for the current candidate: converted tv_data,
  // active currency code and the EUR/USD rate (USD per 1 EUR).
  displayInfo(c) {
    const nat = nativeCur(c);
    const fx = resolveFx();
    // Fremdwährung (SEK, GBX, …): Basis ist EUR wie der LS-Kurs, der Knopf schaltet auf USD.
    const fB = eurBasisFactor(c);
    if (fB) {
      const alt = !!this.altCurrency && fx != null;
      const factor = alt ? fB * fx : fB;
      return { tv: convertTv(c.tv_data, factor), cur: alt ? 'USD' : 'EUR', factor, fx, canSwitch: fx != null, alt, barsF: factor * barsUnitAdj(c) };
    }
    // USD/EUR-Titel: immer zuerst in EUR (wie der LS-Kurs), der Knopf schaltet auf USD.
    const canSwitch = (nat === 'USD' || nat === 'EUR') && fx != null;
    const alt = !!this.altCurrency && canSwitch;
    const cur = canSwitch ? (alt ? 'USD' : 'EUR') : nat;
    const factor = cur === nat ? 1 : (nat === 'USD' ? 1 / fx : fx);
    return { tv: convertTv(c.tv_data, factor), cur, factor, fx, canSwitch, alt };
  }

  // Step to the prev/next candidate in the current sort order (Knöpfe Zurück/Weiter).
  navigate(dir) {
    const list = this.getSiblings?.() ?? [];
    if (list.length < 2 || !this.candidate) return;
    const i = list.findIndex((c) => c.id === this.candidate.id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    this.show(list[j]);
    this.el.scrollTop = 0;
  }

  show(candidate) {
    const switched = this.candidate?.id !== candidate.id;
    if (switched) {
      // activeTab bleibt stehen: Der nächste Titel öffnet im zuletzt gewählten Reiter (David, 25.12.2026).
      this.chartHorizon = '1J';       // reset chart horizon per candidate
      this.horizonPicked = false;
      this.exitChartFs();             // Vollbild nicht auf den nächsten Ticker mitnehmen
    }
    this.candidate = candidate;
    this.render();
    // Chart-Bibliothek lädt lazy (lib/lwc-loader.js): fehlt sie noch, nach dem Laden neu zeichnen.
    if (!window.LightweightCharts) loadCharts().then((lw) => { if (lw && this.candidate?.id === candidate.id) this.render(); });
    /* Beim Öffnen still nachladen, was fehlt oder veraltet ist (LS · Kerzen ·
       TR · Yahoo-Kursziele). Nur beim Titelwechsel, nicht bei jedem `show()`
       desselben Titels — sonst löste jedes erneute Öffnen dieselbe Runde aus. */
    if (switched) this.onAction?.('detailOpened', candidate);
  }

  hide() {
    this.exitChartFs();
    this.destroyChart();
    const id = this.candidate?.id;
    this.candidate = null;
    this.onClose?.(id);
  }

  /** Großer Chart (1J mit Levels und Alerts) direkt öffnen — Ziel der Spalten Sup · Range · Res.
   *  Kerzen kommen evtl. erst nach dem Öffnen; deshalb ein paar Versuche, bis der Vollbild-Knopf da ist. */
  openChartFull() {
    const id = this.candidate?.id;
    this.setTab('performance');
    if (this.chartHorizon !== '1J') { this.chartHorizon = '1J'; this.horizonPicked = true; this.render(); }
    const tryIt = (n) => {
      if (!this.candidate || this.candidate.id !== id || this.chartFs) return;
      if (this._chartWrap?.querySelector('#chart-fs-btn')) this.enterChartFs();
      else if (n > 0) setTimeout(() => tryIt(n - 1), 400);
    };
    requestAnimationFrame(() => tryIt(10));
  }

  setTab(tab) {
    // Versteckt würde autoSize den Perf.-Chart auf 0 px schrumpfen, danach klebten die Kerzen am rechten Rand
    if (this.activeTab === 'performance' && tab !== 'performance') this._chart?.applyOptions({ autoSize: false });
    this.activeTab = tab;
    this.el.querySelectorAll('.detail-tabs .tab-btn').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    this.el.querySelectorAll('.detail-tabpanes > .tab-panel').forEach((p) => {
      p.classList.toggle('active', p.dataset.panel === tab);
    });
    // Der Forecast-Chart entsteht erst hier: vorher ist sein Panel versteckt und
    // damit 0 px breit (siehe initForecastChart).
    const ring = this.el.querySelector('#detail-tabscore');
    if (ring && this.candidate) ring.innerHTML = tabScoreHtml(this.candidate, tab, this._fi);
    this.placeLinks();
    if (tab === 'performance') {
      this.fitPerfChart();
      const late = this._chartLate;
      this._chartLate = null;
      if (late) late(); else this._chart?.applyOptions({ autoSize: true });
    }
    if (tab === 'forecast') this.initForecastChart();
    if (tab === 'trend') this.maybeLoadSector();
    if (tab === 'trend' || tab === 'trade') this.maybeLoadRegime();
  }

  /* Sektor-Block im Trend-Tab: einmal je Titel laden, erneut wenn inzwischen Tageskerzen da sind
     (der ETF-Vergleich braucht swing_analysis.ohlc) oder der Stand älter als 30 min ist. */
  maybeLoadSector() {
    const c = this.candidate;
    if (!c || this.activeTab !== 'trend' || c._sc_loading || !c.sector) return;
    const sc = c._sc;
    const stale = !sc || Date.now() - sc.at > 30 * 60000
      || (!sc.rel && !sc.etfError && (c.swing_analysis?.ohlc?.length ?? 0) > (sc.bars ?? 0));
    if (stale) this.onAction?.('sectorContext', c);
  }

  /* News für den offenen Reiter News bzw. Prog.: auch nach dem Blättern, sonst bliebe der Tonalitäts-Score leer. Ein Fehlversuch
     steht als {error} am Titel und löst keinen neuen Abruf aus. */
  maybeLoadNews() {
    const c = this.candidate;
    if (!c) return;
    const tv = !c.tv_news && !c._tv_news_loading;
    if (this.activeTab === 'forecast' && tv) this.onAction?.('loadNews', c, { tvOnly: true });
    if (this.activeTab === 'news' && (tv || (!c.company_news && !c._news_loading))) this.onAction?.('loadNews', c);
  }

  /* Marktlage für die Handelsregel (lib/market-regime.js): höchstens alle 6 h, erst mit offenem Entry-Tab. */
  maybeLoadRegime() {
    if (this.candidate && (this.activeTab === 'trade') && regimeStale()) this.onAction?.('marketRegime', this.candidate);
  }

  render() {
    if (!this.candidate) return;
    const c = this.candidate;

    this.exitChartFs(true);   // Block zurückholen, Flag behalten (s. u.)
    this.destroyChart();
    const disp = this.displayInfo(c);
    const pc = priceClustersDisp(c, disp);
    const tl = tradeLevels(c, disp);
    const fi = this._fi = forecastInput(c, disp);
    const tabPanels = {
      performance: renderPerformanceTab(c, disp, pc, tl, this.chartHorizon, { horizonPicked: this.horizonPicked, zoom: this.chartZoom, showInd: this.showInd }),
      trend:       renderTrendTab(c),
      forecast:    renderForecastTab(c, disp, fi),
      trade:       renderTradeTab(c, disp, pc, tl, this.tradeSide, this.bucket === 'archive' || c._bucket === 'archive'),
      fundamental: renderFundamentalTab(c, disp, this.getUniverse?.() ?? []),
      news:        renderNewsTab(c),
    };

    this.el.innerHTML = `
      <!-- Zwei Spalten-Wrapper: am Desktop (ab 1024px) die linke Info-Spalte und
           die rechte Inhalts-Spalte des Vollbild-Fensters. Darunter sind beide
           display:contents, der Stapel im seitlichen Sheet bleibt unveraendert
           (Reihenfolge ueber order in styles.css). -->
      <div class="detail-col detail-col--side">
      <div class="sheet__header">
        <div class="detail-title">
          <h2><span class="detail-sym">${c.symbol}</span>
            ${c.mk_entry != null
              ? `<span class="detail-star is-active" title="Im Portfolio (Merkliste) · Einstand ${fmtNum(c.mk_entry)} €${c.mk_shares ? ` · ${c.mk_shares} Stk` : ''}">${icons.starFilled}</span>`
              : `<button class="detail-star${c.in_portfolio ? ' is-active' : ''}" id="detail-star" title="${c.in_portfolio ? 'Portfolio-Marker entfernen' : 'Als Portfolio-Ticker markieren'}">${c.in_portfolio ? icons.starFilled : icons.starEmpty}</button>`}
            ${this.bucket === 'watch' || (this.bucket === 'all' && c._bucket === 'watch')
              ? `<button class="detail-watch${c.watch_flag ? ' is-active' : ''}" id="detail-watch"
                  aria-pressed="${c.watch_flag ? 'true' : 'false'}" aria-label="Watch"
                  title="${c.watch_flag ? 'Watch-Label entfernen' : 'Als aktiv beobachtet markieren'}">${icons.eye}</button>`
              : ''}</h2>
          <p class="detail-name" title="${escProfile(c.tv_data?.description ?? c.name)}">${flagHtml(c.isin)}<span class="detail-name__txt">${escProfile(c.tv_data?.description ?? c.name)}</span></p>
          <p class="detail-meta">${(() => {
              // Börse · Typ · ISIN als eine ruhige Zeile; ob der Typ aus dem Namen geraten ist, sagt der Tooltip.
              const t = instrumentType(c);
              const guess = instrumentTypeSource(c) === 'name';
              return `${c.exchange} · <span title="${
                guess ? `Instrumententyp aus dem Namen abgeleitet: ${TYPE_LABEL[t]}`
                      : `Instrumententyp laut TradingView: ${TYPE_LABEL[t]}`}">${TYPE_LABEL[t]}</span>`;
            })()}${c.isin ? ` · <span class="isin isin--copy" id="detail-isin" role="button" tabindex="0" title="ISIN kopieren">${c.isin} ${icons.clipboard}</span>` : ''}</p>
        </div>
        <button type="button" class="detail-tabscore" id="detail-tabscore" title="Erklärung im Glossar">${tabScoreHtml(c, this.activeTab, fi)}</button>
        <div class="detail-tags">
            ${[['sector', 'Sektor'], ['sub_sector', 'Sub-Sektor']].map(([f, l]) => {
              if (!c[f]) return '';
              // Seit 20.12.2026: Haltung der Sektor-Hypothese (Greta) als Pfeil im Badge, Rand rot, wenn Viktors Trend widerspricht.
              const d = deskBadge(this.getDesk?.(), c.sector, f === 'sub_sector' ? c.sub_sector : null);
              const tone = d ? { positiv: 'pos', negativ: 'neg', neutral: 'mid' }[d.stance] : '';
              const ic = d ? (d.stance === 'positiv' ? icons.trendingUp : d.stance === 'negativ' ? icons.trendingDown : STANCE_FLAT) : '';
              const hint = d ? `\nThese ${d.stance} · Sicherheit ${d.confidence} · ${d.horizon}${d.trend ? ` · Trend ${d.trend}${d.contra ? ' (widerspricht)' : ''}` : ''}\n${d.thesis}` : '';
              return `<button type="button" class="tag tag--group${d ? ` tag--stance tag--stance-${tone}${d.contra ? ' is-contra' : ''}` : ''}" data-group-field="${f}" data-group-value="${escProfile(c[f])}"
                  title="Alle Titel im ${l} „${escProfile(c[f])}“ in der Tabelle zeigen (aktiver Bucket)${escProfile(hint)}">${d ? `<span class="tag-stance" aria-label="These ${d.stance}">${ic}</span>` : ''}${escProfile(c[f])}</button>`;
            }).join('')}${focusHTML(c)}
        </div>
      </div>

      <!-- Handy: Blättern und Aktionen in einer Zeile (.detail-bar), sonst display:contents -->
      <div class="detail-bar">
      ${(() => {
        const list = this.getSiblings?.() ?? [];
        const idx = list.findIndex((x) => x.id === c.id);
        if (list.length < 2 || idx < 0) return '';
        return `<div class="detail-nav">
          <span class="detail-nav__pos" title="Titel ${idx + 1} von ${list.length}">${idx + 1}/${list.length}</span>
          <button class="detail-nav__btn" id="detail-prev" ${idx <= 0 ? 'disabled' : ''} aria-label="Vorheriger Kandidat">${icons.chevronLeft} <span class="detail-nav__lbl">Zurück</span></button>
          <button class="detail-nav__btn" id="detail-next" ${idx >= list.length - 1 ? 'disabled' : ''} aria-label="Nächster Kandidat"><span class="detail-nav__lbl">Weiter</span> ${icons.chevronRight}</button>
        </div>`;
      })()}

      <div class="detail-state">
        <button class="btn btn-sm btn-secondary detail-state__icon" id="detail-delete" title="Titel endgültig löschen" aria-label="${c.symbol} löschen">${icons.trash}</button>
        ${c.workspace_state !== 'promoted' && c.workspace_state !== 'imported'
          ? `<button class="btn btn-sm btn-success" id="detail-promote" title="Promoten" aria-label="Promoten">${icons.check} <span class="btn__label">Promoten</span></button>`
          : ''}
        ${c.workspace_state !== 'dismissed'
          ? `<button class="btn btn-sm btn-danger" id="detail-dismiss" title="Ablehnen" aria-label="Ablehnen">${BAN} <span class="btn__label">Ablehnen</span></button>`
          : ''}
        <button class="btn btn-sm btn-secondary detail-state__icon detail-color" id="detail-color" title="Farbmarkierung wählen" aria-label="Farbmarkierung wählen"><span class="ct-dot${colorTagOf(c) ? '' : ' ct-dot--none'}" style="${colorTagOf(c) ? `background:${colorTagOf(c).color}` : ''}"></span>${icons.chevronDown}</button>
      </div>
      <button class="icon-btn" id="detail-close" aria-label="Schließen" title="Schließen">${icons.xMark}</button>
      </div>

      <div class="detail-section detail-section--notes">
        <h3>Notizen</h3>
        <textarea id="detail-notes" class="notes-editor" placeholder="Notizen…" rows="3">${c.notes ?? ''}</textarea>
        <button class="btn btn-sm btn-secondary" id="detail-save-notes">Speichern</button>
      </div>

      <div class="detail-section" id="enrichment-section">
        <h3>AI-Enrichment</h3>
        ${c.enrichment
          ? renderEnrichment(c.enrichment)
          : `<p class="no-enrichment">Noch kein Enrichment vorhanden.</p>`
        }
        <button class="btn btn-sm btn-ai" id="detail-enrich">
          ${icons.sparkles} ${c.enrichment ? 'Neu enrichen' : 'AI-Enrichment ausführen'}
        </button>
        <div id="enrich-status" class="enrich-status" style="display:none"></div>
      </div>
      </div>

      <div class="detail-col detail-col--main">
      <div class="detail-sticky">
        <div class="tab-bar detail-tabs" role="tablist">
          ${TABS.map(({ key, label }) =>
            `<button class="tab-btn${this.activeTab === key ? ' active' : ''}" data-tab="${key}"
              role="tab" aria-selected="${this.activeTab === key}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="detail-tabpanes">
        ${TABS.map(({ key }) =>
          `<div class="tab-panel${this.activeTab === key ? ' active' : ''}" data-panel="${key}" role="tabpanel">${tabPanels[key]}</div>`).join('')}
      </div>
      ${renderToolbar(c)}

      </div>

    `;

    this.el.querySelector('#detail-close').addEventListener('pointerup', () => this.hide());
    this.el.querySelector('#detail-tabscore').addEventListener('click', () => this.onAction?.('glossary', { key: (TAB_SCORES[this.activeTab] ?? TAB_SCORES.performance).key }));

    // Sektor-/Sub-Sektor-Badge: gefilterte Liste des aktiven Buckets in der Tabelle (app.js `showGroup`).
    this.el.querySelector('#detail-hypo')?.addEventListener('click', () => this.onAction?.('openHypothesis', this.candidate));
    this.el.querySelectorAll('[data-group-field]').forEach((b) => b.addEventListener('click', () =>
      this.onAction?.('showGroup', c, { field: b.dataset.groupField, value: c[b.dataset.groupField] })));

    const isinEl = this.el.querySelector('#detail-isin');
    if (isinEl) {
      const copyIsin = () => {
        if (!c.isin) return;
        navigator.clipboard?.writeText(c.isin).catch(() => {});
        this.onAction?.('isinCopied', c, { value: c.isin });
      };
      isinEl.addEventListener('pointerup', copyIsin);
      isinEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copyIsin(); } });
    }

    this.el.querySelector('#detail-promote')?.addEventListener('pointerup', () => {
      this.onAction?.('promote', c);
      c.workspace_state = 'promoted';
      this.render();
    });

    this.el.querySelector('#detail-dismiss')?.addEventListener('pointerup', () => {
      this.onAction?.('dismiss', c);
      c.workspace_state = 'dismissed';
      this.render();
    });

    // Löschen (Papierkorb) und Farbmarkierung (seit 07.12.2026) — beide über die Aktionen der Tabelle.
    this.el.querySelector('#detail-delete')?.addEventListener('pointerup', () => this.onAction?.('delete', c));
    const colorBtn = this.el.querySelector('#detail-color');
    colorBtn?.addEventListener('click', () => this.onAction?.('colorTag', c, {
      anchor: colorBtn,
      onPicked: (t) => {
        const dot = colorBtn.querySelector('.ct-dot');
        dot.style.background = t?.color ?? '';
        dot.classList.toggle('ct-dot--none', !t);
      },
    }));

    this.el.querySelector('#detail-prev')?.addEventListener('pointerup', () => this.navigate(-1));
    this.el.querySelector('#detail-next')?.addEventListener('pointerup', () => this.navigate(1));

    // Tabs — News-Tab lädt beim ersten Öffnen automatisch (einmal pro Cache-TTL).
    this.el.querySelectorAll('.detail-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('pointerup', () => {
        this.setTab(btn.dataset.tab);
        this.maybeLoadNews();
      });
    });
    this.el.querySelector('#analyst-load')?.addEventListener('pointerup', () => {
      this.onAction?.('loadNews', c, { tvOnly: true });
    });
    // News: manuelles Laden / Aktualisieren (data-force umgeht den Cache).
    this.el.querySelector('#news-load')?.addEventListener('pointerup', (e) => {
      this.onAction?.('loadNews', c, { force: e.currentTarget.dataset.force === '1' });
    });

    // Trade-Ticket: Long | Short segmented control
    this.el.querySelectorAll('.ticket__seg .tab-btn').forEach((btn) => {
      btn.addEventListener('pointerup', () => {
        if (this.tradeSide === btn.dataset.side) return;
        this.tradeSide = btn.dataset.side;
        this.render();
      });
    });

    // Interactive price chart — LS-intraday (10T) or TD candles (1J) per horizon.
    this.placeLinks();
    // In einem anderen Reiter wäre er 0 px breit und die Kerzen klebten rechts: dann erst in setTab zeichnen.
    if (this.activeTab === 'performance') this.initChart(c, disp, pc, tl);
    else this._chartLate = () => this.initChart(c, disp, pc, tl);

    // Forecast-Chart: Kontext merken, aber nur zeichnen, wenn sein Tab offen ist.
    this._fcCtx = { c, disp, fi };
    if (this.activeTab === 'forecast') this.initForecastChart();
    // Tageskerzen aus dem Prog.-Tab nachladen — derselbe Abruf wie im Perf-Tab,
    // ohne dort den Horizont umzuschalten.
    this.el.querySelector('#fc-load')?.addEventListener('pointerup', () => this.onAction?.('tdQuote', c));
    // Analysten-Kursziel bei Yahoo nachschlagen (nur wenn TV keins hat).
    this.el.querySelector('#yh-load')?.addEventListener('pointerup', () => this.onAction?.('yahooTargets', c));

    // Vollbild-Umschalter (das Betreten selbst passiert am Ende von `render()`,
    // wenn alle Listener im Block hängen — danach verlässt er `this.el`).
    this._chartWrap = this.el.querySelector('#chart-fs');
    this.fitPerfChart();
    this._chartWrap?.querySelector('#chart-fs-btn')?.addEventListener('pointerup', () => {
      if (this.chartFs) this.exitChartFs(); else this.enterChartFs();
    });

    // Performance chart horizon toggle (10T LS ⟷ 1J TD candles). Picking 1J
    // when the candles aren't fetched yet runs the Swing-Check on demand.
    const tdLoaded = () => Array.isArray(c.swing_analysis?.ohlc) && c.swing_analysis.ohlc.length >= 2;
    const pick1J = () => { this.chartHorizon = '1J'; this.horizonPicked = true; if (tdLoaded()) this.render(); else this.onAction?.('tdQuote', c); };
    this.el.querySelectorAll('.chart-horizon [data-horizon]').forEach((btn) => {
      btn.addEventListener('pointerup', () => {
        const h = btn.dataset.horizon;
        if (h === '1J') { pick1J(); return; }
        if (this.chartHorizon === h) return;
        this.chartHorizon = h;
        this.render();
      });
    });
    this.el.querySelector('#td-load')?.addEventListener('pointerup', pick1J);
    // Gleicher Abruf aus dem Trend-Tab: swing_analysis wird persistiert, ein
    // Fetch versorgt also beide Tabs. Hier NICHT über pick1J, damit der
    // Perf-Chart nicht ungefragt auf 1J umschaltet.
    this.el.querySelector('#tb-load')?.addEventListener('pointerup', () => {
      this.onAction?.('tdQuote', c);
    });

    // Retail-Stimmung (StockTwits) — on demand, damit kein Sheet-Aufruf
    // ungefragt eine Proxy-Runde auslöst.
    this.el.querySelector('#st-load')?.addEventListener('pointerup', () => {
      this.onAction?.('stSentiment', c);
    });
    // Sektor-Block: nachladen, sobald der Trend-Tab offen ist (auch nach dem Blättern und wenn Kerzen eintreffen).
    queueMicrotask(() => { this.maybeLoadSector(); this.maybeLoadRegime(); this.maybeLoadNews(); });

    // FMP-Zweitmeinung (nur US-Titel, 250 Anfragen/Tag) — ebenfalls on demand.
    this.el.querySelector('#fmp-load')?.addEventListener('pointerup', () => {
      this.onAction?.('fmpValuation', c);
    });

    // Earnings-Call-Transcript: Laden + LLM-Copy (Prompt + Volltext).
    this.el.querySelector('#transcript-load')?.addEventListener('pointerup', () => this.onAction?.('loadTranscript', c));
    this.el.querySelector('#transcript-copy')?.addEventListener('pointerup', async (e) => {
      const btn = e.currentTarget;
      const text = transcriptLlmText(c, c.company_transcript);
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch { /* fallback */ }
      if (!ok) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        ok = document.execCommand('copy'); ta.remove();
      }
      btn.textContent = ok ? '✓ kopiert' : '✗ Kopieren fehlgeschlagen';
      setTimeout(() => { btn.textContent = '📋 Für LLM kopieren'; }, 2000);
    });

    // Portfolio-Stern (nur manueller Marker ist toggelbar; Merkliste-Match ist fix).
    this.el.querySelector('#detail-star')?.addEventListener('pointerup', () => this.onAction?.('toggleStar', c));

    // Watch-Label (nur Watch-Bucket): aktiv beobachtete Ticker markieren.
    this.el.querySelector('#detail-watch')?.addEventListener('pointerup', () => this.onAction?.('toggleWatch', c));

    // Firmenprofil: manueller Abruf per Button, danach dauerhaft am Kandidaten im Blob (app.js).
    this.el.querySelector('#profile-load')?.addEventListener('pointerup', () => this.onAction?.('loadProfile', c));
    this.el.querySelector('#profile-reload')?.addEventListener('pointerup', () => this.onAction?.('loadProfile', c, { force: true }));

    // KI-Prompts: eigenes Modal (vier Bausteine + ggf. eigener Prompt).
    this.el.querySelector('#detail-prompt')?.addEventListener('pointerup', () => {
      this.onAction?.('openPrompts', c, { currency: nativeCur(c) });
    });

    // Toolbar: edit-toggle + quick actions
    const editBtn = this.el.querySelector('#detail-edit-links');
    editBtn.addEventListener('pointerup', () => {
      const panel = this.el.querySelector('#detail-links-edit');
      panel.hidden = !panel.hidden;
      editBtn.classList.toggle('is-active', !panel.hidden);
      if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' });
    });
    // Currency toggle(s) — one per price-bearing tab (Performance hero, Trade head).
    this.el.querySelectorAll('.cur-toggle').forEach((btn) => {
      btn.addEventListener('pointerup', () => {
        if (!this.displayInfo(c).canSwitch) return;
        this.altCurrency = !this.altCurrency;
        this.render();
      });
    });
    this.el.querySelector('#detail-save-links').addEventListener('pointerup', () => {
      const newLinks = {
        tradingview: this.el.querySelector('#lf-tv').value.trim(),
        stocktwits:  this.el.querySelector('#lf-st').value.trim(),
        yahoo:       this.el.querySelector('#lf-yahoo').value.trim(),
      };
      // Leeres Feld heisst „zurück zur Vorlage", nicht „leerer Prompt" — deshalb
      // null statt Leerstring, sonst kopierte der Knopf später nichts.
      const prompt = this.el.querySelector('#lf-prompt')?.value.trim() || null;
      const merkliste = this.el.querySelector('#lf-merkliste')?.value.trim() || null;
      c.links = newLinks;
      c.research_prompt = prompt;
      this.onAction?.('saveLinks', c, { links: newLinks, research_prompt: prompt, merkliste_symbol: merkliste });
      this.render();
    });

    this.el.querySelector('#detail-save-notes').addEventListener('pointerup', () => {
      const notes = this.el.querySelector('#detail-notes').value;
      c.notes = notes;
      this.onAction?.('saveNotes', c, { notes });
    });

    this.el.querySelector('#detail-enrich').addEventListener('pointerup', async () => {
      const btn = this.el.querySelector('#detail-enrich');
      const statusEl = this.el.querySelector('#enrich-status');
      btn.disabled = true;
      statusEl.style.display = 'block';
      statusEl.textContent = 'Claude analysiert…';
      statusEl.className = 'enrich-status enrich-status--info';

      try {
        const enrichment = await enrichCandidate(c, {
          onProgress: (msg) => { statusEl.textContent = msg; },
        });
        c.enrichment = enrichment;
        this.onAction?.('enriched', c, { enrichment });
        this.render();
      } catch (err) {
        statusEl.textContent = `Fehler: ${err.message}`;
        statusEl.className = 'enrich-status enrich-status--error';
        btn.disabled = false;
      }
    });

    // Zuletzt: war der Chart im Vollbild (Horizont-, Zoom- oder Indikator-
    // Wechsel rendern neu), wird der frische Block wieder ins Vollbild gehoben.
    // Muss ans Ende — danach hängt er im <body>, `this.el.querySelector` findet
    // die Chart-Steuerung also nicht mehr.
    if (this.chartFs) {
      if (this._chartWrap?.querySelector('#chart-fs-btn')) this.enterChartFs();
      else this.chartFs = false;
    }
  }
}
