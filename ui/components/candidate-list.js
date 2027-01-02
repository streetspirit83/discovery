import { colorTagOf, COLOR_TAGS } from '../lib/color-tags.js?v=20261206h';
import { setItemSafe } from '../lib/safe-storage.js?v=20261225b';
import { visibleColumns, COLUMN_BY_ID, CARD_LABEL, cardWidths } from '../lib/column-config.js?v=20270102c';
import { bindColumnPress, columnFilterOf, columnFilterOptions, openColumnFilter, passesColumnFilters } from './column-filter.js?v=20261231zc';
import { isinCountry, countrySortKey, flagHtml } from '../lib/isin-country.js?v=20261226n';
import { dynOf, dynSort, DYN } from '../lib/live-dynamics.js?v=20261230a';
import { icons } from '../lib/icons.js?v=20261107a';
import { tvChartUrl } from '../lib/link-builder.js?v=20260819m';
import { computeHealthScore } from '../lib/tv-health-score.js';
import { computeEntryScore }  from '../lib/tv-entry-score.js';
import { computeEntryPrices } from '../lib/tv-entry-prices.js';
import { computeOverallScore } from '../lib/tv-overall-score.js';
import { scoreWarn, SCORE_NEU } from '../lib/score-neu.js?v=20261225d';
import { newScores, NEW_SCORE_CLASS } from '../lib/new-scores.js?v=20261225d';
import { moveOdds, oddsText } from '../lib/move-odds.js?v=20261225d';
import { ptDrift } from '../lib/pt-drift.js?v=20261224b';
import { computeUpsidePotential, monthlyGrowthRate } from '../lib/tv-upside.js';
import { fairValue } from '../lib/tv-reverse-dcf.js?v=20260814o';
import { EXCHANGE_CURRENCY } from '../lib/tv-enrichment.js?v=20261226b';
import { computeMomentumCheck } from '../lib/tv-momentum-check.js';
import { checkTradeRepublic } from '../lib/tr-check.js?v=20260807a';
import { fetchLsQuote } from '../lib/ls-intraday.js?v=20261026a';
import { normalizeExchange } from '../lib/exchange-map.js';
import { megaClusterOf } from '../lib/sector-clusters.js?v=20260807a';
import { atrpCellHTML, ls10Series } from '../lib/spark.js?v=20261103f';
import { sectorCorr, corrTie } from '../lib/sector-corr.js?v=20261231w';
import { eurFactor, rangeInputs, rangeView, rangeTrend } from '../lib/range-levels.js?v=20261104a';
import { levelAlarm } from '../lib/range-alarm.js?v=20261104b';
import { eurBasisFactor, needsEurBasis, barsUnitAdj } from '../lib/eur-basis.js?v=20261103h';
import { candidateTriggeredCount } from '../lib/alerts.js?v=20261231w';
import { classifyCluster, tradeTarget, breakoutEntry, pivotSet, exitLevels } from '../lib/trade-setup.js?v=20260807a';
import { detectBreakoutSetup, detectBreakdownRisk, detectBottomSignal, MIN_SNAPSHOTS, MIN_SNAPSHOTS_BOTTOM, MAX_SNAPSHOTS } from '../lib/ls-history-signals.js?v=20260807a';
import { priceSituation, volRatioPct } from '../lib/setup-metrics.js?v=20261231w';
import { computePriceClusters } from '../lib/price-cluster.js?v=20260807a';
import { lsTrend } from '../lib/ls-trend.js?v=20260807a';
import { trendScore } from '../lib/trend-radar.js?v=20261230t';
import { computeMtfa } from '../lib/tv-mtfa-score.js?v=20260807a';
import { computeBias, trendAge, biasLabel, biasRingSVG, BIAS_LEVELS } from '../lib/tv-sentiment.js?v=20260807a';
import { CLAUDE_LOGO, CHATGPT_LOGO, PERPLEXITY_LOGO } from '../lib/ai-logos.js?v=20261125b';
import { regimeStats } from '../lib/tv-bias-history.js?v=20260807a';
import { instrumentType, instrumentTypeSource, TYPE_LABEL } from '../lib/instrument-type.js?v=20260831a';
import { sma200Trend, SMA_DIR_GLYPH, SMA_DIR_LABEL, SIDE_BAND_PCT, MONTH_BARS } from '../lib/sma-trend.js?v=20260831a';
import { smaTrendScore, smaReversal, REV, TREND_STATUS } from '../lib/sma-trend-score.js?v=20261225o';
import { athDistPct } from '../lib/ath-distance.js?v=20261127a';
import { resBreak1d } from '../lib/res-break.js?v=20261202a';
import { viewInfo, seenState, STALE_DAYS } from '../lib/view-tracker.js?v=20261208c';
import { momentumEntry, momentumEntrySort, ME, ME_LEVEL, ME_PARTS } from '../lib/momentum-entry.js?v=20261231w';
import { trendRisk, trendRiskSort, TW, TW_LEVEL, TW_PARTS } from '../lib/trend-risk.js?v=20261231w';
import { shortNote, lineName, anchorOf } from '../lib/short-history.js?v=20261225c';
import { trendLight, trendLightSort, trendLightSVG, trendLightText, TL } from '../lib/trend-light.js?v=20261229c';
import { RULE_SHORT, ruleSort } from '../lib/trade-rules.js?v=20261230k';
import { sma20Slope, trendSpan, S20 } from '../lib/trend-span.js?v=20261231w';
import { trend200, trend200Sort, T200, T200_STATE } from '../lib/trend200.js?v=20261225c';
import { seatOf, signalsOf } from '../lib/upheaval.js?v=20261231zc';
import { flagImg, countryName } from '../lib/isin-country.js?v=20261226n';
import { esc, spark, atrpBar, dayLine, daySpan, trendSpark, trendArrow, signalTile, rsiTile, sizeRing, scoreRing, about, capText } from './title-bits.js?v=20270102c';
import { mcapUsd } from '../lib/compare-data.js?v=20261231w';
import { cardSma200 } from '../lib/card-sma200.js?v=20261231w';
import { cardFormation, formOn, formSort, formState, FORM_SHORT } from '../lib/pattern-overlay.js?v=20261231zc';
import { cardSignal, cardSignalSort, agoText } from '../lib/card-signal.js?v=20261231zc';
import { formationMarks, scenariosOf } from '../lib/formation-scenarios.js?v=20261231zc';
import { driversOf, gaugeRow } from '../lib/driver-gauge.js?v=20261231zc';
import { bindLongPress, askGlossary } from '../lib/long-press.js?v=20261231x';
import { formationOf } from '../lib/formation-store.js?v=20261231zc';
import { cardChart, cardPrice, cleanHistory } from '../lib/card-chart.js?v=20270101g';
import { cardChartHTML, bindCardChart, PLOT_H } from './card-chart.js?v=20270101h';
import { loadNews } from './upheaval-panel.js?v=20270102c';
import { cardDriver, etfName, ipoText } from '../lib/card-driver.js?v=20270101a';
import { clusterStats, corrBars, earningsIn } from '../lib/card-info.js?v=20270101a';
import { groupName } from '../lib/dyn-groups.js?v=20261229f';
import { websiteOf } from '../lib/sector-tree.js?v=20261231w';
import { tvNewsLang } from '../lib/tv-news.js?v=20261226b';
import { translateCached } from '../lib/translate.js?v=20261229f';

/* ── Kartenansicht (seit 30.12.2026, Vorgabe David) ──────────────────────────
   Zweite Darstellung derselben Liste: Jede Zeile bleibt eine <tr> (Filter, Sortierung, Farbstreifen, lange drücken und Spalte → Reiter gelten
   unverändert), per CSS als Karte gesetzt. Reihenfolge der Zellen wie im Kopf: Auswahl (Flagge) · Symbol · bis zu 3 Werte, danach die Firmenzelle. */
const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
/* Infozeilen unter der Kursgrafik (seit 01.01.2027, Vorgabe David): Banner Mega-Cluster mit Punkteband, Kurs, dann je Zeile Name · kleine Grafik · Wort.
   Signal und Trend stehen schon oben auf der Karte. Zeilen ohne Daten fehlen. Neue Treiber aus `driversOf` erscheinen von selbst. */
const rail = (pos, tone = 'muted') => `<svg viewBox="0 0 64 10" aria-hidden="true"><path d="M2 5H62"/><circle cx="${(5 + 54 * Math.max(0, Math.min(1, pos))).toFixed(1)}" cy="5" r="4" class="dg-${tone}"/></svg>`;
const GLOBE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>';
/* Webseite der Firma aus dem Firmenprofil; fehlt sie, eine Websuche. */
function cardWeb(c, busy) {
  const web = websiteOf(c), name = c.name ?? c.symbol;
  const link = busy ? '<b>wird gesucht …</b>' : `<a href="${esc(web ?? `https://www.google.com/search?q=${encodeURIComponent(`${name} investor relations`)}`)}" target="_blank" rel="noopener">${GLOBE}<b>${web ? esc(web.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/.*$/, '')) : 'im Web suchen'}</b></a>`;
  return `<p class="ci-why ci-web"><span>Webseite</span>${link}</p>`;
}
/* `fold` { open, busy }: Bei Aktien steht alles nach der Kurszeile eingeklappt, Tippen auf die Kurszeile klappt es aus (01.01.2027, David), ETFs haben kaum Zeilen und bleiben offen. `extra` = Signal-Tabelle bei Live, Meldung, Eckdaten. */
function cardInfo(c, info, busy, links, fold, extra = '') {
  const tv = c.tv_data, q = c.ls_quote, cl = info?.cluster ?? clusterStats(c), corr = sectorCorr(c), x = ruleOf(c), z = x ? zoneOf(c, x) : null, e = earningsIn(tv?.earnings_next_date), why = info?.why;
  const pc = (v) => `<b class="${posNegClass(v)}">${cdPct(v)}</b>`, sub = c.sub_sector ? groupName(c.sub_sector) : null;
  const banner = !cl ? '' : `<div class="ci-top"><div><b>${esc(cl.label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${cl.rank ? `<small title="Platz im Mega-Cluster nach der Entwicklung über 1 Monat, unter den Titeln der App">Platz ${cl.rank} von ${cl.n} · 1 M</small>` : ''}</div>${cl.dots ? `<svg viewBox="0 0 320 12" role="img" aria-label="Lage im Cluster über 1 Monat, links schwach, rechts stark"><path d="M4 6H316"/>${cl.dots.map((p) => `<circle cx="${(6 + 308 * p).toFixed(1)}" cy="6" r="2.5"/>`).join('')}<circle cx="${(6 + 308 * cl.own).toFixed(1)}" cy="6" r="5.5" class="is-own"/></svg>` : ''}</div>`;
  const ls = q?.price > 0, price = ls ? cdPrice(q.price * convFromEur()) : null;
  const tag = fold ? 'button' : 'p', kurs = `<${tag} class="ci-kurs${fold ? ' ci-fold' : ''}"${fold ? ` type="button" aria-expanded="${fold.open}" title="Mehr Infos"` : ''}>${price ? `<b>${price}</b>` : ''}<span>Tag ${pc(ls && q.change_pct != null ? q.change_pct : tv?.change_1d)}</span><span>5 T ${pc(tv?.perf_w)}</span><span>1 M ${pc(tv?.perf_1m)}</span>${fold ? icons.chevronDown : ''}</${tag}>`;
  const row = (label, art, word, note, { gl, tab, title = '', tone = '' } = {}) => { const t = gl ? 'button' : 'div'; return `<${t}${gl ? ` type="button" data-gl="${gl}"` : ''} class="ci-row${gl ? ' dg' : tab ? ' has-go' : ''}" title="${esc(title)}"><span>${label}</span><i>${art}</i><span><b${tone ? ` class="dg-${tone}"` : ''}>${esc(word)}</b>${note ? ` <small>${note}</small>` : ''}</span>${tab ? `<button type="button" class="ci-go cd-go" data-tab="${tab}" aria-label="${label} im Detail öffnen">${icons.chevronRight}</button>` : ''}</${t}>`; };   // `tab` = Pfeil rechts springt in den Reiter des Detail-Sheets, nur er (nicht die Zeile)
  const gauges = driversOf(c), n = corr && corrBars(corr.r), zone = !z ? '' : z.at === 'above' ? `ab ${cardMoney(z.hi, z.cur)} −${cdNum(z.gap, 1)}\u00a0%` : z.at === 'broken' ? 'Kurs unter der Kaufzone' : 'in der Kaufzone';
  const rows = [
    busy || why ? `<p class="ci-why" title="${esc(why ? `${why.text} (${why.move}). Vermutung, zeitliche Nähe ist kein Beweis` : '')}"><span>Treiber</span><b>${esc(busy ? 'wird ermittelt …' : why.brief)}</b></p>` : '',
    n ? row('Branche', `<svg viewBox="0 0 64 16" aria-hidden="true">${[4, 7, 10, 13, 16].map((h, i) => `<rect x="${2 + i * 9}" y="${16 - h}" width="6" height="${h}" rx="1"${i < n ? ' class="is-on"' : ''}/>`).join('')}</svg>`, corrTie(corr.r), `${esc(etfName(corr))} ${corr.r.toFixed(2).replace('.', ',').replace('-', '−')}`, { tab: 'trend', title: `Gleichlauf mit dem Branchen-ETF ${corr.etf.sym} über 60 Handelstage · öffnet den Reiter Trend` }) : '',
    x ? row('Einstieg', `<span class="rl-cell__dots">${x.dots.map((d) => `<i class="is-${d.state}"></i>`).join('')}</span>`, x.key === 'na' ? 'Daten fehlen' : RULE_SHORT[x.key][0], zone, { tab: 'trade', title: `${x.title}: ${x.met} von ${x.dots.length} Bedingungen erfüllt · öffnet den Reiter Entry` }) : '',
    gauges.length > 1 ? gaugeRow(gauges) : gauges.map((g) => row(g.label, rail(g.pos, g.tone), g.word, '', { gl: g.gl, title: g.title, tone: g.tone })).join(''),   // mehrere Treiber teilen sich eine Zeile, sonst reicht die Höhe am Handy nicht
    e ? row('Quartal', rail(e.pos), e.days > 1 ? `in ${e.days} Tagen` : e.days ? 'morgen' : 'heute', dm(tv.earnings_next_date * 1000), { tab: 'fundamental', title: 'Nächste Quartalszahlen, rechts = heute, links = in 90 Tagen oder später · öffnet den Reiter Fund.' }) : '',
  ];
  return `<div class="ci-head">${banner}${links?.btn ?? ''}</div>${links?.bar ?? ''}<div class="ci">${kurs}${fold ? `<div class="ci-body"${fold.open ? '' : ' hidden'}>${rows.join('')}${cardWeb(c, fold.busy)}${extra}</div>` : `${rows.join('')}${extra}`}</div>`;
}
/* Glocke oben rechts am Symbol, wenn ein aktiver Alarm da ist (01.01.2027, David; ersetzt die Zeile unter der Kursgrafik). Rot = ausgelöst. Im Archiv prüft niemand, dort keine Glocke. */
function alertBell(c, n, archived) {
  if (!n || archived) return '';
  const hit = candidateTriggeredCount(c), t = `${n} ${n === 1 ? 'aktiver Alarm' : 'aktive Alarme'}${hit ? `, ${hit} ausgelöst` : ''}`;
  return `<span class="cd-bell${hit ? ' is-fired' : ''}" role="img" title="${t}" aria-label="${t}">${icons.bell}</span>`;
}
const cardMoney = (v, cur) => (cur === 'EUR' ? cdPrice(v * convFromEur()) : `${cdNum(v, v >= 10 ? 1 : 2)} ${esc(cur)}`);
const isEtfCard = (c) => instrumentType(c) === 'etf';
const dm = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });
const signed = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0).replace('.', ',')}`);
/** Reine Prozentwerte stehen auf der Karte kurz und ohne Tönung wie in „Umbrüche“. */
const CARD_PCT = { tv_chg1d: 'change_1d', tv_perfw: 'perf_w', tv_perf1m: 'perf_1m', tv_perf3m: 'perf_3m' };
/** Kleine Grafiken der Live-Karte, wählbar im Spalten-Editor (lib/column-config.js). */
const GFX = { atrp_bar: atrpBar, day_line: dayLine, day_span: daySpan, line_3m: (c) => spark(c.tv_data, Math.sign(c.tv_data?.perf_w ?? 0)) };
/* Werte auf der Karte (Variante A, 30.12.2026, Vorgabe David): eine Nachkommastelle mit Einheit, ab 100 % bzw. 1.000 € ohne, unter 10 € zwei. */
const cdNum = (v, d) => Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const cdPct = (v, sign = true) => { if (v == null || !Number.isFinite(+v)) return '—'; const d = Math.abs(v) >= 99.95 ? 0 : 1, z = Math.abs(v) < 0.05; return `${sign ? (z ? '±' : v > 0 ? '+' : '−') : ''}${cdNum(v, d)}<i>%</i>`; };
const cdPrice = (v) => { const n = cdNum(v, v >= 1000 ? 0 : v >= 10 ? 1 : 2); return `${n}<i>${displayCurrency === 'USD' ? '$' : '€'}</i>`; };
const ROLL_MS = 600, GLOW_MS = 1500, noMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rollAt = (from, to, t0, now) => from + (to - from) * (1 - (1 - Math.min(1, Math.max(0, (now - t0) / ROLL_MS))) ** 3);
/**
 * LS-Kurs oder -Veränderung auf der Karte. Beim Laden pulsiert der Wert, danach zählt er vom alten zum neuen Stand und leuchtet grün oder rot.
 * Die Liste wird während eines Laufs mehrmals neu gezeichnet: Startzeiten stehen deshalb am Kurs (`_from`), die Animation läuft versetzt weiter statt neu zu beginnen.
 */
function cardLsCell(c, kind) {
  const q = c.ls_quote, price = kind === 'price', fx = price ? convFromEur() : 1, v = (price ? q.price : q.change_pct) * fx, now = performance.now(), text = price ? cdPrice : cdPct;
  const f = q._from, tip = price ? (lsPriceCell(c).match(/title="([^"]*)"/)?.[1] ?? '') : 'Veränderung zum LS-Schluss des Vortags', cls = [price ? '' : posNegClass(v)];
  let show = v, attr = '';
  if (q._fetching) { cls.push('is-fetching'); attr = ` style="animation-delay:-${Math.round(now % 1100)}ms"`; }
  else if (f && now - f.at < 5000 && !noMotion()) {
    f.t0 ??= now;
    const old = price ? f.price : f.chg, dir = Math.sign(+(q.price - f.price).toFixed(4));
    if (dir && now - f.t0 < GLOW_MS) { cls.push(dir > 0 ? 'cd-up' : 'cd-dn'); attr = ` style="animation-delay:-${Math.round(now - f.t0)}ms"`; }
    if (dir && old != null && now - f.t0 < ROLL_MS) { show = rollAt(old * fx, v, f.t0, now); attr += ` data-roll="${kind}|${old * fx}|${v}|${f.t0}"`; }
  }
  return `<td class="num cd-v"><span class="${cls.filter(Boolean).join(' ')}" title="${tip}"${attr}>${text(show)}</span></td>`;
}

/** Schlüssel für die Dup-Marker: Symbol+Börse normalisiert (wie die Backend-Dedup). */
export const dupKey = (c) => `${normalizeExchange(c.exchange)}:${String(c.symbol ?? '').toUpperCase()}`;

// ── Currency display (USD/EUR switch in subbar) ─────────────────────────────
let displayCurrency = 'USD';
let fxEurUsd = null; // USD per 1 EUR

function nativeCurrency(c) {
  return EXCHANGE_CURRENCY[normalizeExchange(c.exchange)] ?? 'USD';
}

/* ── ETF/Aktie-Label ─────────────────────────────────────────────────────────
 * Sitzt in der zweiten Zeile der Symbol-Zelle neben der Börse — dort ist schon
 * kleine, gedämpfte Typo, das Label kostet also keine eigene Spalte und keine
 * Zeilenhöhe. „Aktie" bleibt bewusst gedämpft, „ETF" trägt Farbe: der Korb ist
 * der Ausnahmefall, den man beim Scannen sehen will.
 * Ist der Typ nur aus dem Namen geraten (noch keine TV-Anreicherung), sagt das
 * der Tooltip — die Zelle selbst tut nicht so, als wäre sie sicher.
 */
/* Sektor-Gruppe einer Zeile für die Sektor-Leiste in Watch + Archiv:
 * Mega-Cluster-Key oder 'none' (ETFs und Titel ohne Sektor). */
export const segmentOf = (c) => megaClusterOf(c.sector) ?? 'none';

/* Herkunft in der Sicht Watch + Archiv: W/A neben dem Typ-Label. */
const BUCKET_TAG = { watch: ['W', 'Liegt in der Watchlist'], archive: ['A', 'Liegt im Archiv'] };
function bucketTag(c) {
  const t = BUCKET_TAG[c._bucket];
  return t ? `<span class="bkt-tag bkt-tag--${c._bucket}" title="${t[1]}">${t[0]}</span>` : '';
}

function typeTag(c) {
  const t   = instrumentType(c);
  // „Aktie" ist der Normalfall und kostet in der schmalen Symbol-Spalte Platz —
  // in der Tabelle trägt nur der ETF ein Label (plus Zeilentönung .row-etf).
  if (t === 'stock') return '';
  const src = instrumentTypeSource(c);
  const tip = src === 'tv'
    ? `Instrumententyp laut TradingView: ${TYPE_LABEL[t]}`
    : `Instrumententyp aus dem Namen abgeleitet: ${TYPE_LABEL[t]} · „TV Daten“ laden für die gesicherte Angabe`;
  return `<span class="type-tag type-tag--${t}${src === 'name' ? ' type-tag--guess' : ''}" title="${tip}">${TYPE_LABEL[t]}</span>`;
}

// Conversion factor native → display. USD↔EUR über den Live-Kurs, Fremdwährungen
// (SEK, GBX, …) über die EUR-Basis; ohne Basis bleiben sie nativ (siehe Spalte „Wä").
function convFactor(c) {
  const fB = eurBasisFactor(c);
  if (fB) return displayCurrency === 'EUR' ? fB : fxEurUsd ? fB * fxEurUsd : 1;
  const native = nativeCurrency(c);
  if (native === displayCurrency || !fxEurUsd) return 1;
  if (native === 'USD' && displayCurrency === 'EUR') return 1 / fxEurUsd;
  if (native === 'EUR' && displayCurrency === 'USD') return fxEurUsd;
  return 1;
}

// Wie convFactor, aber für eine explizit genannte Währung (Yahoo nennt seine).
// null = nicht umrechenbar — dann wird der Wert weggelassen statt verfälscht.
function convFactorFor(cur) {
  const n = cur ?? 'USD';
  if (n === displayCurrency) return 1;
  if (n === 'USD' && displayCurrency === 'EUR' && fxEurUsd) return 1 / fxEurUsd;
  if (n === 'EUR' && displayCurrency === 'USD' && fxEurUsd) return fxEurUsd;
  return n === 'USD' || n === 'EUR' ? null : null;
}

function fmtPrice(c, v, dec = 2) {
  return v == null ? '—' : fmtNum(v * convFactor(c), dec);
}

// LS quotes are always in EUR (the Trade-Republic venue), independent of the
// stock's home exchange. Convert to the active display currency (EUR→USD only).
function convFromEur() {
  if (displayCurrency === 'EUR' || !fxEurUsd) return 1;
  return fxEurUsd;
}

// Colour an SMA level by its position vs. the current price: 'pos' (green) when
// the SMA sits at/below the price (price above its average = bullish support),
// 'neg' (red) when it sits above the price. Compared in display currency so the
// LS price (EUR) and the native SMA are apples-to-apples. Reference = live LS
// price, else the TV close.
function smaRefDisplay(c) {
  const ls = c.ls_quote?.price;
  if (ls != null) return ls * convFromEur();
  const close = c.tv_data?.close_1m ?? c.tv_data?.close;
  return close == null ? null : close * convFactor(c);
}
function smaVsPriceClass(c, smaNative) {
  if (smaNative == null) return '';
  const refDisplay = smaRefDisplay(c);
  if (refDisplay == null) return '';
  return smaNative * convFactor(c) <= refDisplay ? 'pos' : 'neg';
}
// Abstand des Kurses zur SMA in % (positiv = Kurs über der SMA). Gleiche Referenz
// wie smaVsPriceClass: LS-Kurs, sonst TV-Schluss; beide Seiten in Anzeigewährung.
function smaDistPct(c, smaNative) {
  const refDisplay = smaRefDisplay(c);
  const sma = smaNative != null ? smaNative * convFactor(c) : null;
  return refDisplay != null && sma > 0 ? (refDisplay / sma - 1) * 100 : null;
}

// Setup-Spalte (Preis-Situation): lib/setup-metrics.js, gemeinsam mit der Setup-Matrix im Monitor.

// Initial suggestions for the editable entry/target fields:
// Entry orientiert sich an der SMA20 (kurzfristige Mittellinie, Fallback Kurs),
// Ziel = Entry × 1,2 (mind. 20 % Upside).
function suggestedEntry(c) {
  const tv = c.tv_data;
  if (!tv) return null;
  const v = tv.sma20 ?? tv.close_1m ?? tv.close;
  return v != null ? Math.round(v * 100) / 100 : null;
}
function suggestedTarget(c) {
  const base = c.my_entry ?? suggestedEntry(c);
  return base != null ? Math.round(base * 1.2 * 100) / 100 : null;
}
function priceInput(c, field) {
  const own = c[field];
  const nativeVal = own ?? (field === 'my_entry' ? suggestedEntry(c) : suggestedTarget(c));
  // Display in the selected currency; storage stays native (the change
  // handler converts back via convFactor).
  const val = nativeVal != null ? Math.round(nativeVal * convFactor(c) * 100) / 100 : '';
  return `<input type="number" step="any" class="price-input${own == null ? ' is-suggested' : ''}" data-field="${field}" value="${val}" placeholder="—" title="${own == null ? 'Vorschlag (kursiv) – editierbar, wird beim Ändern gespeichert' : 'Eigener Wert'} · Anzeige in ${displayCurrency}, gespeichert in ${nativeCurrency(c)}">`;
}

const TV_LOGO = new URL('../icons/tradingview.svg', import.meta.url).href; // lokal seit 13.12.2026 (die TV-Adresse liefert 403)
const ST_LOGO = 'https://avatars.githubusercontent.com/u/30304?s=200&v=4';
const YH_LOGO = 'https://s.yimg.com/os/creatr-uploaded-images/2021-04/05009f00-a857-11eb-bfd7-56b7773a2529';

const STATE_LABELS = {
  new: 'Neu', reviewed: 'Gesehen', promoted: 'Promoted',
  dismissed: 'Abgelehnt', imported: 'Importiert',
};
const STATE_ORDER  = ['new', 'reviewed', 'promoted', 'dismissed', 'imported'];

const COL_WIDTH_KEY = 'discovery.colwidths.v1';

const ADAPTER_COLORS = {
  openinsider:            '#e67e22',
  'boerse-frankfurt':     '#3498db',
  'etf-holdings':         '#2ecc71',
  stocktwits:             '#1d9bf0',
  'yahoo-trending':       '#6001d2',
  'yahoo-growth':         '#9b59b6',
  'tradingview-screener': '#2962ff',
};

// ── Formatters ───────────────────────────────────────────────────────────────

function fmtPct(v) {
  if (v == null) return '—';
  return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%';
}
/* Intl-Formatter einmal bauen: toLocaleString/-DateString legen bei jedem Aufruf
   einen neuen an – bei ~470 Zeilen × vielen Zellen kostete das Sekunden je Zeichnung. */
const NUM_FMT = new Map();
const numFmt = (dec) => { let f = NUM_FMT.get(dec); if (!f) NUM_FMT.set(dec, (f = new Intl.NumberFormat('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }))); return f; };
const NUM_PLAIN = new Intl.NumberFormat('de-DE');
const DATE_DMY = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const DATE_DM_SHORT = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
function fmtNum(v, dec = 2) {
  if (v == null) return '—';
  return numFmt(dec).format(Number(v));
}
/* Große Beträge kompakt (T/B/M). Wird auch für EBITDA benutzt, das — anders als
   die Marktkapitalisierung — negativ sein kann: deshalb über den Betrag skalieren
   und das Vorzeichen wieder vorne dranhängen (sonst rutscht ein Verlust in den
   toLocaleString()-Zweig und sprengt als „-400.000.000" die Spalte). */
function fmtMCap(mc) {
  if (mc == null) return '—';
  const sign = mc < 0 ? '−' : '';
  const v = Math.abs(mc);
  if (v >= 1e12) return `${sign}${(v / 1e12).toFixed(1)}T`;
  if (v >= 1e9)  return `${sign}${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6)  return `${sign}${(v / 1e6).toFixed(0)}M`;
  return `${sign}${NUM_PLAIN.format(v)}`;
}
function fmtDate(ts) {
  if (!ts) return '—';
  return DATE_DMY.format(new Date(ts * 1000));
}
function posNegClass(v) {
  if (v == null) return '';
  return v > 0 ? ' pos' : v < 0 ? ' neg' : '';
}
function rsiClass(v) {
  if (v == null) return '';
  if (v >= 70) return ' neg';
  if (v <= 30) return ' pos';
  return '';
}
export function capSizeFromMC(mc) {
  if (mc == null) return null;
  if (mc < 300e6) return 'micro';
  if (mc < 2e9)   return 'small';
  if (mc < 50e9)  return 'mid';
  return 'large';
}

/* Aktuelles Volumen ÷ Ø-Volumen: `volRatioPct` aus lib/setup-metrics.js (hier weiter exportiert). */
export { volRatioPct };
function volRatioCell(c, days) {
  const r = volRatioPct(c, days);
  if (r == null) return '—';
  return `<span class="${r >= 150 ? 'vol-spike' : r >= 100 ? 'pos' : ''}">${r.toFixed(0)}%</span>`;
}
function tvRatingClass(r) {
  if (r == null) return 'neutral';
  if (r > 0.5)   return 'strong-buy';
  if (r > 0.1)   return 'buy';
  if (r < -0.5)  return 'strong-sell';
  if (r < -0.1)  return 'sell';
  return 'neutral';
}
function tvRatingGlyph(r) {
  if (r == null) return '?';
  if (r > 0.5)   return '↑↑';
  if (r > 0.1)   return '↑';
  if (r < -0.5)  return '↓↓';
  if (r < -0.1)  return '↓';
  return '→';
}
function timeAgo(isoStr) {
  if (!isoStr) return '–';
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
const SINCE_TIME = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
const SINCE_FULL = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
// Meta-Ansicht „Seit": Datum, darunter Uhrzeit · Alter (eine Stufe kleiner).
function sinceCell(c) {
  const t = c.first_discovered_at ? new Date(c.first_discovered_at) : null;
  if (!t || isNaN(t)) return '—';
  return `<span class="since-cell" title="${SINCE_FULL.format(t)}"><span class="since-date">${DATE_DMY.format(t)}</span>`
    + `<span class="since-sub">${SINCE_TIME.format(t)} \u00b7 ${timeAgo(c.first_discovered_at)}</span></span>`;
}
// Meta-Ansicht „Gesehen“: wie oft das Detail-Sheet offen war (alle Geräte) (≥ 3 s), darunter vor wie vielen Tagen.
function seenCell(c) {
  const v = viewInfo(c);
  if (!v) return '<span class="since-cell" title="Auf diesem Gerät noch nie im Detail geöffnet"><span class="since-date seen-never">nie</span></span>';
  const d = Math.floor((Date.now() - v.last) / 86400000);
  const ago = d <= 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} T`;
  return `<span class="since-cell" title="${v.n}× geöffnet · zuletzt ${SINCE_FULL.format(new Date(v.last))} · nur dieses Gerät"><span class="since-date">${v.n}×</span>`
    + `<span class="since-sub${d > STALE_DAYS ? ' seen-stale' : ''}">${ago}</span></span>`;
}
function getLatestSignal(c) {
  if (!c.sources?.length) return '';
  return c.sources[c.sources.length - 1].info_snippet ?? '';
}
function renderSourceBadges(sources) {
  return [...new Set(sources.map((s) => s.adapter))]
    .map((a) => {
      // TradingView labels: black background, white ink.
      if (a === 'tradingview-screener') {
        return `<span class="badge" style="background:#000;color:#fff;border:1px solid #000">${a}</span>`;
      }
      const color = ADAPTER_COLORS[a] ?? '#888';
      return `<span class="badge" style="background:${color}18;color:${color};border:1px solid ${color}55">${a}</span>`;
    }).join(' ');
}

/* Breite Volltext-Suche (Topbar): ein Haystack je Kandidat über Identität
 * (Symbol/Name/ISIN/Börse), Einordnung (Sektor/Industrie/Währung/Status),
 * Signal-Quellen, Financial-Health-Label (z. B. „Solide", „Fragil") sowie
 * Notizen und AI-These. Mehrere Suchbegriffe = UND-Verknüpfung. */
function searchHaystack(c) {
  const h = liveHealthScore(c.tv_data);
  return [
    c.symbol, c.name, c.isin, c.exchange, normalizeExchange(c.exchange),
    c.sector, c.sub_sector, nativeCurrency(c), c.workspace_state,
    ...(c.sources ?? []).flatMap((s) => [s?.adapter, s?.signal_type]),
    h?.label, h?.labelCode,
    c.notes, c.enrichment?.thesis_short,
  ].filter(Boolean).join(' ').toLowerCase();
}

function matchesSearch(c, query) {
  const terms = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = searchHaystack(c);
  return terms.every((t) => hay.includes(t));
}

function sortValue(c, col) {
  const tv = c.tv_data;
  if (col === 'trade_lstrend') return lsTrend(c)?.ratePct ?? null;
  if (col === 'trade_trendscore') return trendScore(c)?.score ?? null;
  // Trade view pivot columns: trade_piv_<lvl><tf>, e.g. trade_piv_r1w / trade_piv_s3m
  if (col.startsWith('trade_piv_')) {
    const m = col.slice(10);
    return pivotVal(tv, m.slice(-1), m.slice(0, 2));
  }
  switch (col) {
    case 'symbol':    return c.symbol.toLowerCase();
    case 'name':      return c.name ? c.name.toLowerCase() : null;
    case 'isin_cc':   return countrySortKey(isinCountry(c.isin));   // Land laut ISIN, alphabetisch nach deutschem Namen
    case 'sector':    return c.sector ? c.sector.toLowerCase() : null;
    case 'sub_sector':return c.sub_sector ? c.sub_sector.toLowerCase() : null;
    case 'seen':      return viewInfo(c)?.last ?? 0;
    case 'discovered':return c.first_discovered_at ? new Date(c.first_discovered_at).getTime() : null;
    case 'state':     return STATE_ORDER.indexOf(c.workspace_state);
    case 'sources':   return c.sources.length;
    case 'tv_chg1d':  return tv?.change_1d ?? null;
    case 'tv_close':  return tv?.close_1m ?? tv?.close ?? null;
    case 'tv_chg1w':  return tv?.change_1w ?? null;
    case 'tv_chg1m':  return tv?.change_1m ?? null;
    case 'tv_perfw':  return tv?.perf_w ?? null;
    case 'tv_perf1m': return tv?.perf_1m ?? null;
    case 'tv_h1m':    return tv?.high_1m ?? null;
    case 'tv_l1m':    return tv?.low_1m ?? null;
    case 'tv_h52hi':  return tv?.price_52_week_high ?? null;
    case 'tv_h52lo':  return tv?.price_52_week_low ?? null;
    case 'tv_hall':   return tv?.high_all ?? null;
    case 'tv_lall':   return tv?.low_all ?? null;
    case 'tv_perfall':return tv?.perf_all ?? null;
    case 'tv_aroondn120': return tv?.aroon_down_120 ?? null;
    case 'tv_aroondn1m':  return tv?.aroon_down_1m ?? null;
    case 'tv_aroonup120': return tv?.aroon_up_120 ?? null;
    case 'tv_aroonup1m':  return tv?.aroon_up_1m ?? null;
    case 'tv_macdsig': return tv?.macd_signal ?? null;
    case 'tv_rsi':         return tv?.rsi ?? null;
    case 'tv_trend_score':          return tv?.trend_score?.total          ?? null;
    case 'tv_entry_score':          return liveEntryScore(tv)?.total       ?? null;
    case 'tv_overall_score':        return liveOverallScore(tv)?.total     ?? null;
    case 'score_neu':               return newScores(c).score.total;
    case 'substanz':                return newScores(c).sub.total;
    case 'odds_up':                 return moveOdds(c)?.up   ?? null;
    case 'odds_down':               return moveOdds(c)?.down ?? null;
    case 'pt_drift':                return ptDrift(tv)?.diff ?? null;
    case 'tv_upside':   return computeUpsidePotential(tv)?.upside   ?? null;
    case 'tv_downside': return computeUpsidePotential(tv)?.downside ?? null;
    case 'tv_perf3m':   return tv?.perf_3m ?? null;
    case 'tv_perf6m':   return tv?.perf_6m ?? null;
    case 'tv_growth6m': return monthlyGrowthRate(tv?.perf_6m, 6);
    case 'tv_volm':     return tv?.volatility_m ?? null;
    case 'tv_atrp':     return tv?.atrp ?? null;
    case 'tv_pivr2':    return tv?.pivot_r2 ?? null;
    case 'tv_pivs2':    return tv?.pivot_s2 ?? null;
    case 'tv_h3m':      return tv?.high_3m ?? null;
    case 'tv_l3m':      return tv?.low_3m ?? null;
    case 'tv_analysts': return tv?.recommendation_total ?? null;
    // Sortiert wird nach dem POTENZIAL, nicht nach dem Zielpreis: 340 sagt für
    // sich nichts, „+18 % zum Kurs" ist über alle Titel hinweg vergleichbar.
    // 10T-LS-Sparkline: sortiert nach dem Zuwachs über das Fenster, nicht nach
    // der Kurvenform — „höchster Zuwachs zuerst" ist die Frage dahinter.
    case 'ls10':        return ls10Series(c)?.chgPct ?? null;
    case 'sec_corr':    return sectorCorr(c)?.r ?? null;
    case 'color_tag':   { const i = COLOR_TAGS.findIndex((t) => t.key === c.color_tag); return i < 0 ? null : i; } // Farbe: Reihenfolge der Palette, ohne Farbe ans Ende
    case 'sec_rs':      return sectorCorr(c)?.rel?.perf_3m ?? null;   // Leader/Nachzügler: rel. Stärke 3M gegen den ETF
    case 'tv_pt':       return ptUpsidePct(c);
    case 'tv_fair':     { const f = fairPriceDisp(c); return f?.upside != null ? f.upside * 100 : null; }
    case 'currency':    return nativeCurrency(c);
    case 'my_entry':    return c.my_entry ?? null;
    case 'my_target':   return c.my_target ?? null;
    case 'setup':       return priceSituation(tv)?.icon ?? null;
    case 'trade_cluster':     return classifyCluster(tv)?.idx ?? null;
    case 'trade_sup_cl':      return priceClustersFor(c)?.nearestSup?.score ?? null;
    case 'trade_res_cl':      return priceClustersFor(c)?.nearestRes?.score ?? null;
    case 'trade_target':      return tradeTarget(tv) ?? null;
    case 'trade_brk20':       return breakoutEntry(tv) ?? null;
    case 'trade_bottom': {
      const b = detectBottomSignal(c.ls_history);
      return b?.isBottom ? b.bottomPrice : null;
    }
    case 'trade_exs_low10':   return exitLevel(c, 'short', 'low10')?.value ?? null;
    case 'trade_exs_sma20':   return exitLevel(c, 'short', 'sma20mom')?.value ?? null;
    case 'trade_exs_2wlow':   return exitLevel(c, 'short', 'low2w')?.value ?? null;
    case 'trade_exs_l1m':     return exitLevel(c, 'short', 'l1m')?.value ?? null;
    case 'trade_exs_chand':   return exitLevel(c, 'short', 'chand')?.value ?? null;
    case 'trade_exl_l3m':     return exitLevel(c, 'long', 'l3m')?.value ?? null;
    case 'trade_exl_sma200':  return exitLevel(c, 'long', 'sma200')?.value ?? null;
    case 'trade_exl_chand':   return exitLevel(c, 'long', 'chand')?.value ?? null;
    case 'trade_dem_r1w':     return tv?.pivot_demark_r1_1w ?? null;
    case 'trade_dem_s1w':     return tv?.pivot_demark_s1_1w ?? null;
    case 'trade_breakout':    return detectBreakoutSetup(c.ls_history, classifyCluster(tv)?.avgVol)?.breakoutProbabilityPct ?? null;
    case 'trade_breakdown':   return detectBreakdownRisk(c.ls_history, classifyCluster(tv)?.avgVol)?.breakdownProbabilityPct ?? null;
    case 'momentum':    return c.momentum_check?.total ?? ({ green: 3, yellow: 2, red: 1 }[c.momentum_check?.verdict] ?? null);
    case 'tr_check':    return c.tr_check == null ? null : (c.tr_check.tradable ? 2 : c.tr_check.tradable === false ? 1 : 0);
    case 'ls_price':    return c.ls_quote?.price ?? null;
    case 'ls_chg':      return c.ls_quote?.change_pct ?? null;
    case 'dyn':         return dynSort(c);
    case 'mk_entry':    return c.mk_entry ?? null;
    case 'mk_pl':       return plData(c)?.pct ?? null;
    case 'mk_pl_abs':   return plData(c)?.absEur ?? null;
    case 'range52':     return rangePos(c.tv_data) ?? null;
    case 'line_3m':     return tv?.perf_3m ?? null;
    case 'day_line':
    case 'day_span': {   // Lage in der Tagesspanne, 1 = am Tageshoch
      const q = c.ls_quote;
      return q?.price > 0 && q.day_high > q.day_low ? (q.price - q.day_low) / (q.day_high - q.day_low) : null;
    }
    case 'atrp_bar':
    case 'atrp': {       // sort by current spread, signed → green (up) to red (down)
      const a = c.tv_data?.atrp;
      const ch = c.ls_quote?.change_pct ?? c.tv_data?.change_1d;
      return (a > 0 && ch != null) ? ch / a : null;
    }
    case 'signal':      return c.momentum_check?.total ?? (c.tv_data?.recommend_all_1m ?? null);
    case 'bias':        return computeBias(c.tv_data)?.score ?? null;
    // Sortiert nach dem Ø-Wachstum (der angezeigten Zahl), nicht nach der
    // Pfeilrichtung — sonst fielen alle „seitwärts"-Zeilen in einen Topf.
    case 'sma200_trend':return sma200Trend(c.swing_analysis)?.avgMonthlyPct ?? null;
    case 'prog_score':  return prognoseOf(c)?.score ?? null;
    case 'sma_ts':      return smaTrendScore(c)?.score ?? null;
    case 'ath_dist':    return athDistPct(c);
    case 'sma_rev':     return smaReversal(c)?.r ?? null;
    case 'res_brk':     return resBreak1d(c)?.pct ?? null;
    case 'trend_age':   return trendDuration(c)?.days ?? null;
    case 'analyst_net': return c.analyst_30d?.net ?? null;
    case 'setup_mix':   return setupMixSort(c);
    case 'q_entry':     return momentumEntrySort(c);
    case 'tw':          return trendRiskSort(c);
    case 'trend_light': return trendLightSort(c);
    case 'trade_rule':  return ruleSort(ruleOf(c));
    case 'formation':   return formSort(c);
    case 'trend200':    return trend200Sort(c);
    case 'sma20_slope': return sma20Slope(c)?.p5 ?? null;
    case 'crv':         return momentumEntry(c)?.crv ?? null;
    // Nähe zählt, nicht die Richtung: gebrochene Levels stehen ebenfalls oben.
    case 'range_sup':   return rangeOf(c)?.distSup != null ? Math.abs(rangeOf(c).distSup) : null;
    case 'range_res':   return rangeOf(c)?.distRes != null ? Math.abs(rangeOf(c).distRes) : null;
    case 'range_pos':   return rangeOf(c)?.pos ?? null;
    case 'tv_health_score':         return tv?.health_score?.total         ?? null;
    case 'tv_cycle_score':          return tv?.cycle_score?.total          ?? null;
    case 'tv_trend_strength_score': return tv?.trend_strength_score?.total ?? null;
    case 'tv_mtfa':                 return computeMtfa(tv)?.score           ?? null;
    case 'tv_sma20':  return tv?.sma20 ?? null;
    case 'tv_sma50':  return tv?.sma50 ?? null;
    case 'tv_sma100': return tv?.sma100 ?? null;
    case 'tv_sma200': return tv?.sma200 ?? null;
    case 'tv_sma200_dist': return smaDistPct(c, tv?.sma200);
    case 'tv_macd':   return tv?.macd ?? null;
    case 'tv_adx':    return tv?.adx ?? null;
    case 'tv_cci':    return tv?.cci20_1m ?? null;
    case 'tv_donchlo':return tv?.donch_ch20_lower_1m ?? null;
    case 'tv_donchhi':return tv?.donch_ch20_upper_1m ?? null;
    case 'tv_pe':          return tv?.pe_ttm ?? null;
    case 'tv_div':         return tv?.dividend_yield ?? null;
    case 'tv_eps':         return tv?.basic_eps_net_income ?? null;
    case 'tv_long_entry':  return liveEntryPrices(tv)?.longEntry  ?? null;
    case 'tv_short_entry': return liveEntryPrices(tv)?.shortEntry ?? null;
    case 'tv_earnings':    return tv?.earnings_next_date ?? null;
    case 'tv_ebitdagrowth':return tv?.ebitda_yoy_growth_fy ?? null;
    case 'tv_ebitda': return tv?.ebitda ?? null;
    case 'tv_grossmargin': return tv?.gross_margin ?? null;
    case 'tv_roic':        return tv?.return_on_invested_capital ?? null;
    case 'tv_grossgrowth': return tv?.gross_profit_yoy_growth_fy ?? null;
    case 'tv_mom1m':  return tv?.mom_1m ?? null;
    case 'tv_vol':    return tv?.volatility ?? null;
    case 'tv_beta':   return tv?.beta ?? null;
    case 'tv_beta3y': return tv?.beta_3_year ?? null;
    case 'tv_vol10d': return tv?.avg_vol_10d ?? null;
    case 'tv_vol30d': return tv?.average_volume_30d_calc ?? null;
    case 'trade_volr10': return volRatioPct(c, 10);
    case 'trade_volr30': return volRatioPct(c, 30);
    case 'tv_rating':  return tv?.rating ?? null;
    case 'tv_rating1m':return tv?.recommend_all_1m ?? null;
    case 'tv_mcap':   return tv?.market_cap ?? null;
    case 'card_signal': return cardSignalSort(c);
    case 'mcap_usd':  return mcapUsd(c);   // Karten: Ring der Substanz, vergleichbar über Währungen
    case 'trend_span':  { const s = trendSpan(c); return s ? s.dir * s.days : null; }          // Karten: + aufwärts, − abwärts
    case 'trend_fresh': { const s = trendSpan(c); return s ? (s.dir > 0 ? 1e4 : 0) - s.days : null; }   // frischester Aufwärtstrend zuerst
    case 'star':      return c.in_portfolio ? 1 : 0;
    case 'broker':    return c.broker_armed ? 1 : 0;
    case 'watch':     return c.watch_flag ? 1 : 0;
    default:          return '';
  }
}

// ── Trade view cells ─────────────────────────────────────────────────────────
// LS-history snapshots are attached by app.js as `c.ls_history` (10-day rolling,
// only populated for watch-bucket tickers — the nightly snapshot covers watch).

function fmtVol(v) { return v == null ? '—' : fmtMCap(v); }

function renderCluster(c) {
  const cl = classifyCluster(c.tv_data);
  if (!cl) return '—';
  const tv = c.tv_data;
  const tip = `ATRP ${fmtNum(tv?.atrp, 1)}% · MCap ${fmtMCap(tv?.market_cap)}`
    + ` · Vol-Basis Ø V${cl.volBasis} (${fmtVol(cl.avgVol)})`
    + ` · ATR-Mult ${cl.atrMult} · Gewinnziel +${cl.gainPct}%`
    + (cl.atrpIdx != null && cl.mcapIdx != null && cl.atrpIdx !== cl.mcapIdx
      ? ` · ATRP→${CLUSTER_SHORT[cl.atrpIdx]} / MCap→${CLUSTER_SHORT[cl.mcapIdx]} (ATRP 2× gewichtet)` : '');
  return `<span class="cluster-badge cluster-badge--${cl.key}" title="${tip}">${cl.label}</span>`;
}
const CLUSTER_SHORT = ['Stab', 'Mod', 'Mom', 'Hyp'];

function renderTradeTarget(c) {
  const cl = classifyCluster(c.tv_data);
  const t = tradeTarget(c.tv_data, cl);
  if (t == null) return '—';
  return `<span class="pos" title="Kurs + ${cl.gainPct}% (Cluster ${cl.label})">${fmtPrice(c, t)}</span>`;
}

// Short-Entry: 20-day breakout level (own column).
function renderBrk20(c) {
  const be = breakoutEntry(c.tv_data);
  if (be == null) return '<span class="muted-dash" title="Kein high|20 – „TV Daten“ neu laden">—</span>';
  return `<span title="Breakout-Entry: high|20 + 0,01% (high|20 = ${fmtPrice(c, c.tv_data?.high_20d)})">${fmtPrice(c, be)}</span>`;
}

// Short-Entry: bottom-stabilization signal (own column) — label + bottom price
// when all four criteria hold, otherwise the criteria status in the tooltip.
function renderBottom(c) {
  const hist = c.ls_history;
  if (!Array.isArray(hist) || !hist.length) return `<span class="muted-dash" title="${NO_HISTORY_TIP}">—</span>`;
  const b = detectBottomSignal(hist);
  if (!b) return shortHistoryCell(hist);
  if (b.isBottom) {
    // Bottom price is EUR (LS) → convert to native before display conversion.
    const f = lsToNativeFactor(c);
    const priceTxt = f != null ? fmtPrice(c, b.bottomPrice * f) : `${fmtNum(b.bottomPrice)} €`;
    return `<span class="bottom-tag" title="Bottom-Stabilisierung (alle 4 Kriterien) · ${b.basis === 'swing-low' ? 'bestätigtes Swing-Low' : 'Kapitulations-Tief'}">B ${priceTxt}</span>`;
  }
  const st = (v) => (v ? '✓' : '✗');
  const k = b.criteria;
  return `<span class="muted-dash" title="Kein Bottom · Trend-Abflachung ${st(k.trendFlattening)} · Volumen@Support ${st(k.decliningVolumeNearSupport)} · Candle-Shift ${st(k.candleShift)} · Range-Kompression ${st(k.rangeCompression)}">—</span>`;
}

// Long-Entry: one classic pivot per column (tf: 'w'|'m', lvl: 'r1'…'s3').
function pivotCell(c, tf, lvl) {
  const v = pivotSet(c.tv_data)?.[tf]?.[lvl];
  return v == null ? '—' : fmtPrice(c, v);
}
function pivotVal(tv, tf, lvl) { return pivotSet(tv)?.[tf]?.[lvl] ?? null; }

// Exit ladders: one level per column, addressed by its trade-setup key.
// (lsToNativeFactor is declared below in the price-cluster section.)
function exitLevel(c, side, key) {
  const ex = exitLevels(c.tv_data, undefined, c.ls_history, lsToNativeFactor(c));
  return ex?.[side]?.find((x) => x.key === key) ?? null;
}
function exitCell(c, side, key) {
  const lvl = exitLevel(c, side, key);
  if (!lvl) {
    // LS-based levels are missing without history; TV-based ones without TV data.
    const lsBased = key === 'low10' || key === 'low2w';
    const tip = lsBased && !(Array.isArray(c.ls_history) && c.ls_history.length) ? NO_HISTORY_TIP : 'Eingangswerte fehlen – „TV Daten“ laden';
    return `<span class="muted-dash" title="${tip}">—</span>`;
  }
  const days = (key === 'low10' || key === 'low2w') && Array.isArray(c.ls_history) ? ` · aus ${c.ls_history.length} LS-Tagen` : '';
  return `<span title="${lvl.label}${days}">${fmtPrice(c, lvl.value)}</span>`;
}

// Breakout group: Demark weekly pivots (own columns).
function demarkCell(c, field) {
  const v = c.tv_data?.[field];
  return v == null ? '—' : fmtPrice(c, v);
}

// ── Price clusters (confluence zones) ────────────────────────────────────────

// LS prices are always EUR; TV levels are native. Factor EUR → native
// (EUR-native 1 · USD-native via FX · sonst null = LS-Level überspringen).
function lsToNativeFactor(c) {
  const fB = eurBasisFactor(c);
  if (fB) return 1 / fB;
  const nat = nativeCurrency(c);
  if (nat === 'EUR') return 1;
  if (nat === 'USD' && fxEurUsd) return fxEurUsd;
  return null;
}

// Native-currency reference price: live LS (EUR) converted where possible,
// else the TV close — cluster sides must be judged in the levels' currency.
function nativeRefPrice(c) {
  const ls = c.ls_quote?.price;
  const f = lsToNativeFactor(c);
  if (ls != null && f != null) return ls * f;
  return c.tv_data?.close_1m ?? c.tv_data?.close ?? null;
}

function priceClustersFor(c) {
  const bottom = detectBottomSignal(c.ls_history);
  const extraLevels = bottom?.isBottom && bottom.bottomPrice != null
    ? [{ price: bottom.bottomPrice, label: 'Bottom (LS)', family: 'ls', w: 3, lsPrice: true }]
    : [];
  return computePriceClusters(c.tv_data, {
    lsHistory: c.ls_history,
    extraLevels,
    refPrice: nativeRefPrice(c),
    lsToNative: lsToNativeFactor(c),
  });
}

// Cluster cell: zone mid + score, full zone details in a tap-friendly popover
// (`.cell-tip` button — works on touch, never triggers the row→detail open).
function renderClusterCell(c, side) {
  const pc = priceClustersFor(c);
  const cl = side === 'sup' ? pc?.nearestSup : pc?.nearestRes;
  if (!cl) return `<span class="muted-dash" title="${side === 'sup' ? 'Kein Support-Cluster unter dem Kurs' : 'Kein Resistance-Cluster über dem Kurs'} (min. 2 Level nötig)">—</span>`;
  const tip = `${side === 'sup' ? 'Support' : 'Resistance'}-Cluster ${fmtPrice(c, cl.lo)}–${fmtPrice(c, cl.hi)}`
    + `\nScore ${fmtNum(cl.score, 1)} · Abstand ${fmtPct(cl.distPct)}${cl.distAtr != null ? ` / ${fmtNum(Math.abs(cl.distAtr), 1)}×ATR` : ''}`
    + `\nQuellen: ${cl.members.map((m) => m.label).join(' · ')}`;
  const strong = cl.score >= 6 ? ' clu--strong' : '';
  return `<button type="button" class="cell-tip clu clu--${side}${strong}" data-tip="${tip.replace(/"/g, '&quot;')}" aria-label="Cluster-Details">
    ${fmtPrice(c, cl.mid)}<span class="clu-score">${fmtNum(cl.score, 1)}</span>
  </button>`;
}

// Tap/click popover for data cells (title tooltips are invisible on touch).
let tipEl = null, tipFor = null;
function hideCellTip() { tipEl?.remove(); tipEl = null; tipFor = null; }
function toggleCellTip(trigger) {
  if (tipFor === trigger) { hideCellTip(); return; }
  hideCellTip();
  const text = trigger.dataset.tip;
  if (!text) return;
  tipEl = document.createElement('div');
  tipEl.className = 'cell-tip-pop';
  tipEl.textContent = text;
  document.body.appendChild(tipEl);
  const r = trigger.getBoundingClientRect();
  const rect = tipEl.getBoundingClientRect();
  const x = Math.min(Math.max(8, r.left + r.width / 2 - rect.width / 2), window.innerWidth - rect.width - 8);
  let y = r.top - rect.height - 8;
  if (y < 8) y = r.bottom + 8;
  tipEl.style.left = `${x}px`;
  tipEl.style.top = `${y}px`;
  tipFor = trigger;
}
// Close on any outside tap or scroll (capture so table scrolling closes it too).
document.addEventListener('pointerdown', (e) => { if (tipEl && !e.target.closest('.cell-tip')) hideCellTip(); }, true);
document.addEventListener('scroll', hideCellTip, true);

const NO_HISTORY_TIP = '10-Tage-LS-Historie fehlt – nightly Snapshot läuft nur für den Watch-Bucket';

// History attached but still too short for the detectors (they need ≥5 days,
// bottom ≥6; the nightly snapshot adds one day per weekday). Show the fill
// level instead of a bare dash so a growing history is visible.
function shortHistoryCell(hist) {
  return `<span class="muted-dash" title="Erst ${hist.length} von ${MAX_SNAPSHOTS} Snapshot-Tagen – Signale ab ${MIN_SNAPSHOTS} Tagen (Bottom ab ${MIN_SNAPSHOTS_BOTTOM}) · Snapshot läuft werktags 21:30 UTC">${hist.length}/${MAX_SNAPSHOTS}T</span>`;
}

function probCriteriaCodes(criteria, map) {
  return Object.entries(map).filter(([k]) => criteria[k]).map(([, code]) => code).join('+') || 'keine Kriterien';
}

function renderBreakoutProb(c) {
  const cl = classifyCluster(c.tv_data);
  const r = detectBreakoutSetup(c.ls_history, cl?.avgVol);
  if (!r) {
    if (Array.isArray(c.ls_history) && c.ls_history.length) return shortHistoryCell(c.ls_history);
    return `<span class="muted-dash" title="${NO_HISTORY_TIP}">—</span>`;
  }
  const codes = probCriteriaCodes(r.criteria, {
    extendedNarrowRange: 'Range', volumeConfirmation: 'Vol', moneyFlowBullish: 'MF', flatTopBullFlag: 'Flag',
  });
  const dm = c.tv_data?.pivot_demark_r1_1w;
  const tip = `Breakout nächste ~10T (Heuristik): ${codes}`
    + (dm != null ? ` · Demark R1|1W ${fmtPrice(c, dm)}` : '')
    + (c.tv_data?.rsi != null ? ` · RSI ${fmtNum(c.tv_data.rsi, 0)} (überkauft ≠ Malus)` : '');
  return `<span class="${r.breakoutProbabilityPct >= 50 ? 'pos' : ''}" title="${tip}">${r.breakoutProbabilityPct}%</span>`;
}

function renderBreakdownProb(c) {
  const cl = classifyCluster(c.tv_data);
  const r = detectBreakdownRisk(c.ls_history, cl?.avgVol);
  if (!r) {
    if (Array.isArray(c.ls_history) && c.ls_history.length) return shortHistoryCell(c.ls_history);
    return `<span class="muted-dash" title="${NO_HISTORY_TIP}">—</span>`;
  }
  const codes = probCriteriaCodes(r.criteria, {
    volumeSpikeNoFollowThrough: 'Spike', distributionDay: 'Dist', nearRecentHigh: 'Hoch',
  });
  const dm = c.tv_data?.pivot_demark_s1_1w;
  const tip = `Breakdown nächste ~10T (Heuristik): ${codes}`
    + (dm != null ? ` · Demark S1|1W ${fmtPrice(c, dm)}` : '');
  return `<span class="${r.breakdownProbabilityPct >= 50 ? 'neg' : ''}" title="${tip}">${r.breakdownProbabilityPct}%</span>`;
}

// ── Column definitions ───────────────────────────────────────────────────────

// Setup situation (moved from the Preis view into the Trade view).
/* Wie viele Netz-Abrufe gleichzeitig laufen dürfen (LS-Kurse, TR-Check). Sechs
   ist der Kompromiss: genug, um die Wartezeit zu sechsteln, wenig genug, dass
   weder die scrape-proxy noch LS eine Salve von dreißig Anfragen sieht.
   Browser drosseln pro Host ohnehin bei ~6 gleichzeitigen Verbindungen. */
const NET_BATCH = 6;

/** Feste Portionen aus einer Liste — für die Wellen oben. */
function chunked(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/* SMA200-Trend-Spalte. Steht in Standard UND Trade, deshalb einmal definiert:
   Renderer in `renderSma200Trend` (weiter unten, Funktionsdeklaration). */
/* Abstand LS-Kurs ↔ SMA200 in %. Steht in Standard (nach „S200Ø") und Preis (nach „SMA200"). */
const S200D_COL = {
  key: 'tv_sma200_dist', label: '%S200', num: true,
  title: 'Abstand des LS-Kurses zur SMA 200 in % (ohne LS-Kurs: TV-Schluss) · positiv = Kurs über der Linie · sortiert nach Abstand',
  fmt: (c) => { const d = smaDistPct(c, c.tv_data?.sma200); return `<span class="${posNegClass(d)}">${d == null ? '—' : (d >= 0 ? '+' : '−') + fmtNum(Math.abs(d), 1) + '%'}</span>`; },
};

/* Sektor-Korrelation (lib/sector-corr.js, seit 05.12.2026), Standard nach „ØGr/M“: Korrelation der Tagesrenditen
   gegen den Branchen-ETF über 60 Handelstage, Farbe = Bindung; zweite Zeile ETF · relative Stärke 3M. */
const CORR_TONE = { eng: '--series-1', mittel: '--text', lose: '--muted' };
const SECCORR_COL = {
  key: 'sec_corr', label: 'Sek-r', num: true,
  title: 'Sektor-Korrelation: Korrelation der Tagesrenditen gegen den Branchen-ETF (SPDR/iShares, wie Trend-Tab › Sektor-Entwicklung) über 60 Handelstage · blau = eng (≥ 0,6), normal = mittel (≥ 0,3), blass = lose · zweite Zeile: ETF · relative Stärke 3M (Titel − ETF) · braucht gespeicherte Tageskerzen (einmal Detail-Sheet oder Watch Ranges öffnen) · für Nicht-US-Titel nur eine Näherung · sortiert nach Korrelation',
  fmt: (c) => {
    const v = sectorCorr(c);
    if (!v) return '<span class="muted-dash" title="Braucht Tageskerzen und einen Branchen-ETF (ETF-Kurse laden im Hintergrund)">—</span>';
    const t = corrTie(v.r), rs = v.rel?.perf_3m;
    const tip = `${v.etf.label} · r 60T ${fmtNum(v.r, 2)}${v.r120 != null ? ` · r 120T ${fmtNum(v.r120, 2)}` : ''}${v.beta != null ? ` · Beta ${fmtNum(v.beta, 2)}` : ''} · Bindung ${t}${rs != null ? ` · rel. Stärke 3M ${rs >= 0 ? '+' : '−'}${fmtNum(Math.abs(rs), 1)} %` : ''}`;
    return `<span class="smts" style="--smts-c:var(${CORR_TONE[t]})" title="${tip}"><span class="smts__v">${v.r < 0 ? '−' : ''}${fmtNum(Math.abs(v.r), 2)}</span><span class="smts__s">${v.etf.sym} · <span class="${posNegClass(rs)}">${rs == null ? '—' : `${rs >= 0 ? '+' : '−'}${fmtNum(Math.abs(rs), 0)}%`}</span></span></span>`;
  },
};

/* Spalte → Reiter im Detail-Sheet (Zuordnung wie im Chat vom 06.12.2026 abgestimmt). */
const DETAIL_CHART_KEYS = new Set(['range_sup', 'range_pos', 'range_res']);
const DETAIL_TAB_BY_KEY = {
  atrp_bar: 'performance', day_line: 'performance', day_span: 'performance', line_3m: 'performance', ls_price: 'performance', ls_chg: 'performance', dyn: 'performance', atrp: 'performance', tv_chg1d: 'performance',
  tv_perfw: 'performance', tv_growth6m: 'performance', range52: 'performance', ath_dist: 'performance',
  bias: 'trend', sma200_trend: 'trend', tv_sma200_dist: 'trend', sma_ts: 'trend', q_entry: 'trend', crv: 'trend', tw: 'trend', trend200: 'trend', sma20_slope: 'trend', trend_light: 'trend', trade_rule: 'trade', tv_rating: 'trend',
  trend_age: 'trend', sec_corr: 'trend', sec_rs: 'trend', score_neu: 'trend', substanz: 'fundamental', pt_drift: 'forecast', odds_up: 'trade', odds_down: 'trade',
  tv_pt: 'forecast', tv_fair: 'forecast', prog_score: 'forecast',
  setup_mix: 'trade', formation: 'trade', mk_entry: 'trade', mk_pl: 'trade', mk_pl_abs: 'trade',
  tv_roic: 'fundamental', tv_div: 'fundamental', tv_ebitda: 'fundamental', tv_pe: 'fundamental',
  analyst_net: 'news',
};

/* Live-Dynamik (lib/live-dynamics.js): Pfeil = Lage zum VWAP, Balken = relatives Volumen (voll bei 4×, Strich = Markt normal). */
function dynCell(c) {
  const d = dynOf(c);
  if (!d) return '<span class="muted-dash" title="Noch keine Live-Dynamik geladen oder nicht verfügbar">—</span>';
  const a = Math.abs(d.dist), t = a <= DYN.near ? '' : d.dist > 0 ? 'pos' : 'neg';
  const ic = !t ? '→' : t === 'pos' ? (a > DYN.far ? '↑' : '↗') : (a > DYN.far ? '↓' : '↘');
  const loud = d.rel >= DYN.loud;
  const tip = `${d.dist >= 0 ? '+' : '−'}${fmtNum(a, 2)} ATR zum VWAP${d.rel != null ? ` · Volumen ${fmtNum(d.rel, 1)}× Markt` : ' · kein Volumenvergleich'} · geladen ${new Date(d.at).toTimeString().slice(0, 5)} Uhr`;
  return `<span class="dync ${t}${loud ? ' is-loud' : ''}" title="${tip}" aria-label="${tip}"><span class="dync__a">${ic}</span>${d.rel != null
    ? `<span class="dync__b"><i style="width:${Math.min(100, d.rel * 25).toFixed(0)}%"></i></span><span class="dync__v">${fmtNum(d.rel, 1)}×</span>` : ''}</span>`;
}

/* Abstand zum Allzeithoch (lib/ath-distance.js), Standard nach „52W“. Tönung: ≥ −5 % grün (am Hoch), ≤ −40 % rot. */
const ATH_COL = {
  key: 'ath_dist', label: 'ΔATH',
  title: 'Abstand des TV-Schlusskurses zum Allzeithoch in % (beides in Instrumentwährung) · 0 % = am Hoch · grün ab −5 %, rot ab −40 % · sortiert nach Abstand',
  fmt: (c) => {
    const d = athDistPct(c);
    if (d == null) return '<span class="muted-dash" title="Braucht TV-Schluss und Allzeithoch (TV Daten)">—</span>';
    const cls = d >= -5 ? 'pos' : d <= -40 ? 'neg' : '';
    return `<span class="${cls}" title="Allzeithoch ${fmtNum(c.tv_data.high_all, 2)} · Schluss ${fmtNum(c.tv_data.close, 2)}">${d > -0.05 ? '0,0' : `−${fmtNum(Math.abs(d), 1)}`}%</span>`;
  },
};

/* SMA-Trendumkehr (lib/sma-trend-score.js `smaReversal`), Score-Ansicht nach „Trend“. */
function renderReversal(v) {
  if (!v) return '<span class="muted-dash" title="Braucht ≥ 10 Handelstage SMA-Historie (wächst mit jeder TV-Anreicherung, Tageskerzen liefern sie sofort)">—</span>';
  const p = v.parts;
  const why = [
    v.cross2050 ? `${v.cross2050.dir > 0 ? '20↑50' : '20↓50'} vor ${v.cross2050.age} T` : null,
    v.cross50200 ? `${v.cross50200.dir > 0 ? 'Golden' : 'Death'} Cross vor ${v.cross50200.age} T` : null,
    p.flip ? `SMA20 dreht ${p.flip > 0 ? '↑' : '↓'}` : null,
  ].filter(Boolean);
  const tip = `${v.label} · Kreuzung 20/50 ${Math.round(p.cross2050)} · 50/200 ${Math.round(p.cross50200)} · Wechsel SMA20 ${p.flip} · Beschl. SMA50 ${Math.round(p.acc)} · Kurs ${p.price} · ${v.days} T Historie${v.src ? ` (${v.src})` : ''}`;
  const tone = v.level === 'none' ? 'muted' : v.dir > 0 ? 'pos' : 'neg';
  const arrow = v.level === 'none' ? '' : v.dir > 0 ? '↗ ' : '↘ ';
  const val = `${arrow}${v.r > 0 ? '+' : v.r < 0 ? '−' : ''}${Math.abs(v.r)}`;
  return `<span class="smts" title="${tip}"><span class="smts__v smrev--${tone}${v.level === 'early' ? ' smrev--early' : ''}">${val}</span><span class="smts__s">${why[0] ?? (v.level === 'none' ? 'kein Signal' : v.label)}</span></span>`;
}

/* Resistance-Bruch seit dem Vortag (lib/res-break.js), Score-Ansicht nach „Umkehr“. */
function renderResBreak(b) {
  if (!b) return '<span class="muted-dash" title="Kein Resistance-Bruch seit dem Vortagesschluss">—</span>';
  const tip = `Resistance ${fmtNum(b.lvl, 2)} (${b.label}) gebrochen · Vortag ${fmtNum(b.prev, 2)} → ${fmtNum(b.close, 2)} · ${fmtPct(b.pct)} über dem Level`;
  return `<span class="smts" title="${tip}"><span class="smts__v pos">↑ ${fmtPct(b.pct)}</span><span class="smts__s">${b.manual ? 'man. ' : ''}${fmtNum(b.lvl, 2)}</span></span>`;
}

/* Standard-Ansicht: Kursziel/Fair nur als Abstand in % zum Kurs (LS, sonst TV-Schluss).
   Grün = Ziel über dem Kurs (Kurs darunter), rot = Ziel darunter. Zielpreis und Details im Tooltip. */
function upsideTd(up, tip, emptyTip) {
  if (up == null) return `<td class="num"><span class="muted-dash" title="${emptyTip}">—</span></td>`;
  const cls = up >= 0 ? 'pos' : 'neg';
  const a = Math.min(Math.abs(up), 40) / 40;
  const bg = ` style="background:color-mix(in srgb, var(--${cls}) ${Math.round(6 + a * 16)}%, transparent)"`;
  return `<td class="num"${bg}><span class="${cls}" title="${tip}">${up > 0 ? '+' : up < 0 ? '−' : ''}${fmtNum(Math.abs(up), 1)}%</span></td>`;
}
function ptPctTd(c) {
  const t = ptTarget(c);
  const up = ptUpsidePct(c);
  const ref = c.ls_quote?.price != null ? 'LS-Kurs' : 'TV-Schluss';
  return upsideTd(up, t ? `Analysten-Konsensziel Ø ${fmtNum(t.value, 2)} (${t.src}) · ${ref}` : '',
    'Kein Analysten-Kursziel (TV/Yahoo) oder kein Kurs');
}
function fairPctTd(c) {
  const f = fairPriceDisp(c);
  const up = f?.fair_price != null ? f.upside * 100 : null;
  const ref = c.ls_quote?.price != null ? 'LS-Kurs' : 'TV-Schluss';
  return upsideTd(up, f ? `Fairer Kurs (Reverse-DCF) ${fmtNum(f.fair_price, 2)} · ${ref} · Basiswachstum ${fmtNum(f.base_growth * 100, 1)}% · Diskontsatz ${fmtNum(f.rate * 100, 1)}%` : '',
    'Kein fairer Kurs (negativer FCF oder fehlende TV-Daten)');
}

/* Standard-Spalte „ME“ (Momentum-Einstieg, lib/momentum-entry.js, seit 21.12.2026; Schlüssel bleibt `q_entry`, damit
   gespeicherte Spalten-Layouts gelten) direkt nach „Setup“: kompakter Ring, Bogen = Punkte 0–100, Farbe = Stufe (stark/gut
   grün, nahe Warnfarbe, lauert = KI-Farbe, Schiene gestrichelt: ruhiger Rücksetzer, noch nicht gedreht), grau = Pflicht verfehlt.
   Punkt oben rechts = Earnings in ≤ 7 Tagen. Bausteine im Tooltip, ausführlich im Detail-Sheet › Trend. */
const ME_TONE = { strong: '--pos', good: '--pos', near: '--warn', lurk: '--ai', none: '--muted' };
const qEntryTd = (c) => `<td class="num qe-td">${qEntryCell(c)}</td>`;
function qEntryCell(c) {
  const q = momentumEntry(c);
  if (!q) return '<span class="muted-dash" title="Braucht TV-Schluss und mindestens 10 Handelstage">—</span>';
  const tip = [...(q.proxy ? [shortNote(c)] : []), `Momentum-Einstieg ${q.score}/100 · ${q.level !== 'none' ? ME_LEVEL[q.level].label : 'kein Einstieg'}`,
    ...(q.level === 'lurk' ? [`Lauert: ruhiger Rücksetzer (Q-Einstieg ${q.qe?.score}), noch nicht gedreht`] : []),
    ...(q.earn != null ? [`Earnings in ${q.earn} Tagen`] : []),
    ...(q.regimeWeak ? [`Marktumfeld schwach: nur ${Math.round(q.breadth50)} % des Bestands über SMA50`] : []),
    ...q.parts.map((p) => `${p.label} ${fmtNum(p.pts, 0)}/${p.max}: ${p.note}`),
    ...q.gates.filter((g) => !g.ok).map((g) => `Pflicht verfehlt: ${g.label}`)].join('\n');
  const R = 10, C = 2 * Math.PI * R, arc = (C * q.score) / 100;
  return `<span class="qe-ring qe-ring--${q.level}${q.proxy ? ' is-proxy' : ''}${q.earn != null ? ' qe-ring--earn' : ''}" style="--qe-c:var(${ME_TONE[q.level]})" title="${tip}">
    <svg viewBox="0 0 26 26" aria-hidden="true"><circle class="qe-ring__track" cx="13" cy="13" r="${R}"/>
      <circle class="qe-ring__arc" cx="13" cy="13" r="${R}" stroke-dasharray="${arc.toFixed(1)} ${C.toFixed(1)}"/></svg>
    <span class="qe-ring__v">${q.score}</span></span>`;
}

/* Standard-Spalte „TW“ (Trendwendegefahr, lib/trend-risk.js, seit 25.12.2026): Ring wie ME, Farbe = Stufe, grau = kein Aufwärtstrend,
   gestrichelte Schiene = unter 80 % der Daten, Punkt = in 5 Handelstagen deutlich gestiegen. */
const TW_TONE = { ok: '--pos', tired: '--warn', raised: '--neg', strong: '--neg', off: '--muted' };
const deltaText = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}`;
function twTd(c) {
  const t = trendRisk(c);
  if (t?.score == null) return `<td class="num"><span class="muted-dash" title="${t ? `Zu wenige Daten (${t.quality} %)` : 'Nur für Aktien ab 10 Handelstagen'}">—</span></td>`;
  const tip = [...(t.proxy ? [shortNote(c)] : []), `Trendwendegefahr ${t.score}/100 · ${TW_LEVEL[t.level].label}`,
    ...(t.d5 != null ? [`Verlauf: ${deltaText(t.d5)} in 5, ${t.d20 == null ? '—' : deltaText(t.d20)} in 20 Handelstagen`] : []),
    ...t.parts.map((p) => `${p.label} ${p.missing ? '—' : `${fmtNum(p.pts, 0)}/${p.max}`}: ${p.note}`), `Daten ${t.quality} %`].join('\n');
  const R = 10, C = 2 * Math.PI * R, arc = (C * t.score) / 100;
  return `<td class="num qe-td"><span class="qe-ring${t.level === 'off' ? ' qe-ring--none' : ''}${t.partial ? ' qe-ring--lurk' : ''}${t.proxy ? ' is-proxy' : ''}${t.turning && t.level !== 'off' ? ' qe-ring--earn' : ''}" style="--qe-c:var(${TW_TONE[t.level]})" title="${tip}">
    <svg viewBox="0 0 26 26" aria-hidden="true"><circle class="qe-ring__track" cx="13" cy="13" r="${R}"/>
      <circle class="qe-ring__arc" cx="13" cy="13" r="${R}" stroke-dasharray="${arc.toFixed(1)} ${C.toFixed(1)}"/></svg>
    <span class="qe-ring__v">${t.score}</span></span></td>`;
}
/* Standard-Spalte „Ampel“ (lib/trend-light.js, seit 25.12.2026): Kreis oder Dreieck, lila Rand = frisch gewechselt. */
function trendLightCell(c) {
  const t = trendLight(c);
  if (!t) return '<span class="muted-dash" title="Braucht SMA50 und einige Handelstage Verlauf">—</span>';
  const tip = trendLightText(t);
  return `<span class="tl-cell" role="img" aria-label="${tip.join(' ')}" title="${tip.join('\n')}">${trendLightSVG(t)}</span>`;
}
/* Standard-Spalte „Regel“ (lib/trade-rules.js, seit 26.12.2026): Urteil der Handelsregel in Kurzform, darunter ein Punkt je Bedingung (fünf, wie der Ring „4/5“ im Detail › Entry).
   Rechnung samt Marktlage, Thesen und Themen kommt aus app.js (`ruleOf`), damit Tabelle, Detail und Monitor dasselbe zeigen. */
let ruleOf = () => null;
let zoneOf = () => null;   // Kaufzone aus dem Reiter Entry, für die aufgeklappte Karte
/* Prognose-Score: Rechnung aus dem Detail-Sheet (`prognoseOf` in candidate-detail.js), damit Tabelle und Ring dieselbe Zahl zeigen. */
const CONE_TILE = '<span class="sg sg--flat"><svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true"><path class="sg-g" d="M4 11Q14 4 25 2M4 11Q14 18 25 20"/><path d="M4 11L25 8"/></svg><small>Kegel</small></span>';   // ohne Signal: Tipp zeigt den Kegel
let prognoseOf = () => null, coneOf = () => null;
function ruleCell(c) {
  const x = ruleOf(c);
  if (!x) return '<span class="muted-dash">—</span>';
  const tip = [x.title, x.text, ...x.rules.map((r) => `${r.label}: ${r.rating}`)].join('\n').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  return `<span class="rl-cell rl-cell--${x.tone} is-${x.key}" title="${tip}"><b>${RULE_SHORT[x.key][0]}</b><span class="rl-cell__dots" role="img" aria-label="${x.met} von ${x.dots.length} erfüllt">${x.dots.map((r) => `<i class="is-${r.state}"></i>`).join('')}</span></span>`;
}
/* Standard-Spalte „Formation“ (seit 31.12.2026, lib/pattern-overlay.js): maßgebliche Chartformation, darunter ihr Stand. */
function formationCell(c) {
  const r = formationOf(c), x = r?.best;
  if (!x) return `<span class="muted-dash" title="${r ? 'Keine Formation erkannt' : 'Keine aktuellen Tageskerzen: Titel einmal öffnen oder den nächsten Nachtlauf abwarten'}">—</span>`;
  const tip = [x.name, x.head, x.ago == null ? '' : x.ago ? `Ausbruch vor ${x.ago} Handelstag${x.ago === 1 ? '' : 'en'}` : 'Ausbruch am letzten Handelstag'].filter(Boolean).join('\n');
  return `<span class="fo-cell" title="${tip}"><b>${FORM_SHORT[x.key]}</b><small class="${{ pos: 'pos', neg: 'neg', warn: 'warn' }[x.tone] ?? ''}">${formState(x)}${x.ago > 0 && x.state !== 'failed' ? ` ${x.ago} T` : ''}</small></span>`;
}
/* Standard-Spalte „200er“ (lib/trend200.js, seit 25.12.2026): Pfeil = Richtung der Linie, Text = Zustand, darunter die Änderung in 20 Tagen. */
const T200_TONE = { pos: '--pos', warn: '--warn', neg: '--neg' };
function trend200Cell(c) {
  const t = trend200(c);
  if (!t?.known) return `<span class="muted-dash" title="${t ? 'Noch keine Historie der SMA200: Titel einmal öffnen, dann laden die Tageskerzen' : 'Braucht TV-Schluss und mindestens 10 Handelstage'}">—</span>`;
  const s = T200_STATE[t.state], ch = (v) => `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), 1)}%`;
  const line = t.proxy ? lineName(anchorOf(c)) : 'SMA200';
  const tip = [...(t.proxy ? [shortNote(c)] : []), `${s.label}: ${s.text.replace('SMA200', line)}`, `${t.s20 == null ? `${line}: Richtung aus der Lage der Linien` : `${line} ${ch(t.s20)} in 20 Tagen`}${t.s50 == null ? '' : `, ${ch(t.s50)} in 50 Tagen`} · Kurs ${ch(t.dist)} zur Linie`,
    ...(t.fading ? ['Die Linie flacht ab'] : []), ...(t.over ? [`Mehr als ${T200.over} % über der Linie: große Ausschläge in beide Richtungen`] : [])].join('\n');
  return `<span class="smts${t.proxy ? ' is-proxy' : ''}" style="--smts-c:var(${T200_TONE[s.tone]})" title="${tip}"><span class="smts__v">${SMA_DIR_GLYPH[t.dir]} ${s.short}</span><span class="smts__s">${t.proxy ? line : ch(t.s20)}${t.fading ? ' ↘' : t.over ? ' !' : ''}</span></span>`;
}

/* Standard-Spalte „S20 %“ (lib/trend-span.js, seit 29.12.2026, David): Änderung der SMA20 in 5 Handelstagen, darunter in 20. */
function sma20Cell(c) {
  const s = sma20Slope(c);
  if (!s) return '<span class="muted-dash" title="Braucht mindestens 6 Handelstage SMA20-Historie">—</span>';
  const ch = (v) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), 1)}%`);
  return `<span class="smts" style="--smts-c:var(${{ up: '--pos', down: '--neg', side: '--warn' }[s.dir]})" title="SMA20: ${ch(s.p5)} in ${S20.fast} Handelstagen, ${ch(s.p20)} in ${S20.slow}"><span class="smts__v">${SMA_DIR_GLYPH[s.dir]} ${ch(s.p5)}</span><span class="smts__s">${ch(s.p20)}</span></span>`;
}

/* Standard-Spalte „CRV“ (seit 22.12.2026, wählbar): Chance-Risiko aus dem Momentum-Einstieg = Luft bis zum nächsten Widerstand ÷
   Abstand zum Stopp, abgerundet wie im Detail-Sheet. Grün ab 2 (volle Punkte im ME), rot unter 1 (Pflicht verfehlt). */
function crvCell(c) {
  const q = momentumEntry(c);
  if (q?.crv == null) return '<span class="muted-dash" title="Braucht TV-Schluss und Kurslevels">—</span>';
  const tip = `${q.proxy ? `${shortNote(c)}\n` : ''}Chance-Risiko ${fmtNum(Math.floor(q.crv * 10) / 10, 1)}:1 · Luft +${fmtNum(q.room, 1)}% ${q.res ? `bis ${q.res.members.map((m) => m.label).slice(0, 2).join(' · ')}` : '(kein Widerstand darüber, 3 ATR angesetzt)'} · Stopp −${fmtNum(q.risk, 1)}%`;
  return `<span class="${q.crv >= ME.crvFull ? 'pos' : q.crv < ME.crvZero ? 'neg' : ''}${q.proxy ? ' is-proxy' : ''}" title="${tip}">${fmtNum(Math.floor(q.crv * 10) / 10, 1)}</span>`;
}

/* Standard-Spalte „Setup": Setup-Icon aus der Trade-Ansicht + Umkehr-Signal (Score-Ansicht) kompakt,
   zweite Zeile = Auslöser (GC, 20↑50, SMA20-Dreher, Res↑). Sortiert nach Setup-Rang, dann Umkehr-Wert. */
const SETUP_RANK = { bluesky: 4, breakout: 3, pullback: 2, range: 1, below: 0 };
function setupMixSort(c) {
  const s = priceSituation(c.tv_data);
  const v = smaReversal(c);
  if (!s && !v) return null;
  return (s ? SETUP_RANK[s.key] ?? 1 : 1) * 1000 + (v?.r ?? 0) + 100;
}
function setupMixCell(c) {
  const s = priceSituation(c.tv_data);
  const v = smaReversal(c);
  const b = resBreak1d(c);
  if (!s && !v && !b) return '<span class="muted-dash" title="Braucht TV-Daten">—</span>';
  const icon = s ? `<span class="setup-icon">${s.icon}</span>` : '';
  let rev = '';
  if (v && v.level !== 'none') {
    const tone = v.dir > 0 ? 'pos' : 'neg';
    rev = `<span class="smrev--${tone}${v.level === 'early' ? ' smrev--early' : ''}">${v.dir > 0 ? '↗' : '↘'}${Math.abs(v.r)}</span>`;
  }
  const trig = [
    v?.cross50200 ? (v.cross50200.dir > 0 ? 'GC' : 'DC') + ' ' + v.cross50200.age + 'T' : null,
    v?.cross2050 ? (v.cross2050.dir > 0 ? '20↑50' : '20↓50') : null,
    !v?.cross2050 && !v?.cross50200 && v?.parts?.flip ? `S20${v.parts.flip > 0 ? '↑' : '↓'}` : null,
    b ? `Res↑` : null,
  ].filter(Boolean).slice(0, 2).join(' · ');
  const tip = [s?.label, v ? `Umkehr ${v.r > 0 ? '+' : ''}${v.r} (${v.label})` : null,
    v?.cross50200 ? `${v.cross50200.dir > 0 ? 'Golden' : 'Death'} Cross vor ${v.cross50200.age} T` : null,
    v?.cross2050 ? `SMA20 ${v.cross2050.dir > 0 ? 'über' : 'unter'} SMA50 vor ${v.cross2050.age} T` : null,
    b ? `Resistance ${fmtNum(b.lvl, 2)} gebrochen (${fmtPct(b.pct)})` : null].filter(Boolean).join(' · ');
  return `<span class="smts setup-mix" title="${tip}"><span class="smts__v">${icon}${rev ? ' ' + rev : ''}</span>${trig ? `<span class="smts__s">${trig}</span>` : ''}</span>`;
}

const SMA200_COL = {
  key: 'sma200_trend', label: 'S200Ø', num: true,
  title: 'SMA200-Trend aus den geladenen Tageskerzen (TwelveData US / Yahoo sonst): Ø Wachstum der 200-Tage-Linie je Monat (geometrisch über das ganze Fenster) · Pfeil = Richtung der letzten ~21 Handelstage (▲ steigend · ▼ fallend · → seitwärts, Totband ±0,5%) · sortiert nach dem Ø-Wachstum',
  fmt: (c) => renderSma200Trend(c),
};

const SETUP_COL = { key:'setup', label:'Setup', title:'Preis-Situation: 🚀 Blue-Sky · 🎯 Breakout-Nähe · 🔄 Pullback im Trend · 📉 unter Trend · ➖ Range · ⚠ Earnings im 1M-Fenster', num:false, fmt:c=>{const s=priceSituation(c.tv_data);return s?`<span class="setup-icon" title="${s.label}">${s.icon}</span>`:'—';} };

// Long-Entry pivot columns (jede Bullet/Sub-Bullet = eigene Spalte): classic
// pivots R1–R3 + S1–S3 for both the weekly and the monthly timeframe.
const PIVOT_COLS = [['w', '1W'], ['m', '1M']].flatMap(([tf, tfLbl], tfIdx) =>
  ['r1', 'r2', 'r3', 's1', 's2', 's3'].map((lvl, i) => ({
    key: `trade_piv_${lvl}${tf}`,
    label: `${lvl.toUpperCase()}${tf}`,
    title: `Long-Entry: Pivot.M.Classic ${lvl.toUpperCase()}|${tfLbl} (${lvl[0] === 'r' ? 'Widerstand' : 'Unterstützung'} ${lvl[1]})`,
    num: true,
    groupStart: i === 0,
    fmt: (c) => pivotCell(c, tf, lvl),
  })));

// Firmenname-Zelle. EIN Renderer für Meta- und Standard-Ansicht, damit die
// Spalte in beiden identisch aussieht und sich nicht auseinanderentwickelt.
// Bewusst ohne .col-name/.col-name-data: diese Alt-Klassen blenden unter 768px
// aus, und die Spalte soll überall sichtbar sein — wie bisher in der Meta-Ansicht.
const nameCell = (c) => `<span class="name-cell" title="${c.name ?? ''}">${c.name ?? '—'}</span>`;

const VIEWS = {
  trade: [
    { key:'trade_cluster', label:'Cluster', title:'Trade-Cluster aus ATRP (2× gewichtet) + MCap: Stable (<4% · >50B) · Moderate (4–6% · 10–50B) · Momentum (6,1–10% · 2–10B) · Hyper (>10% · <2B) — bestimmt ATR-Multiplier, Gewinnziel & Volumen-Basis', num:false, fmt:renderCluster },
    { key:'trade_lstrend', label:'LS-Tr', title:'LS-10T-Trend: Steigung der Regressionsgeraden durch die Tages-Schlusskurse in %/Tag (gleiches Fenster wie der 10T-Chart) · ↗ = Kurs hat die Trendlinie nach oben gekreuzt, ↘ = nach unten', num:true, fmt:renderLsTrend },
    SMA200_COL,
    { key:'trade_target', label:'Target', title:'Kursziel: Kurs + 1 × Cluster-Gewinnziel (Stable +5% · Moderate +10% · Momentum +18% · Hyper +30%)', num:true, fmt:renderTradeTarget },
    { key:'tv_pt', label:'PT\u00d8', title:'Analysten-Konsensziel (TradingView) \u00b7 \u00d8 der Kursziele \u00b7 Spanne, Ratings und Potenzial im Zell-Tooltip \u00b7 sortiert nach Potenzial, nicht nach Zielpreis', num:true, fmt:c=>ptCell(c) },
    { key:'tv_fair', label:'Fair', title:'Fairer Kurs aus dem Reverse-DCF (dieselbe Rechnung wie im Fund.-Tab) \u00b7 Referenz ist der LS-Kurs \u00b7 Auf-/Abschlag und Annahmen im Zell-Tooltip \u00b7 sortiert nach Auf-/Abschlag, nicht nach dem Kurs', num:true, fmt:c=>fairCell(c) },
    SETUP_COL,
    // Aktuelles Volumen (letzter LS-Snapshot) im Verhältnis zum Ø-Volumen in %
    // (wie die Vol-Chips im Detail-Sheet). ≥150% = Spike, ≥100% = überdurchschn.
    { key:'trade_volr10', label:'V/Ø10d', title:'Aktuelles Volumen (letzter LS-Snapshot) ÷ Ø-Volumen 10 Tage, in % — ≥150% = Volumen-Spike', num:true, groupStart:true, fmt:c=>volRatioCell(c,10) },
    { key:'trade_volr30', label:'V/Ø30d', title:'Aktuelles Volumen (letzter LS-Snapshot) ÷ Ø-Volumen 30 Tage, in % — ≥150% = Volumen-Spike', num:true, fmt:c=>volRatioCell(c,30) },
    // Price cluster: nearest support zone — LS live price — nearest resistance zone
    { key:'trade_sup_cl', label:'Sup-Cl', title:'Nächstes Support-Cluster unter dem Kurs: Konfluenz-Zone aus allen Leveln (Extremes, SMAs, Pivots 1W/1M, Demark, Donchian, BB, LS-Tiefs) · Zellwert = Zonen-Mitte + Score · Tippen für Zone, Abstand & Quellen', num:true, groupStart:true, fmt:c=>renderClusterCell(c,'sup') },
    { key:'ls_price', label:'LS', title:'Lang & Schwarz Echtzeitkurs (Handelsplatz Trade Republic, EUR) · „LS-Kurs“-Button in der Subbar', num:true, fmt:c=>lsPriceCell(c) },
    { key:'trade_res_cl', label:'Res-Cl', title:'Nächstes Resistance-Cluster über dem Kurs: Konfluenz-Zone aus allen Leveln · Zellwert = Zonen-Mitte + Score · Tippen für Zone, Abstand & Quellen', num:true, fmt:c=>renderClusterCell(c,'res') },
    // Short Entry
    { key:'trade_brk20', label:'Brk20', title:'Short-Entry: high|20 + 0,01% (20-Tage-Breakout-Level)', num:true, groupStart:true, fmt:renderBrk20 },
    { key:'trade_bottom', label:'Bottom', title:'Short-Entry: Bottom-Stabilisierungs-Signal aus der 10T-LS-Historie — Label „B“ + Bottom-Kurs, wenn alle 4 Kriterien erfüllt (Trend-Abflachung · sinkendes Volumen am Support · Candle-Shift bearish→neutral · Range-Kompression) · Bottom-Kurs = bestätigtes Swing-Low bzw. Kapitulations-Tief', num:true, fmt:renderBottom },
    // Long Entry: 12 pivot columns (R1–R3 / S1–S3 × 1W/1M)
    ...PIVOT_COLS,
    // Exit Short
    { key:'trade_exs_low10',  label:'low10',  title:'Short-Exit: low|10 – tiefstes Tages-Tief der letzten 10 LS-Tage, −0,02', num:true, groupStart:true, fmt:c=>exitCell(c,'short','low10') },
    { key:'trade_exs_sma20',  label:'S20MOM', title:'Short-Exit: SMA20-MOM – Kurs < SMA20 − 0,5×ATR', num:true, fmt:c=>exitCell(c,'short','sma20mom') },
    { key:'trade_exs_2wlow',  label:'2W-Low', title:'Short-Exit: absolut tiefster Intraday-Print der 2-Wochen-LS-Range, −0,02', num:true, fmt:c=>exitCell(c,'short','low2w') },
    { key:'trade_exs_l1m',    label:'L1M½A',  title:'Short-Exit: L1M − 0,5×ATR, −0,02', num:true, fmt:c=>exitCell(c,'short','l1m') },
    { key:'trade_exs_chand',  label:'ChS',    title:'Short-Exit: Chandelier – low|22 + ATR|22 × Cluster-Multiplier (high/low|22 ≈ High/Low.1M, ATR|22 ≈ ATR)', num:true, fmt:c=>exitCell(c,'short','chand') },
    // Exit Long
    { key:'trade_exl_l3m',    label:'L3M½A',  title:'Long-Exit: L3M − 0,5×ATR, −0,02 (Hard Stop unter Support)', num:true, groupStart:true, fmt:c=>exitCell(c,'long','l3m') },
    { key:'trade_exl_sma200', label:'S200½A', title:'Long-Exit: SMA200 − 0,5×ATR, −0,02 (Hard Stop unter Support)', num:true, fmt:c=>exitCell(c,'long','sma200') },
    { key:'trade_exl_chand',  label:'ChL',    title:'Long-Exit: Chandelier – high|22 − ATR|22 × Cluster-Multiplier', num:true, fmt:c=>exitCell(c,'long','chand') },
    // Breakout
    { key:'trade_breakout', label:'Brk↑%', title:'Breakout-Wahrscheinlichkeit nächste ~10 Tage (Heuristik aus 10T-LS-Historie): enge Range · Volumenbestätigung · 1-Tages-Money-Flow · Flat-Top/Bull-Flag · überkauft zählt NICHT negativ', num:true, groupStart:true, fmt:renderBreakoutProb },
    { key:'trade_dem_r1w', label:'DeMR1w', title:'Breakout-Referenz: Pivot.M.Demark.R1|1W', num:true, fmt:c=>demarkCell(c,'pivot_demark_r1_1w') },
    { key:'trade_dem_s1w', label:'DeMS1w', title:'Breakdown-Referenz: Pivot.M.Demark.S1|1W', num:true, fmt:c=>demarkCell(c,'pivot_demark_s1_1w') },
    // Breakdown
    { key:'trade_breakdown', label:'Brk↓%', title:'Breakdown-Wahrscheinlichkeit nächste ~10 Tage (Heuristik): Volumen-Spike ohne Follow-Through · Distribution-Day · Nähe zum Hoch', num:true, groupStart:true, fmt:renderBreakdownProb },
  ],
  performance: [
    { key:'tv_upside',  label:'▲POT1M', title:'Upside-Potenzial ~1 Monat: Drift + σ, gedeckelt am nächsten Widerstand · ⚠ = Earnings im Zeitfenster', num:true, fmt:c=>renderUpside(computeUpsidePotential(c.tv_data),'up') },
    { key:'tv_downside',label:'▼POT1M', title:'Downside-Risiko ~1 Monat: σ − Drift, gedeckelt an der nächsten Unterstützung', num:true, fmt:c=>renderUpside(computeUpsidePotential(c.tv_data),'down') },
    { key:'tv_chg1d',   label:'Δ1T',    title:'Veränderung heute (1 Tag)',        num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.change_1d)}">${fmtPct(c.tv_data?.change_1d)}</span>` },
    { key:'tv_chg1w',   label:'Δ1W',    title:'Veränderung 1 Woche',              num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.change_1w)}">${fmtPct(c.tv_data?.change_1w)}</span>` },
    { key:'tv_chg1m',   label:'Δ1M',    title:'Veränderung 1 Monat',              num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.change_1m)}">${fmtPct(c.tv_data?.change_1m)}</span>` },
    { key:'tv_perfw',   label:'PerfW',  title:'Perf.W – rollierend ~5 Handelstage', num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.perf_w)}">${fmtPct(c.tv_data?.perf_w)}</span>` },
    { key:'tv_perf1m',  label:'Perf1M', title:'Perf.1M – rollierend ~21 Handelstage', num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.perf_1m)}">${fmtPct(c.tv_data?.perf_1m)}</span>` },
    { key:'tv_perf3m',  label:'Perf3M', title:'Performance 3 Monate',             num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.perf_3m)}">${fmtPct(c.tv_data?.perf_3m)}</span>` },
    { key:'tv_perf6m',  label:'Perf6M', title:'Performance 6 Monate',             num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.perf_6m)}">${fmtPct(c.tv_data?.perf_6m)}</span>` },
    { key:'tv_growth6m',label:'ØGr/M',  title:'Ø monatliche Growth Rate der letzten 6 Monate (geometrisch aus Perf.6M)', num:true, fmt:c=>{const g=monthlyGrowthRate(c.tv_data?.perf_6m,6);return `<span class="${posNegClass(g)}">${fmtPct(g)}</span>`;} },
    { key:'tv_perfall', label:'%ATH',   title:'Performance seit Beginn',          num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.perf_all)}">${c.tv_data?.perf_all!=null?fmtNum(c.tv_data.perf_all,1)+'%':'—'}</span>` },
    { key:'tv_volm',    label:'VolaM',  title:'Ø Tagesvolatilität über 1 Monat (%)', num:true, fmt:c=>fmtNum(c.tv_data?.volatility_m,2) },
    { key:'tv_atrp',    label:'ATRP',   title:'Average True Range in Prozent',    num:true, fmt:c=>fmtNum(c.tv_data?.atrp,2) },
  ],
  price: [
    { key:'currency',  label:'W\u00e4',  title:'W\u00e4hrung der B\u00f6rse (Preise werden nach USD/EUR umgerechnet, andere W\u00e4hrungen bleiben nativ)', num:false, fmt:c=>`<span class="currency-tag">${nativeCurrency(c)}</span>` },
    { key:'tv_sma20',   label:'SMA20',  title:'SMA 20 · grün = unter LS-Kurs (Kurs über SMA), rot = über LS-Kurs',  num:true, fmt:c=>`<span class="${smaVsPriceClass(c, c.tv_data?.sma20)}">${fmtPrice(c, c.tv_data?.sma20)}</span>` },
    { key:'tv_sma50',   label:'SMA50',  title:'SMA 50 · grün = unter LS-Kurs (Kurs über SMA), rot = über LS-Kurs',  num:true, fmt:c=>`<span class="${smaVsPriceClass(c, c.tv_data?.sma50)}">${fmtPrice(c, c.tv_data?.sma50)}</span>` },
    { key:'tv_sma100',  label:'SMA100', title:'SMA 100 · grün = unter LS-Kurs (Kurs über SMA), rot = über LS-Kurs', num:true, fmt:c=>`<span class="${smaVsPriceClass(c, c.tv_data?.sma100)}">${fmtPrice(c, c.tv_data?.sma100)}</span>` },
    { key:'tv_sma200',  label:'SMA200', title:'SMA 200 · grün = unter LS-Kurs (Kurs über SMA), rot = über LS-Kurs', num:true, fmt:c=>`<span class="${smaVsPriceClass(c, c.tv_data?.sma200)}">${fmtPrice(c, c.tv_data?.sma200)}</span>` },
    S200D_COL,
    { key:'tv_h1m',     label:'H1M',    title:'Hoch 1 Monat',                     num:true, fmt:c=>fmtPrice(c, c.tv_data?.high_1m) },
    { key:'tv_l1m',     label:'L1M',    title:'Tief 1 Monat',                     num:true, fmt:c=>fmtPrice(c, c.tv_data?.low_1m) },
    { key:'tv_h3m',     label:'H3M',    title:'Hoch 3 Monate',                    num:true, fmt:c=>fmtPrice(c, c.tv_data?.high_3m) },
    { key:'tv_l3m',     label:'L3M',    title:'Tief 3 Monate',                    num:true, fmt:c=>fmtPrice(c, c.tv_data?.low_3m) },
    { key:'tv_h52hi',   label:'52W\u2191',   title:'52-Wochen-Hoch',             num:true, fmt:c=>fmtPrice(c, c.tv_data?.price_52_week_high) },
    { key:'tv_h52lo',   label:'52W\u2193',   title:'52-Wochen-Tief',             num:true, fmt:c=>fmtPrice(c, c.tv_data?.price_52_week_low) },
    { key:'tv_hall',    label:'ATH',    title:'All-Time-High',                    num:true, fmt:c=>fmtPrice(c, c.tv_data?.high_all) },
    { key:'tv_lall',    label:'ATL',    title:'All-Time-Low',                     num:true, fmt:c=>fmtPrice(c, c.tv_data?.low_all) },
    { key:'tv_pivr2',   label:'PivR2',  title:'Pivot Monthly Classic R2',         num:true, fmt:c=>fmtPrice(c, c.tv_data?.pivot_r2) },
    { key:'tv_pivs2',   label:'PivS2',  title:'Pivot Monthly Classic S2',         num:true, fmt:c=>fmtPrice(c, c.tv_data?.pivot_s2) },
    { key:'tv_donchlo', label:'DC\u2193',    title:'Donchian Channel 20 Lower (1M)', num:true, fmt:c=>fmtPrice(c, c.tv_data?.donch_ch20_lower_1m) },
    { key:'tv_donchhi', label:'DC\u2191',    title:'Donchian Channel 20 Upper (1M)', num:true, fmt:c=>fmtPrice(c, c.tv_data?.donch_ch20_upper_1m) },
  ],
  metrics: [
    { key:'tv_rsi',     label:'RSI',    title:'Relative Strength Index',          num:true, fmt:c=>`<span class="${rsiClass(c.tv_data?.rsi)}">${fmtNum(c.tv_data?.rsi,1)}</span>` },
    { key:'tv_macd',    label:'MACD',   title:'MACD',                             num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.macd)}">${fmtNum(c.tv_data?.macd,3)}</span>` },
    { key:'tv_macdsig', label:'MACD·S', title:'MACD Signal',                      num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.macd_signal)}">${fmtNum(c.tv_data?.macd_signal,3)}</span>` },
    { key:'tv_adx',     label:'ADX',    title:'Average Directional Index',        num:true, fmt:c=>fmtNum(c.tv_data?.adx,1) },
    { key:'tv_cci',     label:'CCI',    title:'Commodity Channel Index 20 (1M)',  num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.cci20_1m)}">${fmtNum(c.tv_data?.cci20_1m,1)}</span>` },
    { key:'tv_aroonup120',label:'Ar↑120',title:'Aroon Up 120',                    num:true, fmt:c=>fmtNum(c.tv_data?.aroon_up_120,1) },
    { key:'tv_aroondn120',label:'Ar↓120',title:'Aroon Down 120',                  num:true, fmt:c=>fmtNum(c.tv_data?.aroon_down_120,1) },
    { key:'tv_aroonup1m', label:'Ar↑1M', title:'Aroon Up 1 Monat',                num:true, fmt:c=>fmtNum(c.tv_data?.aroon_up_1m,1) },
    { key:'tv_aroondn1m', label:'Ar↓1M', title:'Aroon Down 1 Monat',              num:true, fmt:c=>fmtNum(c.tv_data?.aroon_down_1m,1) },
    { key:'tv_mom1m',   label:'Mom',    title:'Momentum 1 Monat',                 num:true, fmt:c=>`<span class="${posNegClass(c.tv_data?.mom_1m)}">${fmtNum(c.tv_data?.mom_1m,2)}</span>` },
    { key:'tv_vol',     label:'Vola',   title:'Volatilität (Tag)',                num:true, fmt:c=>fmtNum(c.tv_data?.volatility,1) },
    { key:'tv_beta',    label:'Beta',   title:'Beta (1 Jahr)',                    num:true, fmt:c=>fmtNum(c.tv_data?.beta,2) },
    { key:'tv_beta3y',  label:'β3Y',    title:'Beta (3 Jahre)',                   num:true, fmt:c=>fmtNum(c.tv_data?.beta_3_year,2) },
    { key:'tv_vol10d',  label:'V10d',   title:'Ø Volumen 10 Tage',                num:true, fmt:c=>fmtMCap(c.tv_data?.avg_vol_10d) },
    { key:'tv_vol30d',  label:'V30d',   title:'Ø Volumen 30 Tage',                num:true, fmt:c=>fmtMCap(c.tv_data?.average_volume_30d_calc) },
    { key:'tv_rating1m',label:'Rat1M',  title:'Empfehlung 1 Monat',               num:true, fmt:c=>`<span class="tv-rating-txt--${tvRatingClass(c.tv_data?.recommend_all_1m)}">${fmtNum(c.tv_data?.recommend_all_1m,2)}</span>` },
  ],
  fundamentals: [
    { key:'tv_pe',          label:'KGV',    title:'Kurs-Gewinn-Verhältnis (TTM)',  num:true,  fmt:c=>fmtNum(c.tv_data?.pe_ttm,1) },
    { key:'tv_div',         label:'Div%',   title:'Dividendenrendite',             num:true,  fmt:divCell },
    { key:'tv_eps',         label:'EPS',    title:'Gewinn je Aktie',               num:true,  fmt:c=>`<span class="${posNegClass(c.tv_data?.basic_eps_net_income)}">${fmtNum(c.tv_data?.basic_eps_net_income,2)}</span>` },
    { key:'tv_earnings',    label:'Earnings',title:'Nächster Earnings-Termin',    num:false, fmt:c=>c.tv_data?.earnings_next_date?fmtDate(c.tv_data.earnings_next_date):'—' },
    { key:'tv_ebitdagrowth',label:'EBITDA%',title:'EBITDA YoY Wachstum',          num:true,  fmt:c=>`<span class="${posNegClass(c.tv_data?.ebitda_yoy_growth_fy)}">${c.tv_data?.ebitda_yoy_growth_fy!=null?fmtNum(c.tv_data.ebitda_yoy_growth_fy,1)+'%':'—'}</span>` },
    { key:'tv_ebitda',      label:'EBITDA', title:'EBITDA',                        num:true,  fmt:ebitdaCell },
    { key:'tv_grossmargin', label:'GM%',    title:'Bruttomarge',                   num:true,  fmt:c=>`<span class="${posNegClass(c.tv_data?.gross_margin)}">${c.tv_data?.gross_margin!=null?fmtNum(c.tv_data.gross_margin,1)+'%':'—'}</span>` },
    { key:'tv_roic',        label:'ROIC',   title:'Return on Invested Capital (FY)', num:true, fmt:roicCell },
    { key:'tv_grossgrowth', label:'Gross%', title:'Bruttogewinn YoY Wachstum',    num:true,  fmt:c=>`<span class="${posNegClass(c.tv_data?.gross_profit_yoy_growth_fy)}">${c.tv_data?.gross_profit_yoy_growth_fy!=null?fmtNum(c.tv_data.gross_profit_yoy_growth_fy,1)+'%':'—'}</span>` },
    { key:'tv_mcap',        label:'MCap',   title:'Marktkapitalisierung',          num:true,  fmt:c=>fmtMCap(c.tv_data?.market_cap) },
    { key:'tv_analysts',    label:'Analysten', title:'Anzahl Analysten mit Empfehlung', num:true, fmt:c=>fmtNum(c.tv_data?.recommendation_total,0) },
  ],
};

// Score view: all scoring columns (Standard keeps only the headline Score) plus
// the performance + raw-metric columns folded in for a single analytical deep-dive.
// Vorn die fünf Reiter-Scores des Detail-Sheets in dessen Reihenfolge (seit 28.12.2026, David); Tonalität fehlt, weil News erst im Detail laden.
VIEWS.score = [
  { key:'score_neu', label:'Score', title:'Trade bis etwa 3 Monate, 0–100: 75 % Momentum, 25 % Zahlen', num:true, fmt:c=>newScoreCell(c, 'score') },
  { key:'sma_ts',    label:'SMA-T', title:'Trend: SMA Trend Strength 0–100, wie im Detail › Trend · ~ = kürzere Historie', num:true, fmt:smaTsCell },
  { key:'prog_score', label:'Prog', title:'Prognose 0–100, wie im Detail › Prog.: Modell 40 %, Analystenziel 35 %, fairer Kurs 25 % · nicht im Rückblick geprüft', num:true, fmt:prognoseCell },
  { key:'trade_rule', label:'Regel', title:'Einstieg: Urteil der Handelsregel wie im Detail › Entry · Punkte: Kursstabilität, Trend, Stärke 6–12M, Stärke 3M, Woche · sortiert: günstig zuerst', num:true, fmt:(c)=>ruleCell(c) },
  { key:'substanz',  label:'Subst',  title:'Substanz: Anlage 2 bis 3 Jahre, 0–100: Firma und Preis', num:true, fmt:c=>newScoreCell(c, 'sub') },
  { key:'tv_overall_score', label:'Score alt', title:'Bisheriger Score 0–100', num:true, groupStart:true, fmt:c=>renderOverallScore(liveOverallScore(c.tv_data)) },
  { key:'pt_drift',  label:'ZielΔ',     title:'Zieländerung der Analysten minus Kursänderung in Prozentpunkten, über 4 bis 14 Wochen · positiv = die Ziele steigen schneller als der Kurs · Zusatzinfo, zählt in keinem Score · füllt sich ab etwa 4 Wochen Aufzeichnung', num:true, fmt:ptDriftCell },
  { key:'tv_rating',               label:'TV·1T',  title:'Technisches Tagesurteil von TradingView, −1 bis +1 · gleitende Durchschnitte und Indikatoren · keine Analystenmeinung', num:true, fmt:c=>{ const r=c.tv_data?.rating; return `<span class="tv-rating-txt--${tvRatingClass(r)}">${r!=null?`${tvRatingGlyph(r)} ${fmtNum(r,2)}`:'—'}</span>`; } },
  { key:'tv_rating1m',             label:'Trend',  title:'Empfehlung 1 Monat (Trend)', num:true, fmt:c=>{ const r=c.tv_data?.recommend_all_1m; return `<span class="tv-rating-txt--${tvRatingClass(r)}">${r!=null?`${tvRatingGlyph(r)} ${fmtNum(r,2)}`:'—'}</span>`; } },
  { key:'sma_rev', label:'Umkehr', num:true,
    title:`SMA-Trendumkehr −100…+100 (gerichtet): misst Wechsel, nicht Zustand · Kreuzung SMA20/50 in 10 T ±${REV.CROSS_FAST} · Golden/Death Cross SMA50/200 in 20 T ±${REV.CROSS_SLOW} · Richtungswechsel SMA20 ±${REV.FLIP} · Beschleunigung SMA50 ±${REV.ACC} · Kurs über/unter SMA20+50 ±${REV.PRICE} · ab ±${REV.CONFIRMED} bestätigt, ab ±${REV.EARLY} früh · zweite Zeile = Auslöser · sortiert nach Wert`,
    fmt: (c) => renderReversal(smaReversal(c)) },
  { key:'res_brk', label:'Res↑', num:true,
    title:'Resistance gebrochen (1 T): Kurs (TV-Schluss) liegt seit dem Vortagesschluss mehr als 0,5 % über der nächsten Resistance-Zone von gestern (Cluster wie Watch Ranges um den Vortagesschluss, ohne rollierende Hochs; manuelles Level zuerst) · Wert = Abstand über dem Level · zweite Zeile = Level · sortiert nach Abstand',
    fmt: (c) => renderResBreak(resBreak1d(c)) },
  ...VIEWS.performance,
  ...VIEWS.metrics,
];

/** Spalte einer anderen Ansicht nach Schlüssel (für Zusatzspalten der Standard-Ansicht, Spalten-Editor). */
let _viewCols = null;
function viewColumn(key) {
  if (!_viewCols) {
    _viewCols = new Map();
    for (const list of Object.values(VIEWS)) for (const d of list) if (d?.key && !_viewCols.has(d.key)) _viewCols.set(d.key, d);
  }
  return _viewCols.get(key);
}

/** Spalten der wählbaren Ansichten für das Glossar: { key, label, title, view }. */
const VIEW_LABEL = { trade: 'Trade', score: 'Score', price: 'Preis', fundamentals: 'Fundamental', meta: 'Meta' };
export const glossaryColumns = () => Object.entries(VIEW_LABEL)
  .flatMap(([view, name]) => (VIEWS[view] ?? []).map((d) => ({ key: d.key, label: d.label, title: d.title, view: name })));

// Meta view: identity + context columns moved out of the Standard view.
VIEWS.meta = [
  { key:'name',        label:'Name',           title:'Firmenname', num:false, fmt:nameCell },
  { key:'sector',      label:'Sektor',         title:'Sektor', num:false, fmt:c=>`<span class="sector-cell">${c.sector ?? '—'}</span>` },
  { key:'sub_sector',  label:'Sub-Sektor',     title:'Sub-Sektor (TradingView-Industry-Klassifikation) \u00b7 sortierbar', num:false, fmt:c=>`<span class="sector-cell">${c.sub_sector ?? '—'}</span>` },
  { key:'sources',     label:'Quellen',        title:'Signal-Quellen', num:false, fmt:c=>renderSourceBadges(c.sources) },
  { key:'links',       label:'Links',          title:'Externe Links', num:false, fmt:c=>`<div class="link-cluster">${chipLink(tvChartUrl(c) ?? c.links?.tradingview,TV_LOGO,'TradingView-Chart','link-chip--tv')}${chipLink(c.links?.stocktwits,ST_LOGO,'StockTwits','link-chip--st')}${chipLink(c.links?.yahoo,YH_LOGO,'Yahoo Finance','link-chip--yahoo')}</div>` },
  { key:'seen',        label:'Gesehen',        title:`Wie oft du das Detail-Sheet geöffnet hast (mind. 3 s, über alle Geräte abgeglichen) · darunter der letzte Aufruf · sortiert nach dem letzten Aufruf · getönte Zeilen = nie bzw. seit über ${STALE_DAYS} Tagen nicht angesehen`, num:false, fmt:seenCell },
  { key:'discovered',  label:'Seit',           title:'In der Discovery App seit (erstmals entdeckt, first_discovered_at) \u00b7 zweite Zeile: Uhrzeit und Alter \u00b7 sortierbar', num:false, fmt:sinceCell },
  { key:'signal_text', label:'Letztes Signal', title:'Letztes Signal aus den Quellen', num:false, fmt:c=>`<span class="signal-text">${getLatestSignal(c)}</span>` },
  { key:'currency',    label:'Wä',        title:'Börsenwährung', num:false, fmt:c=>`<span class="currency-tag">${nativeCurrency(c)}</span>` },
];

// ── Component ────────────────────────────────────────────────────────────────

export class CandidateList {
  constructor({ onSelect, onAction, onBulkAction, onSelectionChange, onAfterRender, getRule, getPrognose, getCone, getZone, getLinks, onCardOpen, loadTitleNews, loadCardData, cardHistory, loadPool }) {
    this.loadPool          = loadPool ?? null;        // alle Titel der App, für den Treiber der aufgeklappten Karte
    this.cardWhy           = new Map();               // id → Treiber | null
    this.loadCardData      = loadCardData ?? null;    // Kurse der aufgeklappten Karte: LS-Historie und heutiger Verlauf
    this.cardHistory       = cardHistory ?? null;     // schon geladene LS-Historie (synchron)
    this.loadTitleNews     = loadTitleNews ?? null;   // Meldungen der aufgeklappten Karte
    this.cards             = false;                   // Kartenansicht statt Tabelle
    this.cardOpen          = null;                    // aufgeklappte Karte (id)
    this.cardNews          = new Map();               // id → Meldung | null
    if (getRule) ruleOf = getRule;
    if (getZone) zoneOf = getZone;
    this.cardFog = (() => { try { return localStorage.getItem('discovery_card_fog') !== 'off'; } catch { return true; } })();   // Kurswolke in der Kursgrafik der Karte
    this.cardUnit = (() => { try { return localStorage.getItem('discovery_card_unit') === 'pct' ? 'pct' : 'price'; } catch { return 'price'; } })();   // Kursgrafik der Karte: rechts Preise oder Abstände
    this.getLinks = getLinks ?? null;                 // Link-Leiste des Detail-Sheets, auch für die aufgeklappte Karte
    this.onCardOpen = onCardOpen ?? null;             // Marktlage für die Zeile „Einstieg“ holen
    if (getPrognose) prognoseOf = getPrognose;
    if (getCone) coneOf = getCone;
    this.onSelect          = onSelect;
    this.onAction          = onAction;
    this.onBulkAction      = onBulkAction;
    this.onSelectionChange = onSelectionChange;
    this.onAfterRender     = onAfterRender;
    this.candidates        = [];
    // Mehrfachauswahl-Filter (sector/capSize/score/tr/lsTrend) sind Arrays;
    // Toggles (broker/alerts/dup) und state bleiben String.
    this.filters           = { state: '', sector: [], mega: [], capSize: [], broker: '', score: [], tr: [], alerts: '', lsTrend: [], dup: '', search: '', watch: '', seg: '', unseen: '', setup: [], land: [], formation: [] };
    this.sort              = { column: 'discovered', direction: 'desc' };
    this.selected          = new Set();
    this.showSelectedOnly  = false;
    this.pinIds            = null;   // Set: aus Monitor/Scout geöffnete Titel (Filter ohne Häkchen)
    this.viewMode          = 'standard';
    this.bucket            = 'inbox'; // aktiver Blob (Watch-Label nur im Watch-Bucket)
    this.dupMap            = null;   // "EXCH:SYMBOL" → Bucket-Name (Dup-Marker)
    this.portfolioColsOn   = false;
    this.liveCols          = false;  // LS/LSΔ/ATRP nur mit aktivem „Live“-Schalter (seit 06.12.2026)  // Entry/P/L/P/Labs sichtbar? (★-Filter, Standard-View)

    document.addEventListener('discovery:formation', () => { if (this.cards && this.cardOpen) this.redrawRow(this.cardOpen); });   // Schalter „Form.“ im grossen Chart
    this.thead     = document.getElementById('candidate-thead');
    this.tbody     = document.getElementById('candidate-tbody');
    bindLongPress(this.tbody, '.sg-btn', (el) => askGlossary(el.dataset.gl));
    this.emptyState = document.getElementById('empty-state');
    this.bulkBar   = document.getElementById('bulk-bar');
    this.bulkCount = document.getElementById('bulk-count');

    this.renderBulkActions();
    this.renderThead();
    this.bindSelectAll();

    // Spaltenfilter (seit 23.12.2026): lange auf Setup bzw. Land drücken, Kopf oder Zelle.
    bindColumnPress(this.thead.closest('table'), {
      keyAt: (t) => {
        const cell = t.closest('td, th');
        const th = cell && this.thead.rows[0]?.cells[cell.cellIndex];
        const key = th?.querySelector('[data-sort]')?.dataset.sort;
        // Kopf ohne Filter → Glossar (seit 23.12.2026); Zellen ohne Filter bleiben unberührt.
        return columnFilterOf(key) ?? (key && cell === th ? `glossary:${key}` : null);
      },
      mute: (on) => { this._longPressed = on; },
      onPress: (key, x, y) => {
        if (!key.startsWith('glossary:')) { this.openColumnFilter(key, x, y); return; }
        const col = key.slice(9), btn = this.thead.querySelector(`[data-sort="${col}"]`);
        const label = btn?.cloneNode(true);
        label?.querySelectorAll('.sort-glyph, .sort-icon').forEach((g) => g.remove());
        this.onAction?.('glossary', { key: col, label: label?.textContent.trim() || col, title: btn?.closest('th')?.title ?? '' });
      },
    });

    // Delegated tap-popover for .cell-tip cells (mobile-friendly tooltips).
    // 'click' fires for touch, mouse AND keyboard; the row's own pointerup
    // handler already ignores button targets, so the detail sheet stays shut.
    this.tbody.addEventListener('click', (e) => {
      const t = e.target.closest('.cell-tip');
      if (!t) return;
      e.stopPropagation();
      toggleCellTip(t);
    });
  }

  /** Spalte → Ziel im Detail-Sheet (seit 06.12.2026). Schlüssel = Sortierschlüssel des Spaltenkopfs,
   *  gilt damit für alle Ansichten. Ohne Treffer bleibt es beim gewohnten Öffnen. */
  detailTargetFor(target) {
    const td = target.closest('td');
    if (!td) return null;
    const th = this.thead?.rows?.[0]?.cells?.[td.cellIndex];
    const key = th?.querySelector('[data-sort]')?.dataset.sort;
    if (!key) return null;
    if (DETAIL_CHART_KEYS.has(key)) return { chart: true };
    const tab = DETAIL_TAB_BY_KEY[key] ?? (/^(tv_)?perf/.test(key) ? 'performance' : null);
    return tab ? { tab } : null;
  }

  setData(candidates) {
    this.candidates = candidates;
    this.selected.clear();
    this.showSelectedOnly = false;
    this.renderRows();
    this.renderBulkBar();
  }

  /** Dup-Marker (nur Inbox/Archiv): Map "EXCH:SYMBOL" → Bucket-Name, in dem der
   *  Wert bereits liegt. null blendet die Marker aus. */
  setDupMap(map) {
    if (map == null && this.dupMap == null) return;
    this.dupMap = map;
    this.renderRows();
  }

  /** Kontroll-Modal: Auswahl direkt auf die übergebenen IDs setzen
   *  (ersetzt die bisherige Selektion, öffnet damit die Bulk-Bar). */
  setSelection(ids) {
    this.selected = new Set(ids);
    this.showSelectedOnly = false;
    this.renderRows();
    this.renderBulkBar();
    this.onSelectionChange?.();
  }

  /** Topbar-Suche: filtert nur die Zeilen — ohne das Auto-Select-Verhalten
   *  von setFilter(), damit Tippen nicht die Auswahl umbaut. */
  setSearch(value) {
    this.filters.search = String(value ?? '').trim();
    this.renderRows();
    this.renderBulkBar();
  }

  setFilter(key, value) {
    this.filters[key] = value;
    this.pinIds = null;          // ein Filterwechsel verlässt die geöffnete Trefferliste
    this.selected.clear();
    this.showSelectedOnly = false;
    // When a filter is active, auto-select the visible rows so bulk actions
    // (e.g. delete all „nicht handelbar") can be applied immediately.
    const anyActive = Object.values(this.filters).some((v) => (Array.isArray(v) ? v.length > 0 : v !== '' && v != null));
    if (anyActive) for (const c of this.getFiltered()) this.selected.add(c.id);
    this.renderRows();
    this.renderBulkBar();
  }

  /** Mehrfachauswahl einer Spalte (Setup, Land) an der Stelle x/y öffnen. */
  openColumnFilter(key, x, y) {
    openColumnFilter({
      key, x, y, selected: this.filters[key] ?? [],
      options: () => columnFilterOptions(key, this.candidates, this.getFiltered(key), this.filters[key] ?? []),
      onChange: (values) => this.setColumnFilter(key, values),
    });
  }

  /** Spaltenfilter setzen: reine Sicht ohne Vorauswahl, wirkt auch innerhalb einer geöffneten Trefferliste. */
  setColumnFilter(key, values) {
    this.filters[key] = values;
    this.selected.clear();
    this.showSelectedOnly = false;
    this.renderThead();
    this.renderRows();
    this.renderBulkBar();
    this.onSelectionChange?.();
  }

  /** Titel aus Monitor/Markets/Scout zeigen: nur diese Zeilen, ohne sie auszuwählen. Die übrigen Filter
   *  ruhen solange (sonst blendete z. B. der ★-Start-Filter Treffer aus), die Suche gilt weiter. Häkchen
   *  setzt man danach selbst. Gilt bis `clearPinned` oder zum Bucket-Wechsel. */
  setPinned(ids) {
    this.pinIds = ids?.length ? new Set(ids) : null;
    if (['setup', 'land', 'formation'].some((k) => this.filters[k]?.length)) { this.filters.setup = []; this.filters.land = []; this.filters.formation = []; this.renderThead(); }
    this.selected.clear();
    this.showSelectedOnly = false;
    this.renderRows();
    this.renderBulkBar();
    this.onSelectionChange?.();
  }

  clearPinned() {
    if (!this.pinIds) return;
    this.pinIds = null;
    this.renderRows();
    this.renderBulkBar();
    this.onSelectionChange?.();
  }

  setShowSelectedOnly(value) {
    this.showSelectedOnly = value;
    this.renderRows();
  }

  setDisplayCurrency(cur) {
    displayCurrency = cur === 'EUR' ? 'EUR' : 'USD';
    this.renderRows();
  }

  setFxRate(rate) {
    if (typeof rate === 'number' && rate > 0) {
      fxEurUsd = rate;
      this.renderRows();
    }
  }

  hasFxRate() { return fxEurUsd != null; }

  // Momentum-Check für die angegebenen Kandidaten berechnen.
  // Returns bulk-update list for persistence; null-results clear stale checks.
  runMomentumCheck(ids) {
    const updates = [];
    for (const c of this.candidates) {
      if (!ids.includes(c.id)) continue;
      const tv = c.tv_data;
      c.momentum_check = computeMomentumCheck(tv);
      updates.push({ candidate_id: c.id, updates: { momentum_check: c.momentum_check } });
    }
    this.renderRows();
    return updates;
  }

  // Trade Republic / Lang & Schwarz tradability check for the given candidates.
  // Async (network via proxy); returns a bulk-update list for persistence.
  async runTrCheck(ids, opts) {
    const idSet = new Set(ids);
    const targets = this.candidates.filter((c) => idSet.has(c.id));
    const updates = [];
    for (const batch of chunked(targets, NET_BATCH)) {
      await Promise.all(batch.map(async (c) => {
        c.tr_check = await checkTradeRepublic(c, opts);
        updates.push({ candidate_id: c.id, updates: { tr_check: c.tr_check } });
      }));
    }
    this.renderRows();
    return updates;
  }

  // Lang & Schwarz intraday quote (EUR, the Trade-Republic venue) for the given
  // candidates. Async (network via proxy); returns a bulk-update list.
  async runLsQuote(ids, opts) {
    const idSet = new Set(ids);
    const targets = this.candidates.filter((c) => idSet.has(c.id));
    // Keep any existing values visible and just pulse them while fetching; only
    // show the blank placeholder on the first-ever fetch (no prior price).
    targets.forEach((c) => {
      c.ls_quote = (c.ls_quote && c.ls_quote.price != null)
        ? { ...c.ls_quote, _fetching: true }
        : { loading: true };
    });
    this.renderRows();
    /* Parallel in kleinen Wellen statt streng nacheinander. Vorher lief jeder
       Titel einzeln und blockierte die anderen — bei 30 Kandidaten summierten
       sich 30 Proxy-Runden (plus je eine ISIN-Suche ohne gecachte ID) zu einer
       halben Minute. `NET_BATCH` gleichzeitig kürzt das auf ein Sechstel; die
       Wellen halten zugleich die Last auf LS im Rahmen.
       Gerendert wird je Welle statt je Titel: das erhält die kaskadierende
       Füllanimation und spart bei 43 Spalten fünf Sechstel der Tabellen-
       Neuaufbauten. */
    const updates = [];
    for (const batch of chunked(targets, NET_BATCH)) {
      await Promise.all(batch.map(async (c) => {
        c.ls_quote = await fetchLsQuote(c, opts);
        updates.push({ candidate_id: c.id, updates: { ls_quote: c.ls_quote } });
      }));
      this.renderRows();
    }
    return updates;
  }

  clearSelection() {
    this.selected.clear();
    this.showSelectedOnly = false;
    this.renderRows();
    this.renderBulkBar();
  }

  setSort(column) {
    const textCols = new Set(['symbol', 'name', 'isin_cc']);
    /* Sek-r (seit 08.12.2026): ein Kopf, vier Sortierungen im Kreis — r ↓ (engste zuerst) · r ↑ (schwächste) ·
       Leader (rel. Stärke 3M ↓) · Nachzügler (↑). */
    if ((column === 'sec_corr' || column === 'sec_rs') && (this.sort.column === 'sec_corr' || this.sort.column === 'sec_rs')) {
      const ring = [['sec_corr', 'desc'], ['sec_corr', 'asc'], ['sec_rs', 'desc'], ['sec_rs', 'asc']];
      const i = ring.findIndex(([c, d]) => c === this.sort.column && d === this.sort.direction);
      [this.sort.column, this.sort.direction] = ring[(i + 1) % ring.length];
      this.renderThead();
      this.renderRows();
      return;
    }
    /* Karten (30.12.2026, David): Kopf „Trend“ und „Substanz“ laufen ebenfalls im Kreis. */
    const cardRing = !this.cards ? null : column === 'trend_span' || column === 'trend_fresh' ? [['trend_span', 'desc'], ['trend_fresh', 'desc'], ['trend_span', 'asc']]
      : this.liveCols && (column === 'substanz' || column === 'mcap_usd') ? [['substanz', 'desc'], ['substanz', 'asc'], ['mcap_usd', 'desc'], ['mcap_usd', 'asc']] : null;
    if (cardRing) {
      const i = cardRing.findIndex(([c, d]) => c === this.sort.column && d === this.sort.direction);
      [this.sort.column, this.sort.direction] = cardRing[(i + 1) % cardRing.length];
      this.renderThead();
      this.thead.querySelector(`[data-sort="${this.sort.column}"]`)?.focus({ preventScroll: true });
      this.renderRows();
      return;
    }
    if (this.sort.column === column) {
      this.sort.direction = this.sort.direction === 'asc' ? 'desc' : 'asc';
    } else {
      this.sort.column    = column;
      this.sort.direction = textCols.has(column) || column === 'range_sup' || column === 'range_res' ? 'asc' : 'desc';
    }
    this.renderThead();   // Pfeil und Sek-r-Label folgen der Sortierung
    this.thead.querySelector(`[data-sort="${column}"]`)?.focus({ preventScroll: true });
    this.renderRows();
  }

  /** Sortierung nach Farbmarkierung an/aus (Farbknopf der Filterleiste, seit 09.12.2026); aus = vorherige Sortierung. */
  toggleColorSort() {
    if (this.sort.column === 'color_tag') {
      this.sort = this._sortBeforeColor ?? { column: 'discovered', direction: 'desc' };
      this._sortBeforeColor = null;
    } else {
      this._sortBeforeColor = { ...this.sort };
      this.sort = { column: 'color_tag', direction: 'asc' };
    }
    this.renderThead();
    this.renderRows();
    return this.sort.column === 'color_tag';
  }
  isColorSorted() { return this.sort.column === 'color_tag'; }

  setViewMode(mode) {
    // Sort + filter stay consistent across view toggles: keep the active
    // sort so the same tickers stay in the same order in every view.
    // Guard against stale persisted modes (e.g. removed 'technicals' view).
    mode = mode === 'standard' || VIEWS[mode] ? mode : 'standard';
    if (this.cards) { this._tableMode = mode; return; }   // gilt, sobald die Tabelle wieder da ist
    this.viewMode = mode;
    this.renderThead();
    this.renderRows();
  }

  /** Tabelle oder Karten. Die Karten nutzen die Zellen der Standard-Ansicht; die gewählte Tabellenansicht bleibt gemerkt. */
  setCards(on) {
    on = !!on;
    if (this.cards === on) return;
    if (on) { this._tableMode = this.viewMode; this.viewMode = 'standard'; } else this.viewMode = this._tableMode ?? 'standard';
    this.cards = on;
    this.cardOpen = null;
    this.thead.closest('table').classList.toggle('is-cards', on);
    this.renderThead();
    this.renderRows();
  }

  /** Karte auf- oder zuklappen; nur die betroffenen Zeilen werden neu gezeichnet. Die Meldung lädt erst jetzt. */
  toggleCard(c, { scen = false } = {}) {
    this.scenOn = scen && this.cardOpen !== c.id;            // Szenarien der Formation: nur über die Signal-Kachel
    const prev = this.cardOpen, box = this.thead.closest('.content'), rowTop = () => this.tbody.querySelector(`tr[data-id="${CSS.escape(c.id)}"]`)?.getBoundingClientRect().top, y0 = rowTop();
    this.cardOpen = prev === c.id ? null : c.id;
    this.moreOpen = false;                                   // ebenso „Mehr Infos“
    this.linksOpen = false;                                  // Links nach außen starten in jeder Karte eingeklappt
    if (this.cardWin) this.cardWin = { a: this.cardWin.a - this.cardWin.b, b: 0 };   // gewählte Länge bleibt, jede Karte beginnt bei heute
    if (prev && prev !== c.id) this.redrawRow(prev);
    this.redrawRow(c.id);
    if (box && y0 != null) { box.dispatchEvent(new Event('discovery:hold')); box.scrollTop += rowTop() - y0; }   // klappt darüber eine Karte zu, bleibt die angetippte unter dem Finger
    this.tbody.querySelector(`tr[data-id="${CSS.escape(c.id)}"] .cd-exp`)?.focus({ preventScroll: true });
    if (this.cardOpen && (this.loadTitleNews || this.loadPool) && this.cardWhy.get(c.id)?.tv !== c.tv_data) {
      this._newsBusy = c.id;
      this.loadCardWhy(c).catch((err) => console.warn('[Treiber]', c.symbol, err.message)).finally(() => { if (this._newsBusy === c.id) this._newsBusy = null; if (this.cardOpen === c.id) this.redrawRow(c.id); });
      this.redrawRow(c.id);
    }
    // IPO-Datum: Fehlt es im Bestand ganz, das Firmenprofil laden (wie beim Öffnen des Detail-Sheets).
    if (this.cardOpen && this.loadTitleNews && !ipoText(c) && !c.company_profile && !isEtfCard(c)) Promise.resolve(this.onAction?.('loadProfile', c)).then(() => { if (this.cardOpen === c.id) this.redrawRow(c.id); }, () => {});
    if (this.cardOpen) { this.loadCard(c); this.onCardOpen?.(); }
  }

  /** Tipp auf die Signal-Kachel (David, 31.12.2026): Karte auf und Szenarien an, nochmal = Szenarien aus. */
  toggleScen(c) {
    if (this.cardOpen !== c.id) { this.toggleCard(c, { scen: true }); return; }
    this.scenOn = !this.scenOn;
    if (this.scenOn && this.cardWin?.b) this.cardWin = { a: this.cardWin.a - this.cardWin.b, b: 0 };
    this.redrawRow(c.id);
  }

  /** Meldung und Treiber der aufgeklappten Karte. Nennt der Treiber eine Meldung, steht genau diese darunter. */
  async loadCardWhy(c) {
    let items = [];
    const get = async (x) => { const r = await this.loadTitleNews(x); items = r?.items ?? []; return r; };
    const [pool] = await Promise.all([this.loadPool?.().catch(() => []) ?? [], this.loadTitleNews ? loadNews([{ id: c.id, c }], this.cardNews, this.cardNews.has(c.id) ? async () => null : get, () => {}) : null]);
    if (!items.length && this.loadTitleNews) items = (await this.loadTitleNews(c).catch(() => null))?.items ?? [];   // Meldung schon da: Feed aus dem 30-min-Speicher
    const all = pool.map((h) => h.cand ?? h), why = cardDriver(c, { items, pool: all }), it = why?.item;
    this.cardWhy.set(c.id, { tv: c.tv_data, why, cluster: clusterStats(c, all) });
    if (it && this.cardNews.get(c.id)?.title !== it.title) {
      const de = tvNewsLang(c.exchange) === 'en' ? (await translateCached([it.title]).catch(() => []))[0] : null;
      this.cardNews.set(c.id, { title: it.title, date: it.date, url: it.source_url ?? null, source: it.source ?? null, de: de ?? null });
    }
  }

  /** Kurse der aufgeklappten Karte nachladen (eine Abfrage für die Historie, eine für den heutigen Verlauf). */
  loadCard(c) {
    if (!this.loadCardData || !c) return;
    const key = c.id;
    if (this._cardBusy === key) return;
    this._cardBusy = key;
    Promise.resolve(this.loadCardData(c)).catch((err) => console.warn('[Karte]', c.symbol, err.message))
      .finally(() => { if (this._cardBusy === key) this._cardBusy = null; if (this.cardOpen === c.id) this.redrawRow(c.id); });
    this.redrawRow(c.id);
  }

  /** Kursgrafik der aufgeklappten Karte: Levels wie Sup · Range · Res, Preise in der Anzeigewährung. → { model(win), opts } | null
   *  `o` (Detail-Sheet, Reiter Perf.): { win() = gewählter Zeitraum, width, h, fx = EUR → Anzeigewährung }; dann ohne Szenarien. */
  cardChartCtx(c, o = null) {
    const tv = c.tv_data, berlin = (d, o) => new Date(d).toLocaleString('sv-SE', { timeZone: 'Europe/Berlin', ...o }), today = berlin(Date.now()).slice(0, 10);
    try {
      const { it, ov, hist } = rangeInputs(c, fxEurUsd), q = it.conv ? c.ls_quote : null, h = (it.conv && cleanHistory(this.cardHistory?.(c))) || cleanHistory(hist);
      let quote = null;
      if (q?.price > 0) { const at = berlin(q.checked_at ?? Date.now()); quote = { price: +q.price, series: q.series, high: q.day_high, day: at.slice(0, 10), min: at.slice(0, 10) === today ? +at.slice(11, 13) * 60 + +at.slice(14, 16) : null }; }
      const p = cardPrice(h, quote);
      if (!(p > 0)) return null;
      const r = rangeView(it, ov, { p }, hist), archived = this.bucket === 'archive' || c._bucket === 'archive';
      const al = (s) => (it.conv && r[s] > 0 ? levelAlarm(c, s, r[s], p, { archived }).state || null : null);
      const bc = String(c.swing_analysis?.currency ?? 'USD').toUpperCase(), bf = it.conv ? (needsEurBasis(c) ? it.fE * barsUnitAdj(c) : eurFactor(bc, fxEurUsd)) : bc === it.oc ? 1 : null;
      const scenOn = !o && this.scenOn, form = formOn() || scenOn ? cardFormation(c, h, bf) : null, marks = scenOn ? formationMarks(c) : null, cone = scenOn ? coneOf(c) : null;
      const rule = ruleOf(c), bz = rule ? zoneOf(c, rule) : null, buy = bz && bz.at !== 'broken' && bz.cur === (it.conv ? 'EUR' : it.oc) ? { lo: bz.lo, hi: bz.hi } : null;   // nur bei gültiger Handelsregel, wie das grüne Band im Reiter Entry
      const base = {
        buy, sma: cardSma200(c, h, bf), hist: h, quote, range: { sup: r.sup, res: r.res }, clusters: (it.cl ?? []).map((x) => +x[0]),
        intraday: it.conv ? new Map((c.ls_history ?? []).filter((x) => x?.series?.length > 1).map((x) => [x.date, x.series])) : null,
        ath: tv?.high_all > 0 ? Math.max(tv.high_all, tv.close ?? 0) * it.fE : null,
        entry: it.conv && c.mk_entry > 0 ? +c.mk_entry : null,
      };
      return {
        model: (win) => cardChart({ ...base, win: win ?? (o ? o.win() : this.cardWin) ?? {} }),
        opts: { k: it.conv ? o?.fx ?? convFromEur() : 1, sym: esc(c.symbol), width: o?.width ?? Math.min(560, (this.thead.closest('table').clientWidth || 380) - 62), alarms: { sup: al('sup'), res: al('res') }, today, h: o?.h ?? this._plotH ?? PLOT_H.max, form, unit: this.cardUnit, fog: this.cardFog,
          scen: marks || cone ? { name: marks?.name ?? null, key: marks?.key, list: marks && form?.k > 0 ? scenariosOf(marks, { price: p, k: form.k }) : [], cone } : null },
      };
    } catch (err) { console.warn('[Karte]', c.symbol, err.message); return null; }
  }
  /** Schalter im Kopf der Kursgrafik (Nebel, Kurs | %), gemeinsam für Karte und Detail-Sheet. → true, wenn sich etwas geändert hat */
  chartSwitch(e) {
    const u = e.target.closest('[data-unit]')?.dataset.unit, fog = e.target.closest('[data-fog]');
    if (fog) { this.cardFog = !this.cardFog; setItemSafe('discovery_card_fog', this.cardFog ? 'on' : 'off'); return true; }
    if (!u || u === this.cardUnit) return false;
    this.cardUnit = u; setItemSafe('discovery_card_unit', u);
    return true;
  }
  cardChartFor(c) {
    const ctx = this._cc = this.cardChartCtx(c), m = ctx?.model(null);
    if (!m) this._cc = null;
    return m ? cardChartHTML(m, ctx.opts) : `<div class="cc cc--empty"><p class="cd-none">${this._cardBusy === c.id ? 'Kurse werden geladen …' : 'Keine Kursdaten verfügbar.'}</p></div>`;
  }

  /** Zählende LS-Werte der Karten; liest die Elemente jedes Mal neu, weil die Liste zwischendurch neu gezeichnet wird. */
  rollCards() {
    this._roll ||= requestAnimationFrame((now) => {
      this._roll = 0;
      const els = this.tbody.querySelectorAll('[data-roll]');
      for (const el of els) {
        const [kind, from, to, t0] = el.dataset.roll.split('|');
        el.innerHTML = (kind === 'price' ? cdPrice : cdPct)(rollAt(+from, +to, +t0, now));
        if (now - t0 >= ROLL_MS) el.removeAttribute('data-roll');
      }
      if (els.length) this.rollCards();
    });
  }

  /** Aufgeklappte Karte auf den Schirm bringen: Die Kursgrafik wird so hoch, wie neben Text und Knöpfen Platz ist, danach rückt die Karte ins Bild. */
  fitCard(id) {
    const box = this.thead.closest('.content'), get = () => this.tbody.querySelector(`tr[data-id="${CSS.escape(id)}"]`), tr = get();
    if (!box || !tr?.querySelector('.cd-more')) return;
    const head = getComputedStyle(this.thead).position === 'sticky' ? this.thead.offsetHeight : 0, room = box.clientHeight - head - 8, plot = tr.querySelector('.cc-plot');
    if (plot && !this.moreOpen) {   // „Mehr Infos“ offen: Die Grafik behält ihre Höhe, die Zeilen kommen darunter dazu
      const now = plot.getBoundingClientRect().height, h = Math.round(Math.max(this.scenOn ? PLOT_H.max - 14 : PLOT_H.min, Math.min(PLOT_H.max, now + room - tr.offsetHeight)));
      if (Math.abs(h - now) > 1) { this._plotH = h; this.redrawRow(id, false); }
    }
    const r = get().getBoundingClientRect(), b = box.getBoundingClientRect(), top = b.top + head + 4;
    if (r.top < top || r.bottom > b.bottom - 4) { box.dispatchEvent(new Event('discovery:hold')); box.scrollTop += Math.min(r.top - top, Math.max(r.bottom - b.bottom + 4, r.top < top ? -Infinity : 0)); }
  }

  redrawRow(id, fit = true) {
    const c = this.candidates.find((x) => x.id === id), tr = this.tbody.querySelector(`tr[data-id="${CSS.escape(id)}"]`);
    if (this.cards && c && tr && this._buildRow) { tr.replaceWith(this._buildRow(c)); if (fit && this.cardOpen === id) this.fitCard(id); }
  }

  /** Aktiven Bucket setzen (steuert die Watch-Label-Spalte in der Meta-Ansicht). */
  setBucket(bucket) {
    if (this.bucket === bucket) return;
    this.bucket = bucket;
    this.pinIds = null;
    this.renderThead();
    this.renderRows();
  }

  /** Sektor-Leiste (Watch + Archiv): '' = alle, sonst Mega-Cluster-Key oder 'none'. */
  /** Live-Spalten (LS · LSΔ · ATRP) in der Standard-Ansicht ein/aus — Schalter „Live“ in der Subleiste. */
  /** Sichtbare Spalten der Standard-Ansicht in Reihenfolge — Layout „live“ mit aktivem Live-Schalter, sonst „standard“. */
  stdCols() { return visibleColumns(this.cards ? (this.liveCols ? 'cards_live' : 'cards') : this.liveCols ? 'live' : 'standard'); }

  /** Spalten-Editor hat das Layout geändert → neu zeichnen. */
  refreshColumns() {
    if (this.viewMode === 'standard') { this.renderThead(); this.renderRows(); }
  }

  setLiveCols(on) {
    on = !!on;
    if (this.liveCols === on) return;
    this.liveCols = on;
    if (this.viewMode === 'standard') { this.renderThead(); this.renderRows(); }
  }

  setSegment(key) {
    if (this.filters.seg === key) return;
    this.filters.seg = key;
    this.renderRows();
  }

  /** Watch-Filter-Toggle (Subbar, nur Watch-Bucket): zeigt nur Watch-Label-Kandidaten.
   *  Ohne Auto-Select — es ist eine Sicht, keine Bulk-Vorauswahl. */
  setWatchOnly(on) {
    this.filters.watch = on ? 'yes' : '';
    this.renderRows();
  }

  // Returns ▲/▼ glyph only for the active sort column, nothing for others.
  sortGlyph(col) {
    if (this.sort.column !== col) return '';
    return `<span class="sort-glyph" aria-hidden="true">${this.sort.direction === 'asc' ? '▲' : '▼'}</span>`;
  }

  ariaSort(col) {
    if (this.sort.column !== col) return 'none';
    return this.sort.direction === 'asc' ? 'ascending' : 'descending';
  }

  th(col, label, extra = '') {
    return `<th ${extra} aria-sort="${this.ariaSort(col)}">
      <button class="sort-btn" data-sort="${col}">${label} ${this.sortGlyph(col)}</button></th>`;
  }
  thNum(col, label, title = '', extraClass = '') {
    return `<th class="num ${extraClass}" ${title ? `title="${title}"` : ''} aria-sort="${this.ariaSort(col)}">
      <button class="sort-btn" data-sort="${col}">${label} ${this.sortGlyph(col)}</button></th>`;
  }

  /** `skip` = Spaltenfilter, der nicht mitzählt (Trefferzahlen in der Mehrfachauswahl). */
  getFiltered(skip = null) {
    const { state, sector, capSize, broker, score, tr, alerts, lsTrend: fTrend, dup, search, mega, watch, seg, unseen, color, type } = this.filters;
    // Stern oder Auge aktiv → alle markierten Titel, ohne Sektor-Trennung.
    const fSeg = seg && broker !== 'star' && watch !== 'yes' ? seg : '';
    // Dropdown-Filter sind Mehrfachauswahl (Arrays): OR innerhalb eines
    // Filters, AND über die Filter hinweg. Strings (Alt-Zustand) werden als
    // Ein-Element-Auswahl behandelt.
    const asArr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
    const fSector = asArr(sector), fCap = asArr(capSize), fScore = asArr(score), fTr = asArr(tr), fTrendV = asArr(fTrend), fMega = asArr(mega);
    if (this.pinIds) {
      return this.candidates.filter((c) => this.pinIds.has(c.id)
        && (!this.showSelectedOnly || this.selected.has(c.id))
        && passesColumnFilters(c, this.filters, skip)
        && (!search || matchesSearch(c, search)));
    }
    return this.candidates.filter((c) => {
      if (this.showSelectedOnly && !this.selected.has(c.id))    return false;
      if (search && !matchesSearch(c, search))                  return false; // Topbar-Suche
      if (!passesColumnFilters(c, this.filters, skip))          return false; // Spaltenfilter Setup/Land
      if (dup === 'yes' && !this.dupMap?.has(dupKey(c)))        return false; // nur Dubletten
      if (unseen === 'yes' && seenState(c) === 'seen')          return false; // nur nie/lange nicht angesehen
      if (watch === 'yes' && !c.watch_flag)                     return false; // nur Watch-Label
      if (type && instrumentType(c) !== type)                  return false; // Aktien/ETF-Schalter
      if (Array.isArray(color) && color.length && !color.includes(c.color_tag ?? 'none')) return false; // Farbmarkierung
      if (alerts === 'active' && !(Array.isArray(c.alerts) && c.alerts.some((a) => a && a.enabled !== false))) return false;
      if (fTrendV.length) {
        const t = lsTrend(c);
        if (!fTrendV.some((v) => (v === 'pos' && t && t.ratePct > 0) || (v === 'crossUp' && t?.crossedUp))) return false;
      }
      if (fTr.length) {
        const tv = c.tr_check?.tradable;
        if (!fTr.some((v) => (v === 'no' && tv === false) || (v === 'yes' && tv === true) || (v === 'unchecked' && tv == null))) return false;
      }
      if (state   && c.workspace_state !== state)               return false;
      if (fSector.length && !fSector.some((v) => (v === '__no_sector__' ? !c.sector : c.sector === v))) return false;
      if (fMega.length && !fMega.includes(megaClusterOf(c.sector))) return false;
      if (fSeg && segmentOf(c) !== fSeg)                        return false;
      if (fCap.length && !fCap.includes(capSizeFromMC(c.tv_data?.market_cap))) return false;
      if (broker === 'broker' && !c.broker_armed)               return false;
      if (broker === 'star'   && !c.in_portfolio)               return false;
      if (broker === 'none'   && c.broker_armed)                return false;
      if (fScore.length) {
        const s = liveOverallScore(c.tv_data)?.total;
        if (s == null) return false;
        if (!fScore.some((v) => (v === '80' && s >= 80)
          || (v === '70' && s >= 70 && s <= 79)
          || (v === '60' && s >= 60 && s <= 69)
          || (v === '40' && s >= 40 && s <= 59)
          || (v === '0'  && s < 40))) return false;
      }
      return true;
    });
  }

  getSorted(candidates) {
    const { column, direction } = this.sort;
    if (!column) return [...candidates];
    const isEmpty = (v) => v == null || v === '';
    return [...candidates].sort((a, b) => {
      const va = sortValue(a, column), vb = sortValue(b, column);
      const ea = isEmpty(va), eb = isEmpty(vb);
      // Unpopulated cells always sort to the end, regardless of direction.
      if (ea && eb) return 0;
      if (ea) return 1;
      if (eb) return -1;
      if (va < vb) return direction === 'asc' ? -1 : 1;
      if (va > vb) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  }

  getSectors() {
    return [...new Set(this.candidates.filter((c) => c.sector).map((c) => c.sector))].sort();
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  renderThead() {
    let cols = '';
    cols += `<th class="col-check"><input type="checkbox" id="select-all" aria-label="Alle auswählen"></th>`;
    cols += this.th('symbol', 'Symbol', 'class="col-anchor"');
    // Kurslinie der Karte: eigene Spalte, sortiert nach dem, was die ganze Linie zeigt (3 Monate)
    if (this.cards && !this.liveCols) {
      const fresh = this.sort.column === 'trend_fresh', k = fresh ? 'trend_fresh' : 'trend_span', on = ['tv_perf3m', k].find((x) => x === this.sort.column);
      const btn = (key, l, t) => `<button class="sort-btn${key === on ? ' is-on' : ''}" data-sort="${key}" title="${t}">${l} ${this.sortGlyph(key)}</button>`;
      cols += `<th class="num cd-line cd-line--trend" aria-sort="${on ? this.ariaSort(on) : 'none'}">${btn(k, fresh ? 'Frisch' : 'Trend', 'Richtung und Handelstage seit der letzten Kreuzung von SMA20 und SMA50 · gelber Punkt = Wende möglich · mehrfach tippen: längster Aufwärtstrend · frischester Aufwärtstrend · längster Abwärtstrend')}${
        btn('tv_perf3m', '3 M', 'Kurslinie über 3 Monate, ab Trendbeginn farbig, dazu die SMA200 · sortiert nach der Kursentwicklung')}</th>`;
    }   // mit Live-Schalter ist die Grafik eine wählbare Spalte (atrp_bar, day_line, day_span, line_3m)

    if (this.viewMode === 'standard') {
      // Reihenfolge in vier Bl\u00f6cken (Trenner via col-group-start):
      //   Bewegung : [LS \u00b7 LS\u0394 \u00b7 ATRP nur mit \u201eLive\u201c-Schalter] \u00b7 \u03941T \u00b7 PerfW \u00b7 \u00d8Gr/M \u00b7 Sek-r \u00b7 52W
      //              (heute \u2192 5T \u2192 6M \u2192 1J)
      //   Qualit\u00e4t : Score \u00b7 Bias \u00b7 S200\u00d8 \u00b7 %S200 \u00b7 SMA-T \u00b7 Setup \u00b7 QE \u00b7 Dauer \u00b7 Ana \u00b7 PT\u00d8% \u00b7 Fair%
      //              (Bias hat die fr\u00fchere \u201eSignal"-Spalte ersetzt \u2014
      //              es sagt dasselbe gerichtet und umfassender; die Momentum-
      //              Ampel f\u00fcr sich steht weiter in der Score-Ansicht)
      //   Substanz : ROIC \u00b7 Div% \u00b7 EBITDA            (Kurzfassung der Fundamental-
      //              Ansicht; Zell-T\u00f6nung statt Zahlenlesen \u2014 siehe *Tint())
      //   Portfolio: Entry \u00b7 P/L \u00b7 P/Labs \u00b7 \u2605           (col-portfolio: immer im
      //              DOM, per CSS nur bei aktivem \u2605-Filter sichtbar \u2014 so bleiben
      //              Header und Zellen parit\u00e4tisch)
      // Reihenfolge und Auswahl seit 07.12.2026 frei (Spalten-Editor, lib/column-config.js), getrennt für
      // „Standard“ und „Live“ (Live-Schalter). Trenner (col-group-start) an jedem Gruppenwechsel.
      const H = {
      name: () => this.th('name', 'Name', 'title="Firmenname"'),
      isin_cc: () => this.th('isin_cc', 'Land', 'class="col-flag" title="Land laut ISIN (Sitz des Emittenten) · sortiert alphabetisch"'),
      ls_price: () => this.thNum('ls_price', 'LS', 'Lang & Schwarz Echtzeitkurs (Handelsplatz Trade Republic, EUR) \u00b7 \u201eLS-Kurs\u201c-Button in der Subbar'),
      atrp_bar: () => this.thNum('atrp_bar', '% ATR', 'Heutige Bewegung in % der üblichen Tagesspanne (ATRP), voller Balken = 100 % · sortiert: stärkste Bewegung nach oben zuerst', 'cd-mid'),
      day_line: () => this.thNum('day_line', 'Verlauf', 'LS-Kurs heute, gestrichelt = Schluss gestern · blass mit Datum = nicht von heute · sortiert nach der Nähe zum Tageshoch', 'cd-mid'),
      day_span: () => this.thNum('day_span', 'Spanne', 'Tagestief bis Tageshoch bei Lang & Schwarz, Strich = Schluss gestern, Punkt = Kurs · sortiert nach der Nähe zum Tageshoch', 'cd-mid'),
      line_3m: () => this.thNum('line_3m', '3 M', 'Kurslinie der letzten 3 Monate, die letzte Woche farbig · sortiert nach der Kursentwicklung über 3 Monate', 'cd-mid'),
      ls_chg: () => this.thNum('ls_chg', 'LS\u0394', 'Lang & Schwarz Ver\u00e4nderung vs. Vortag'),
      dyn: () => this.thNum('dyn', 'Dyn', 'Live-Dynamik (TradingView, meist 15 min verz\u00f6gert) \u00b7 Pfeil = Lage zum Tages-VWAP in ATR \u00b7 Balken = Volumen gegen den Markt am selben Tag, Strich = 1\u00d7, kr\u00e4ftig ab 1,5\u00d7 \u00b7 Sortierung: Richtung \u00d7 Volumen'),
      atrp: () => this.thNum('atrp', 'ATRP', 'Average True Range % (Tagesvolatilit\u00e4t) \u00b7 Balken = heutige Bewegung vs. typische ATR-Spanne \u00b7 Sortierung nach aktueller Spread (heutige Bewegung \u00f7 ATR)'),
      tv_chg1d: () => this.thNum('tv_chg1d', '\u03941T', 'Ver\u00e4nderung heute (1 Tag) laut TradingView-Schlusskursen \u2013 LS\u0394 daneben ist der Live-Stand von Lang & Schwarz'),
      tv_perfw: () => this.thNum('tv_perfw', 'PerfW', 'Perf.W \u2013 rollierend ~5 Handelstage'),
      tv_growth6m: () => this.thNum('tv_growth6m', '\u00d8Gr/M', '\u00d8 monatliche Growth Rate der letzten 6 Monate (geometrisch aus Perf.6M) \u00b7 dieselbe Kennzahl wie in der \u201eScore\u201c-Ansicht'),
      sec_corr: () => {
        const rs = this.sort.column === 'sec_rs', on = rs || this.sort.column === 'sec_corr';
        const lbl = !on ? SECCORR_COL.label : rs ? (this.sort.direction === 'desc' ? 'Leader' : 'Nachz.') : (this.sort.direction === 'desc' ? 'Sek-r eng' : 'Sek-r lose');
        return this.thNum(rs ? 'sec_rs' : SECCORR_COL.key, lbl, `${SECCORR_COL.title} · Kopf mehrfach tippen: r ↓ engste · r ↑ schwächste · Leader (rel. Stärke 3M ↓) · Nachzügler`);
      },
      range52: () => this.thNum('range52', '52W', 'Position des aktuellen Kurses in der 52-Wochen-Spanne (Tief \u2026 Hoch)'),
      ath_dist: () => this.thNum(ATH_COL.key, ATH_COL.label, ATH_COL.title),
      range_sup: () => this.thNum('range_sup', 'Sup', 'N\u00e4chster Support wie in Watch Ranges \u00b7 darunter der Abstand zum Kurs \u00b7 sortiert nach N\u00e4he'),
      range_pos: () => this.thNum('range_pos', 'Range', 'Position des Kurses zwischen Support und Resistance \u00b7 Pfeil: 5-Tage-Trend ab \u00b11 % \u00b7 rot/gr\u00fcn: Bruch oder Ausbruch'),
      range_res: () => this.thNum('range_res', 'Res', 'N\u00e4chste Resistance wie in Watch Ranges \u00b7 darunter der Abstand zum Kurs \u00b7 sortiert nach N\u00e4he', 'rg-r'),
      tv_overall_score: () => this.thNum('tv_overall_score', 'Score alt', 'Bisheriger Score 0\u2013100 \u00b7 alle weiteren Scores in der \u201eScore\u201c-Ansicht, Metadaten in \u201eMeta\u201c'),
      score_neu: () => this.thNum('score_neu', 'Score', 'Score 0\u2013100 f\u00fcr Trades bis etwa 3 Monate \u00b7 75 % Momentum (6 und 12 Monate ohne den letzten Monat, geteilt durch die Schwankung), 25 % Zahlen (Gewinn- und Umsatzwachstum) \u00b7 gelber Rahmen = starker Score bei sehr schwacher Substanz'),
      substanz: () => this.cards && this.liveCols ? this.thNum(this.sort.column === 'mcap_usd' ? 'mcap_usd' : 'substanz', this.sort.column === 'mcap_usd' ? 'Größe' : 'Substanz', 'Zahl und Farbe = Substanz 0–100 · Ringfüllung = Börsenwert · mehrfach tippen: Substanz stark · schwach · Börsenwert groß · klein')
        : this.thNum('substanz', 'Subst', 'Substanz 0\u2013100 f\u00fcr 2 bis 3 Jahre \u00b7 Firma (ROIC, Cashflow, R\u00fcckk\u00e4ufe bzw. Verw\u00e4sserung) und Preis (Cashflow-, Gewinn-, Umsatzrendite) \u00b7 Finanzwerte ohne Wert'),
      odds_up: () => this.thNum('odds_up', '+20%', 'Chance: Schlusskurs in den nächsten 3 Wochen mindestens einmal 20 % höher \u00b7 gemessene Häufigkeit bei Aktien mit ähnlicher ATRP, keine Prognose \u00b7 immer mit −20% lesen'),
      odds_down: () => this.thNum('odds_down', '\u221220%', 'Risiko: Schlusskurs in den nächsten 3 Wochen mindestens einmal 20 % tiefer \u00b7 gemessene Häufigkeit bei Aktien mit ähnlicher ATRP, keine Prognose'),
      bias: () => this.thNum('bias', 'Bias', 'Markt-Bias \u2212100\u2026+100 aus drei Ebenen: Regime (SMA200 \u00b7 Golden/Death-Cross \u00b7 Weekly-EMA-Stack, 40%) \u00b7 Trend (Daily-EMA-Stack \u00b7 ADX\u00d7DI \u00b7 Aroon \u00b7 Perf.1M, 35%) \u00b7 Momentum (PerfW \u00b7 \u03941T \u00b7 MACD \u00b7 RSI, 25%) \u00b7 Volumen verst\u00e4rkt oder d\u00e4mpft, dreht aber nie \u00b7 Ring = ein Segment je Ebene, zweite Zeile = Trendalter'),
      sma200_trend: () => this.thNum('sma200_trend', SMA200_COL.label, SMA200_COL.title),
      trend_light: () => this.thNum('trend_light', 'Ampel', `Trend-Ampel · grün = Aufwärtstrend · grau = seitwärts · rot = Abwärtstrend · grünes Dreieck nach unten = droht zu kippen · rotes Dreieck nach oben = könnte nach oben drehen · lila Rand = Einstufung in den letzten ${TL.fresh} Handelstagen gewechselt`),
      trade_rule: () => this.thNum('trade_rule', 'Regel', 'Urteil der Handelsregel · Punkte von links: Kursstabilität, Trendrichtung, Stärke 6–12M, Stärke 3M, Woche · sortiert: günstig zuerst · Tippen öffnet den Reiter Entry'),
      trend200: () => this.thNum('trend200', '200er', `Trend an der SMA200: Steht der Kurs über der Linie, und steigt sie? · ▲ steigend · ▼ fallend · → flach (±${fmtNum(T200.band, 1)} % in 20 Handelstagen) · darunter die Änderung in 20 Tagen · braucht Tageskerzen oder 10 Tage TV-Historie · sortiert: Aufwärtstrend zuerst, darin nach Steigung`),
      sma20_slope: () => this.thNum('sma20_slope', 'S20 %', `Steigung der SMA20 in % über ${S20.fast} Handelstage, darunter über ${S20.slow} · ▲ steigend · ▼ fallend · → flach (±${fmtNum(S20.flat, 1)} %)`),
      s200_dist: () => this.thNum(S200D_COL.key, S200D_COL.label, S200D_COL.title),
      setup_mix: () => this.thNum('setup_mix', 'Setup', 'Setup (wie Trade-Ansicht): 🚀 Blue-Sky · 🎯 Breakout-Nähe · 🔄 Pullback · 📉 unter Trend · ➖ Range · ⚠ Earnings im 1M-Fenster · daneben die SMA-Trendumkehr (Score-Ansicht „Umkehr“, ↗/↘ ab ±25, blass = früh) · zweite Zeile = Auslöser: GC/DC = Golden/Death Cross, 20↑50 = SMA-Kreuzung, S20↑ = SMA20 dreht, Res↑ = Resistance seit gestern gebrochen · sortiert nach Setup, dann Umkehr'),
      formation: () => this.thNum('formation', 'Formation', 'Chartformation aus den letzten 180 Tageskerzen: Kanal, Dreieck, Keil, Flagge, Bodenformen · darunter der Stand, T = Handelstage seit dem Ausbruch · sortiert: frische Ausbrüche nach oben zuerst · reine Beschreibung, keine Prognose'),
      q_entry: () => this.thNum('q_entry', 'ME', `Momentum-Einstieg 0–100: Rücksetzer im Aufwärtstrend, der gerade dreht und Luft nach oben hat · ${ME_PARTS.map((p) => `${p.label} ${p.max}`).join(' · ')} · Pflicht: über SMA200 und EMA20, Chance-Risiko ≥ 1:1, Sektor-These nicht negativ, keine bärische Struktur · Stufen stark ≥ ${ME.levels.strong} · gut ≥ ${ME.levels.good} · nahe ≥ ${ME.levels.near} · lauert = ruhiger Rücksetzer, noch nicht gedreht (gestrichelt) · Punkt = Earnings ≤ 7 Tage · sortiert: Stufen zuerst`),
      tw: () => this.thNum('tw', 'TW', `Trendwendegefahr 0–100, hoch = mehr Warnzeichen im Aufwärtstrend · ${TW_PARTS.map((p) => `${p.label} ${p.max}`).join(' · ')} · ab ${TW.tired} erste Ermüdung, ab ${TW.raised} erhöht, ab ${TW.strong} stark · grau = kein Aufwärtstrend · gestrichelt = unter 80 % der Daten · Punkt = in 5 Tagen deutlich gestiegen · im Rückblick keine Vorhersagekraft über die ATRP hinaus`),
      crv: () => this.thNum('crv', 'CRV', 'Chance-Risiko-Verhältnis: Luft bis zum nächsten Widerstand ÷ Abstand zum Stopp (nächste Unterstützung, mindestens 1 ATR bzw. 2 %) · TV-Schluss · grün ab 2, rot unter 1 · ohne Widerstand darüber 3 ATR'),
      trend_age: () => this.thNum('trend_age', 'Dauer', 'Trenddauer in Tagen · gemessen aus der zwischengespeicherten TD-Historie, wenn vorhanden (dann fett) · sonst Tages-Aroon (max. 14 Tage) bzw. „≥…" als Untergrenze aus dem Performance-Fenster · sortierbar nach Tagen'),
      analyst_net: () => this.thNum('analyst_net', 'Ana', 'Analysten, letzte 30 Tage: Hoch- plus Abstufungen und Kurszieländerungen nach oben / unten \u00b7 sortiert nach dem Saldo \u00b7 erfasst für Augen-Titel und Tages-Movers ab dem Monitor-Lauf \u00b7 sonst leer'),
      tv_pt: () => this.thNum('tv_pt', 'PTØ%', 'Analysten-Konsensziel Ø (TradingView, sonst Yahoo) als Abstand zum Kurs (LS, sonst TV-Schluss) · grün = Ziel über dem Kurs, rot = darunter · Zielpreis im Tooltip · sortiert nach Potenzial'),
      tv_fair: () => this.thNum('tv_fair', 'Fair%', 'Fairer Kurs (Reverse-DCF, wie Fund.-Tab) als Abstand zum Kurs · grün = fairer Kurs über dem Kurs, rot = darunter · Kurs und Annahmen im Tooltip · sortiert nach Auf-/Abschlag'),
      tv_roic: () => this.thNum('tv_roic', 'ROIC', 'Return on Invested Capital (FY) \u00b7 Zell-T\u00f6nung: gr\u00fcn ab 10% (voll ab 25%), rot unter 0%'),
      tv_div: () => this.thNum('tv_div', 'Div%', 'Dividendenrendite \u00b7 Zell-T\u00f6nung gr\u00fcn ab Aussch\u00fcttung, voll ab 5% \u00b7 keine Dividende = keine T\u00f6nung'),
      tv_ebitda: () => this.thNum('tv_ebitda', 'EBITDA', 'EBITDA \u00b7 Zell-T\u00f6nung nach EBITDA-YoY-Wachstum (voll bei \u00b125%), rot bei negativem EBITDA'),
      mk_entry: () => this.thNum('mk_entry', 'Entry', 'Entry: manueller Entry-Preis aus dem Merkliste-Portfolio (EUR) \u00b7 Zuordnung \u00fcber Symbol \u00b7 leer wenn nicht im Portfolio', 'col-portfolio'),
      mk_pl: () => this.thNum('mk_pl', 'P/L', 'Gewinn/Verlust in Prozent: (LS-Kurs \u2212 Entry) / Entry \u00b7 braucht LS-Kurs + Entry', 'col-portfolio'),
      mk_pl_abs: () => this.thNum('mk_pl_abs', 'P/Labs', 'Gewinn/Verlust absolut in Anzeigew\u00e4hrung: (LS-Kurs \u2212 Entry) \u00d7 St\u00fcckzahl \u00b7 braucht zus\u00e4tzlich eine St\u00fcckzahl aus der Merkliste', 'col-portfolio'),
      };
      let prevGrp = null;
      for (const id of this.stdCols()) {
        const grp = COLUMN_BY_ID.get(id)?.group;
        const ex = !H[id] && viewColumn(id);
        const head = H[id] ? H[id]() : ex ? (ex.num ? this.thNum(ex.key, ex.label, ex.title) : this.th(ex.key, ex.label, `title="${ex.title}"`)) : '';
        cols += withGroupStart(head, prevGrp != null && grp !== prevGrp);
        if (this.cards && !this.liveCols && prevGrp === null) cols += this.thNum('card_signal', 'Signal', 'Wichtigstes frisches Chartsignal (höchstens 10 Handelstage): Ausbruch aus einer Formation, Wechsel der Trend-Ampel oder Kreuzung der SMA200 · grau = Formation im Aufbau · sortiert: frisch nach oben zuerst, nochmal tippen: frisch nach unten', 'cd-mid');   // Karten: Signal nach dem ersten Wert
        prevGrp = grp;
      }
      if (!this.cards) {
        cols += this.thNum('star', '\u2605', 'Im Portfolio (Benchmark-Marker)');
        cols += `<th class="num">Aktion</th>`;
      }
    } else {
      cols += VIEWS[this.viewMode].map((d) =>
        `<th class="${d.num ? 'num' : ''}${d.groupStart ? ' col-group-start' : ''}" aria-sort="${this.ariaSort(d.key)}" title="${d.title}">
          <button class="sort-btn" data-sort="${d.key}">${d.label} ${this.sortGlyph(d.key)}</button></th>`
      ).join('');
      cols += `<th class="num">Aktion</th>`;
      if (this.viewMode === 'meta' && (this.bucket === 'watch' || this.bucket === 'all')) {
        cols += this.thNum('watch', icons.eye, 'Watch-Label \u00b7 aktiv beobachtete Ticker (nur Watch-Bucket) \u00b7 antippen zum Umschalten');
        cols += `<th class="num"><button class="sort-btn dossier-run" data-action="runDossiers" title="Dossier (Google Doc) \u00b7 Icon pro Zeile: anlegen bzw. fertiges Doc \u00f6ffnen \u00b7 hier tippen: alle offenen Dossiers jetzt erstellen">Doc ${icons.refreshCw}</button></th>`;
      }
      cols += this.thNum('star', '\u2605', 'Im Portfolio (Benchmark-Marker)');
      cols += this.thNum('broker', '\u2713', 'Im Broker handelbar & Alert scharf');
      cols += this.thNum('tr_check', 'TR', 'Trade-Republic-Handelbarkeit (via Lang & Schwarz): \u2713 auf LS gelistet = sehr wahrscheinlich auf TR \u00b7 \u2717 nicht auf LS = nicht auf TR \u00b7 ? ungepr\u00fcft \u00b7 Klick \u00f6ffnet die LS-Seite \u00b7 Check-Button (Einkaufstasche) in der Subbar f\u00fcr ausgew\u00e4hlte Ticker');
    }

    // Karten ohne Live-Schalter: zweite Kopfzeile sortiert die feste Zeile der Karte.
    if (this.cards && !this.liveCols) {
      const keys = [['score_neu', 'Score'], ['substanz', 'Substanz'], ['mcap_usd', 'Größe'], ['tv_pt', 'Kursziel']], on = keys.find(([k]) => k === this.sort.column)?.[0];
      cols += `<th class="cd-h2" aria-sort="${on ? this.ariaSort(on) : 'none'}">${keys.map(([k, l]) => `<button class="sort-btn${k === on ? ' is-on' : ''}" data-sort="${k}">${l} ${this.sortGlyph(k)}</button>`).join('')}</th>`;
    }
    this.thead.innerHTML = `<tr>${cols}</tr>`;
    if (this.cards) {
      const tb = this.thead.closest('table');
      tb.style.setProperty('--cd-cols', cardWidths(this.stdCols(), !this.liveCols));
      tb.classList.toggle('is-four', this.liveCols && this.stdCols().length > 3);
      tb.classList.toggle('is-basis', !this.liveCols);   // ohne Live-Schalter: breite Kurslinie mit Trend
      this.thead.querySelectorAll('th:not(.cd-line--trend) .sort-btn[data-sort]').forEach((b) => { const l = !b.closest('.cd-h2') && CARD_LABEL[b.dataset.sort]; if (l) b.firstChild.nodeValue = `${l} `; });
    }
    this.thead.querySelector('[data-action="runDossiers"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('runDossiers', null); });
    this.thead.querySelectorAll('.sort-btn[data-sort]').forEach((btn) => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.setSort(btn.dataset.sort); });
    });
    // Filterbare Spalten: Hinweis im Tooltip, Marke bei aktivem Filter.
    this.thead.querySelectorAll('.sort-btn[data-sort]').forEach((btn) => {
      const key = columnFilterOf(btn.dataset.sort);
      if (!key) return;
      const th = btn.closest('th');
      th.classList.add('colf-cell');
      th.classList.toggle('is-filtered', !!this.filters[key]?.length);
      th.title = `${th.title} · lange drücken: filtern`;
    });
    if (this.cards) this.thead.closest('table').classList.remove('candidate-table--fixed'); else this.initColumnResizers();
    this.bindSelectAll();
  }

  // ── Column resizing (drag on header edge, persisted per view) ──────────────

  loadColWidths() {
    try { return JSON.parse(localStorage.getItem(COL_WIDTH_KEY) ?? '{}'); }
    catch { return {}; }
  }

  saveColWidths(widths, sig) {
    const all = this.loadColWidths();
    all[this.viewMode] = { sig, widths };
    setItemSafe(COL_WIDTH_KEY, JSON.stringify(all));
  }

  clearColWidths(ths) {
    const all = this.loadColWidths();
    delete all[this.viewMode];
    setItemSafe(COL_WIDTH_KEY, JSON.stringify(all));
    ths.forEach((th) => { th.style.width = ''; });
    this.table.classList.remove('candidate-table--fixed');
  }

  // Stable identity of the current column set: widths saved for an older
  // column layout must not be applied by index to a shifted layout.
  // Die Portfolio-Spalten (Entry/P/L/P/Labs) sind nur unter dem ★-Filter
  // sichtbar — das sind ZWEI Layouts mit gleicher th-Liste. Ohne den Präfix
  // landen die Breiten des schmalen Layouts auf dem breiten: die drei Spalten
  // stehen dort mit 0px in der Map, bekommen bei `table-layout:fixed` keine
  // Breite mehr und bleiben unsichtbar, obwohl der Filter sie einblendet.
  colSignature(ths) {
    const pf = this.table?.classList.contains('show-portfolio-cols') ? 'pf' : 'nopf';
    return [pf, ...ths.map((th) => th.querySelector('.sort-btn')?.dataset.sort ?? th.textContent.trim())].join('|');
  }

  // Freeze every column at its current rendered width so adjusting one
  // column doesn't reflow the others (requires table-layout: fixed).
  // Ausgeblendete Spalten (offsetWidth 0) bleiben aussen vor — eine
  // gespeicherte 0 würde die Spalte dauerhaft zuklappen.
  freezeColWidths(ths) {
    const widths = {};
    ths.forEach((th, i) => {
      if (!th.offsetWidth) return;
      widths[i] = th.offsetWidth;
      th.style.width = `${th.offsetWidth}px`;
    });
    this.table.classList.add('candidate-table--fixed');
    return widths;
  }

  initColumnResizers() {
    this.table = this.table ?? this.thead.closest('table');
    const ths = [...this.thead.querySelectorAll('th')];
    const sig = this.colSignature(ths);

    // Re-apply saved widths only when they belong to exactly this column set
    const entry = this.loadColWidths()[this.viewMode];
    const saved = entry?.sig === sig ? entry.widths : null;
    if (saved && Object.keys(saved).length === ths.length) {
      ths.forEach((th, i) => { if (saved[i]) th.style.width = `${saved[i]}px`; });
      this.table.classList.add('candidate-table--fixed');
    } else {
      ths.forEach((th) => { th.style.width = ''; });
      this.table.classList.remove('candidate-table--fixed');
    }

    ths.forEach((th, i) => {
      const grip = document.createElement('span');
      grip.className = 'col-resizer';
      grip.title = 'Ziehen: Spaltenbreite · Doppelklick: alle Breiten zurücksetzen';
      grip.addEventListener('click', (e) => e.stopPropagation());
      grip.addEventListener('dblclick', (e) => { e.stopPropagation(); this.clearColWidths(ths); });
      grip.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const entryNow = this.loadColWidths()[this.viewMode];
        let widths = (entryNow?.sig === sig && this.table.classList.contains('candidate-table--fixed'))
          ? { ...entryNow.widths }
          : this.freezeColWidths(ths);
        const startX = e.clientX;
        const startW = th.offsetWidth;
        grip.setPointerCapture(e.pointerId);
        const onMove = (ev) => {
          const w = Math.max(36, startW + (ev.clientX - startX));
          th.style.width = `${w}px`;
          widths[i] = w;
        };
        const onUp = () => {
          grip.removeEventListener('pointermove', onMove);
          grip.removeEventListener('pointerup', onUp);
          this.saveColWidths(widths, sig);
        };
        grip.addEventListener('pointermove', onMove);
        grip.addEventListener('pointerup', onUp);
      });
      th.appendChild(grip);
    });
  }

  /* Nachgeladene Zusatzdaten (Merkliste, LS-Historie, Analysten …) treffen kurz
     nacheinander ein: gesammelt einmal neu zeichnen statt je Quelle. */
  renderRowsSoon(ms = 120) {
    clearTimeout(this._rrSoon);
    this._rrSoon = setTimeout(() => { this._rrSoon = 0; this.renderRows(); }, ms);
  }

  /* Mehrere Zustandswechsel (Daten, Bucket, Sektor …) in EINER Zeichnung: innerhalb
     von batch() merkt sich renderRows() nur, dass gezeichnet werden muss. */
  batch(fn) {
    this._hold = (this._hold ?? 0) + 1;
    try { return fn(); }
    finally {
      if (--this._hold === 0 && this._dirty) { this._dirty = false; this.renderRows(); }
    }
  }

  /** Zahl der gezeigten Titel links neben der Suche (Topbar). */
  renderCount(n) {
    const el = (this.countEl ??= document.getElementById('list-count'));
    if (!el) return;
    el.firstElementChild.textContent = n;
    el.title = `${n} Titel in der Tabelle`;
  }

  /** Zeile eines Titels sichtbar machen (nach dem Schließen des Detail-Sheets). Steht sie schon frei zwischen
   *  Kopfzeile und unterem Rand, bewegt sich nichts. Fehlt sie noch (Häppchen), holt es die laufende Zeichnung nach. */
  revealRow(id) {
    this._reveal = null;
    const scroller = this.thead.closest('.content');
    if (!id || !scroller) return;
    const tr = this.tbody.querySelector(`tr[data-id="${CSS.escape(id)}"]`);
    if (!tr) {
      const n = this.getFiltered();
      if (this.tbody.rows.length < n.length && n.some((c) => c.id === id)) this._reveal = id;
      return;
    }
    const box = scroller.getBoundingClientRect(), r = tr.getBoundingClientRect();
    const top = (this.thead.querySelector('th') ?? scroller).getBoundingClientRect().bottom;   // sticky sind die th, nicht thead
    const bottom = this.bulkBar.classList.contains('is-open') ? this.bulkBar.getBoundingClientRect().top : box.bottom;
    if (r.top >= top && r.bottom <= bottom) return;
    scroller.scrollTop += r.top - top - (bottom - top - r.height) / 2;
  }

  renderRows() {
    if (this._hold) { this._dirty = true; return; }
    if (this._rrSoon) { clearTimeout(this._rrSoon); this._rrSoon = 0; }
    const token = (this._renderToken = (this._renderToken ?? 0) + 1);
    // Show the Einstand/P/L columns only in Standard view with the ★ filter on.
    // Beim Umschalten ändert sich das Spalten-Layout (12 ↔ 15 sichtbare
    // Spalten) — der Header muss neu, sonst behält eine eingefrorene
    // `table-layout:fixed`-Breitenverteilung die neuen Spalten auf 0px.
    const showPortfolio = this.viewMode === 'standard' && this.filters.broker === 'star';
    this.table = this.table ?? this.thead.closest('table');
    this.table?.classList.toggle('show-portfolio-cols', showPortfolio);
    if (this.portfolioColsOn !== showPortfolio) {
      this.portfolioColsOn = showPortfolio;
      this.renderThead();
    }
    const rows = this.getSorted(this.getFiltered());
    this.renderCount(rows.length);
    /* Gescrollt wird #content, nicht das Fenster. Zeigt die Liste denselben Ausschnitt wie zuvor (nur Daten
       nachgeladen), bleibt die Stelle stehen; bei neuem Bucket, Filter oder neuer Sortierung nicht. */
    const scroller = this.table?.closest('.content');
    const viewKey = JSON.stringify([this.bucket, this.viewMode, this.cards, this.sort, this.filters, this.showSelectedOnly, this.pinIds ? [...this.pinIds] : null]);
    const keepY = viewKey === this._viewKey ? scroller?.scrollTop ?? 0 : 0;
    this._viewKey = viewKey;
    this.tbody.innerHTML = '';

    if (rows.length === 0) {
      this.emptyState.style.display = 'block';
      this.emptyState.className = 'empty-state';
      this.emptyState.innerHTML = '<p>Keine Kandidaten gefunden.</p>';
      this.renderBulkBar();
      return;
    }
    this.emptyState.style.display = 'none';

    const stdIds = this.viewMode === 'standard' ? this.stdCols() : [];
    const stdBreaks = stdIds.map((id, i) => i > 0 && COLUMN_BY_ID.get(id)?.group !== COLUMN_BY_ID.get(stdIds[i - 1])?.group);
    const buildRow = (c) => {
      const tv    = c.tv_data;
      const links = c.links ?? {};
      const isSelected = this.selected.has(c.id);

      const symHtml = `<div class="sym-cell">
        <div class="sym-cell__top">
          <span class="sym-strong">${c.symbol}</span>
          ${c.daily_pick ? `<span class="pick-badge" title="Tagessieger ${DATE_DM_SHORT.format(new Date(`${c.daily_pick.day}T12:00:00`))} · Platz ${c.daily_pick.rank ?? '–'}" aria-label="Tagessieger">${icons.trophy}</span>` : ''}
        </div>
        <div class="sym-cell__sub">
          <span class="exch-tag exch-tag--sub">${c.exchange}</span>
        </div>
      </div>`;

      const isEtfRow = instrumentType(c) === 'etf';
      const alertCount = Array.isArray(c.alerts) ? c.alerts.filter((a) => a && a.enabled !== false).length : 0;
      const trigSet = alertCount > 0;
      // Nachkauf-Kalkulator: nur für Portfolio-Ticker (★) in der Standard-Ansicht.
      // Sitzt in der Aktion-Zelle statt im Portfolio-Block, damit er auch ohne
      // aktiven ★-Filter erreichbar bleibt.
      const canCalc = this.viewMode === 'standard' && c.in_portfolio;
      // Promote/Dismiss bewusst NICHT pro Zeile: in der Tabelle wird gescannt,
      // entschieden wird im Detail-Sheet (Promoten/Ablehnen) oder über die
      // Bulk-Leiste für eine Auswahl. Spart zwei Icons pro Zeile.
      const actionTd = `<td class="num"><div class="row-actions">
        ${canCalc ? `<button class="act-btn act-btn--calc" data-action="openNachkauf" title="Nachkauf-Kalkulator" aria-label="Nachkauf-Kalkulator">${icons.calculator}</button>` : ''}
        <button class="act-btn act-btn--trigger${trigSet ? ' is-active' : ''}" data-action="openTrigger" title="${trigSet ? `Alerts bearbeiten (${alertCount} aktiv)` : 'Alert hinzufügen'}"${this.cards ? ` aria-label="${trigSet ? `Alarme bearbeiten, ${alertCount} aktiv` : 'Alarm hinzufügen'}"` : ''}>${this.cards ? `${trigSet ? icons.bell : icons.bellPlus}${trigSet ? `<sup>${alertCount}</sup>` : ''}` : trigSet ? alertCount : '+'}</button>
      </div></td>`;

      const starTd = `<td class="num"><button class="act-btn act-btn--star${c.in_portfolio ? ' is-active' : ''}" data-action="toggleStar" title="${c.in_portfolio ? 'Portfolio-Marker entfernen' : 'Als Portfolio-Ticker markieren'}">${c.in_portfolio ? icons.starFilled : icons.starEmpty}</button></td>`;

      const brokerTd = `<td class="num"><button class="act-btn act-btn--broker${c.broker_armed ? ' is-active' : ''}" data-action="toggleBroker" title="${c.broker_armed ? 'Broker-Marker entfernen' : 'Im Broker handelbar & Alert scharf'}">${icons.check}</button></td>`;

      const watchTd = `<td class="num"><button class="act-btn act-btn--watch${c.watch_flag ? ' is-active' : ''}" data-action="toggleWatch" title="${c.watch_flag ? 'Watch-Label entfernen' : 'Als aktiv beobachtet markieren'}">${icons.eye}</button></td>`;

      const trCheckTd = `<td class="num">${renderTrCheck(c)}</td>`;

      // Dossier-Spalte (Meta-Ansicht, Watch-Bucket): Anlegen · Aktualisieren · Link.
      const dos = c.dossier ?? {};
      const dosBusy = dos.status === 'queued' || dos.status === 'running';
      const dosTitle = dosBusy ? 'Dossier wird erstellt \u2026'
        : dos.status === 'error' ? `Dossier fehlgeschlagen: ${dos.error ?? 'unbekannt'} \u00b7 antippen f\u00fcr neuen Versuch`
        : c.dossier_flag ? 'Dossier angelegt' : 'Dossier anlegen (Google Doc)';
      // Fertig + Link: das Dokument-Icon IST der Link aufs Doc. Sonst Haken zum Anlegen.
      const dossierMain = (dos.status === 'done' && dos.url)
        ? `<a class="act-btn act-btn--dossier is-active" href="${dos.url}" target="_blank" rel="noopener" title="Dossier \u00f6ffnen" aria-label="Dossier \u00f6ffnen">${icons.fileText}</a>`
        : `<button class="act-btn act-btn--dossier${c.dossier_flag ? ' is-active' : ''}${dosBusy ? ' is-busy' : ''}${dos.status === 'error' ? ' is-error' : ''}" data-action="toggleDossier" title="${dosTitle}" aria-label="${dosTitle}">${icons.fileText}</button>`;
      const dossierTd = `<td class="num"><div class="row-actions">
        ${dossierMain}
        <button class="act-btn act-btn--dossier${c.dossier_update ? ' is-active is-busy' : ''}" data-action="updateDossier" title="${dos.doc_id ? 'Dossier aktualisieren' : 'Erst anlegen, dann aktualisieren'}" aria-label="Dossier aktualisieren"${dos.doc_id ? '' : ' disabled'}>${icons.refreshCw}</button>
      </div></td>`;

      let dataCols;
      const archived = this.bucket === 'archive' || c._bucket === 'archive';
      if (this.viewMode === 'standard') {
        // Reihenfolge kommt wie im Kopf aus stdCols() (Spalten-Editor); Trenner an jedem Gruppenwechsel.
        const C = {
          name: () => `<td class="col-name-fit">${nameCell(c)}</td>`,
          isin_cc: () => `<td class="col-flag colf-cell">${flagHtml(c.isin, { code: true }) || '<span class="muted-dash">—</span>'}</td>`,
          ls_price: () => `<td class="num">${lsPriceCell(c)}</td>`,
          ls_chg: () => `<td class="num">${lsChgCell(c)}</td>`,
          dyn: () => `<td>${dynCell(c)}</td>`,
          atrp: () => `<td class="num">${atrpCellHTML(c, fmtNum)}</td>`,
          tv_chg1d: () => heatPctTd(tv?.change_1d),
          tv_perfw: () => heatPctTd(tv?.perf_w),
          tv_growth6m: () => heatPctTd(monthlyGrowthRate(tv?.perf_6m, 6)),
          sec_corr: () => `<td class="num">${SECCORR_COL.fmt(c)}</td>`,
          range52: () => `<td class="num">${render52wRange(tv)}</td>`,
          ath_dist: () => `<td class="num">${ATH_COL.fmt(c)}</td>`,
          range_sup: () => `<td class="num rg-s">${rangeLevelCell(c, 'sup', archived)}</td>`,
          range_pos: () => `<td class="rg-b">${rangeBarCell(c)}</td>`,
          range_res: () => `<td class="rg-r">${rangeLevelCell(c, 'res', archived)}</td>`,
          tv_overall_score: () => `<td class="num">${renderOverallScore(liveOverallScore(tv))}</td>`,
          score_neu: () => `<td class="num">${newScoreCell(c, 'score')}</td>`,
          substanz: () => `<td class="num">${newScoreCell(c, 'sub')}</td>`,
          odds_up: () => oddsTd(c, 'up'),
          odds_down: () => oddsTd(c, 'down'),
          bias: () => `<td class="num">${renderBias(c)}</td>`,
          sma200_trend: () => `<td class="num">${renderSma200Trend(c)}</td>`,
          s200_dist: () => `<td class="num">${S200D_COL.fmt(c)}</td>`,
          setup_mix: () => `<td class="num colf-cell">${setupMixCell(c)}</td>`,
          formation: () => `<td class="num colf-cell">${formationCell(c)}</td>`,
          q_entry: () => qEntryTd(c),
          tw: () => twTd(c),
          trend_light: () => `<td class="num tl-td">${trendLightCell(c)}</td>`,
          trade_rule: () => `<td class="num rl-td">${ruleCell(c)}</td>`,
          trend200: () => `<td class="num">${trend200Cell(c)}</td>`,
          sma20_slope: () => `<td class="num">${sma20Cell(c)}</td>`,
          crv: () => `<td class="num">${crvCell(c)}</td>`,
          trend_age: () => `<td class="num">${renderTrendAge(c)}</td>`,
          analyst_net: () => `<td class="num">${analystNetCell(c)}</td>`,
          tv_pt: () => ptPctTd(c),
          tv_fair: () => fairPctTd(c),
          tv_roic: () => `<td class="num"${roicTint(tv)}>${roicCell(c)}</td>`,
          tv_div: () => `<td class="num"${divTint(tv)}>${divCell(c)}</td>`,
          tv_ebitda: () => `<td class="num"${ebitdaTint(tv)}>${ebitdaCell(c)}</td>`,
          mk_entry: () => `<td class="num col-portfolio">${renderMkEntry(c)}</td>`,
          mk_pl: () => `<td class="num col-portfolio">${renderPL(c)}</td>`,
          mk_pl_abs: () => `<td class="num col-portfolio">${renderPLabs(c)}</td>`,
        };
        const extraTd = (id) => {
          const d = viewColumn(id);
          if (!d) return '<td></td>';
          const heat = HEAT_KEYS.has(d.key) ? heatStyle(sortValue(c, d.key)) : '';
          return `<td class="${d.num ? 'num' : ''}"${heat}>${d.fmt(c)}</td>`;
        };
        if (this.cards) {
          const news = this.cardNews.get(c.id), open = this.cardOpen === c.id, sig = signalsOf(c), cc = seatOf(c), size = capText(c), s200 = smaDistPct(c, tv?.sma200);
          const cellOf = (id) => {
            const f = CARD_PCT[id];
            if (GFX[id]) return `<td class="num cd-v cd-gfx">${GFX[id](c)}</td>`;
            if (f) return `<td class="num cd-v"><span class="${posNegClass(tv?.[f])}">${cdPct(tv?.[f])}</span></td>`;
            if (id === 'ls_price' && c.ls_quote?.price != null) return cardLsCell(c, 'price');
            if (id === 'ls_chg' && c.ls_quote?.change_pct != null) return cardLsCell(c, 'chg');
            if (id === 'tv_rsi') return `<td class="num cd-v cd-v--mid">${rsiTile(tv?.rsi)}</td>`;
            if (id === 'substanz') return `<td class="num cd-v cd-v--mid">${sizeRing(c)}</td>`;
            if (id === 'score_neu') return `<td class="num cd-v cd-v--mid">${scoreRing(c)}</td>`;
            if (id === 's200_dist') return `<td class="num cd-v"><span class="${posNegClass(s200)}">${cdPct(s200)}</span></td>`;
            if (id === 'atrp') return `<td class="num cd-v">${cdPct(tv?.atrp, false)}</td>`;   // ohne Balken, der passt nicht
            if (id === 'tv_earnings') return `<td class="num cd-v">${tv?.earnings_next_date ? dm(tv.earnings_next_date * 1000) : '—'}</td>`;
            return (C[id] ? C[id]() : extraTd(id)).replace(/^\s*<td(?: class="([^"]*)")?/, (_, k) => `<td class="${k ?? ''} cd-v cd-v--${id}"`);
          };
          const basis = !this.liveCols, ring = basis || stdIds.includes('substanz');   // Börsenwert steht in der festen Zeile bzw. im Ring
          const S = basis || open ? cardSignal(c) : null, target = ptUpsidePct(c), ns = newScores(c);
          const facts = basis ? '' : [ring && size && `Börsenwert ${size}`, target != null && `Kursziel ${signed(target)} %`, s200 != null && !stdIds.includes('s200_dist') && `Abstand SMA200 ${signed(s200)} %`].filter(Boolean).join(' · ');
          const ipo = ipoText(c), infos = [about(c), ring ? null : size].filter(Boolean).map(esc).join(' · ');   // Firmenzeile: Name, Rakete mit Monat des Börsengangs – Text
          const inBusy = open && this._newsBusy === c.id;
          const rows = open && !basis ? [['Signal', S ? `${S.text}${S.dir ? `, ${S.ago ? agoText(S.ago) : 'am letzten Handelstag'}` : ''}` : 'keines seit 10 Handelstagen'],
            S?.goal != null && ['Ziel', `${signed(S.goal)} % (Formation${S.hit ? ', schon erreicht' : ''})`]].filter((r) => r && r[1]) : [];
          const lv = (r) => (r.total == null ? '<b>—</b>' : `<b class="fx-${r.total >= SCORE_NEU.strong ? 'strong' : r.total >= SCORE_NEU.weak ? 'mid' : 'weak'}">${r.total}</b>`);
          const fix = basis ? `<td class="cd-fix"><span>Score ${lv(ns.score)}${scoreWarn(ns.score, ns.sub) ? '<i title="Starker Score bei sehr schwacher Substanz"></i>' : ''}</span><span>Substanz ${lv(ns.sub)}</span><span>${size ? size.replace(/^([\d.,]+)/, '<b>$1</b>') : '<b>—</b>'}</span><span>Ziel ${target == null ? '<b>—</b>' : `<b>${signed(target)}</b> %`}</span></td>` : '';
          const strip = basis && S?.dir ? `<td class="cd-strip cd-strip--${S.dir > 0 ? 'up' : 'down'}"><span>${S.dir > 0 ? '▲' : '▼'} ${esc(S.text)}</span><span>${agoText(S.ago)}</span></td>` : '';
          const cells = stdIds.map((id, i) => cellOf(id) + (basis && !i ? `<td class="cd-mid">${tv ? `<button type="button" class="sg-btn" data-gl="${formationMarks(c) ? `form_${formationMarks(c).key}` : 'kegel'}" aria-pressed="${open && !!this.scenOn}" aria-label="Szenarien und Kegel ${open && this.scenOn ? 'ausblenden' : 'zeigen'}">${S ? signalTile(S) : CONE_TILE}</button>` : signalTile(S)}</td>` : '')).join('');   // Signal nach dem ersten Wert, wie im Kopf
          const inWatch = this.bucket === 'watch' || c._bucket === 'watch';
          const links = this.getLinks && { btn: `<button type="button" class="cd-go cd-links${this.linksOpen ? ' is-active' : ''}" aria-expanded="${!!this.linksOpen}" title="Externe Seiten und KI-Chats" aria-label="Externe Seiten und KI-Chats">${icons.externalLink}</button>`, bar: `<div class="detail-toolbar cd-linkbar"${this.linksOpen ? '' : ' hidden'}>${this.getLinks(c, 'card-prompt')}</div>` };   // Knopf rechts neben dem Banner, Leiste direkt darunter
          const more = open ? `<div class="cd-more">${this.cardChartFor(c)}${cardInfo(c, this.cardWhy.get(c.id), inBusy, links, isEtfCard(c) ? null : { open: !!this.moreOpen, busy: this._profBusy === c.id }, `${rows.length ? `<dl class="cd-dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
              ${news ? `<p class="um-why">${icons.newspaper}<span>${news.url ? `<a href="${esc(news.url)}" target="_blank" rel="noopener">${esc(news.de ?? news.title)}</a>` : esc(news.de ?? news.title)} <small>${dm(news.date)}</small></span></p>` : ''}
              ${facts ? `<p class="cd-none">${esc(facts)}</p>` : ''}`)}
              <div class="cd-acts">${starTd.replace(/^<td[^>]*>|<\/td>$/g, '')}${inWatch ? watchTd.replace(/^<td[^>]*>|<\/td>$/g, '') : ''}${actionTd.replace(/^<td[^>]*>|<\/td>$/g, '')}<button type="button" class="btn btn-sm btn-secondary cd-detail">Details${icons.chevronRight}</button></div></div>` : '';
          dataCols = `${cells}${fix}${strip}<td class="cd-firm"><div class="cd-body"><span class="um-firm"><b>${esc(c.name && c.name !== c.symbol ? c.name : c.symbol)}</b><span>${ipo ? ` <span class="cd-ipo" title="Börsengang ${ipo}">${icons.rocket}${ipo}</span>` : ''}${infos ? ` – ${infos}` : ''}</span></span>
            ${!basis && sig.length ? `<span class="um-why">${icons.activity}<span>${esc(sig.join(' · '))}</span></span>` : ''}</div>
            <button type="button" class="cd-exp${open ? ' is-open' : ''}" aria-expanded="${open}" aria-label="${open ? 'Weniger' : 'Mehr'} zu ${esc(c.symbol)}">${icons.chevronDown}</button>${more}</td>`;
        } else dataCols = stdIds.map((id, i) => withGroupStart(C[id] ? C[id]() : extraTd(id), stdBreaks[i])).join('') +
          starTd + actionTd;
      } else {
        // Watch + Archiv: Archiv-Zeilen haben kein Watch-Label/Dossier → leere Zellen halten die Spalten.
        const watchCol = this.viewMode !== 'meta' ? ''
          : this.bucket === 'watch' || (this.bucket === 'all' && c._bucket === 'watch') ? watchTd + dossierTd
          : this.bucket === 'all' ? '<td class="num"></td><td class="num"></td>' : '';
        dataCols = VIEWS[this.viewMode].map((d) => {
          const heat = HEAT_KEYS.has(d.key) ? heatStyle(sortValue(c, d.key)) : '';
          return `<td class="${d.num ? 'num' : ''}${d.groupStart ? ' col-group-start' : ''}${columnFilterOf(d.key) ? ' colf-cell' : ''}"${heat}>${d.fmt(c)}</td>`;
        }).join('') + actionTd + watchCol + starTd + brokerTd + trCheckTd;
      }

      const tr = document.createElement('tr');
      const dupBucket = this.dupMap?.get(dupKey(c));
      // row-etf: ETF-Zeilen bekommen eine eigene, schwächere Flächentönung —
      // beim Scannen der Tabelle sieht man so sofort, welche Zeilen Körbe sind,
      // ohne das Label lesen zu müssen. Welcher Marker bei mehreren gewinnt,
      // entscheidet die Reihenfolge der CSS-Regeln (row-etf steht dort vor
      // is-selected/row-dup), nicht die Reihenfolge hier im String.
      const seen = seenState(c);
      // Bucket-Farbe im linken Streifen (seit 06.12.2026, ersetzt die W/A-Labels): erst nach dem ersten Öffnen,
      // Watchlist hellblau, Archiv grau. Auge/Stern gewinnen (CSS-Reihenfolge).
      const rowBucket = c._bucket ?? this.bucket;
      const bktCls = seen === 'never' ? '' : rowBucket === 'watch' ? ' row-bw' : rowBucket === 'archive' ? ' row-ba' : '';
      tr.className = `candidate-row state-${c.workspace_state}${isEtfRow ? ' row-etf' : ''}${seen === 'never' ? ' row-unseen' : seen === 'stale' ? ' row-stale' : ''}${bktCls}${colorTagOf(c) ? ' row-ct' : ''}${c.in_portfolio ? ' row-star' : ''}${c.watch_flag ? ' row-eye' : ''}${isSelected ? ' is-selected' : ''}${dupBucket ? ' row-dup' : ''}`;
      if (dupBucket) tr.title = `Bereits in ${dupBucket}`;
      tr.dataset.id = c.id;
      tr.setAttribute('tabindex', '0');
      const ct = colorTagOf(c);
      if (ct) tr.style.setProperty('--ct', ct.color);
      tr.setAttribute('role', 'button');
      tr.setAttribute('aria-label', `${c.symbol} ${c.name}, ${STATE_LABELS[c.workspace_state] ?? ''}`);
      if (this.cards && dataCols.includes('data-roll')) this.rollCards();
      const seat = this.cards ? seatOf(c) : null;
      tr.innerHTML = this.cards ? `
        <td class="col-check"><label class="cd-flag" title="${esc([countryName(seat), 'antippen zum Auswählen'].filter(Boolean).join(' · '))}"><input type="checkbox" class="row-check" ${isSelected ? 'checked' : ''} aria-label="${c.symbol} auswählen">${flagImg(seat) || '<i class="cd-noflag"></i>'}<span class="cd-tick">${CHECK}</span></label></td>
        <td class="col-anchor"><span class="cd-sym${c.symbol.length + (c.daily_pick ? 2 : 0) > 4 ? ' is-long' : ''}"><b>${c.symbol}</b>${c.daily_pick ? `<span class="pick-badge" aria-label="Tagessieger">${icons.trophy}</span>` : ''}${alertBell(c, trigSet ? alertCount : 0, archived)}</span></td>
        ${this.liveCols ? '' : `<td class="cd-line">${trendArrow(c)}${trendSpark(c)}</td>`}
        ${dataCols}` : `
        <td class="col-check"><input type="checkbox" class="row-check" ${isSelected ? 'checked' : ''} aria-label="${c.symbol} auswählen"></td>
        <td class="col-anchor">${symHtml}</td>
        ${dataCols}`;

      // Row click → open detail. closest() (not tagName) so taps on children of
      // buttons/links (SVGs, score spans, .cell-tip popover triggers) never
      // open the detail sheet.
      // Karten: Antippen klappt auf und zu, das Detail-Sheet öffnet nur der Knopf „Details“ (David, 30.12.2026).
      if (this.cards) tr.addEventListener('click', (e) => {
        if (e.target.closest('input, label, button, a, .cd-more')) return;
        if (this._longPressed) { this._longPressed = false; return; }
        this.toggleCard(c);
      });
      tr.querySelector('.ci-fold')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = e.currentTarget, body = btn.nextElementSibling, on = this.moreOpen = body.hidden, box = this.thead.closest('.content');
        body.hidden = !on; btn.setAttribute('aria-expanded', on);
        if (on && box) {   // Inhalt ins Bild, der Knopf selbst bleibt sichtbar
          const b = box.getBoundingClientRect(), head = getComputedStyle(this.thead).position === 'sticky' ? this.thead.offsetHeight : 0;
          const by = Math.min(tr.getBoundingClientRect().bottom - b.bottom + 4, btn.getBoundingClientRect().top - b.top - head - 8);
          if (by > 0) { box.dispatchEvent(new Event('discovery:hold')); box.scrollTop += by; }
        }
        if (on && !c.company_profile && this._profBusy !== c.id && this.onAction) {   // Webseite steht im Firmenprofil
          this._profBusy = c.id; this.redrawRow(c.id, false);
          Promise.resolve(this.onAction('loadProfile', c)).catch(() => {}).finally(() => { if (this._profBusy === c.id) this._profBusy = null; if (this.cardOpen === c.id) this.redrawRow(c.id, false); });
        }
      });
      tr.querySelector('.cd-links')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = e.currentTarget, bar = tr.querySelector('.cd-linkbar'), on = this.linksOpen = bar.hidden, box = this.thead.closest('.content');
        bar.hidden = !on; btn.classList.toggle('is-active', on); btn.setAttribute('aria-expanded', on);
        const under = on && box ? bar.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 4 : 0;
        if (under > 0) { box.dispatchEvent(new Event('discovery:hold')); box.scrollTop += under; }   // aufgeklappte Leiste ins Bild
      });
      tr.querySelector('#card-prompt')?.addEventListener('click', (e) => { e.stopPropagation(); this.onAction?.('openPrompts', c); });
      tr.querySelector('.cd-detail')?.addEventListener('click', (e) => { e.stopPropagation(); this.onSelect?.(c); });
      tr.addEventListener('pointerup', (e) => {
        if (this.cards || e.target.closest('input, label, button, a, .tr-check')) return;
        if (this._longPressed) { this._longPressed = false; return; }
        // Seit 06.12.2026: die Spalte entscheidet, welcher Reiter im Detail-Sheet aufgeht
        // (Sup · Range · Res → großer Chart mit Levels und Alerts).
        this.onSelect?.(c, this.detailTargetFor(e.target));
      });
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { if (this.cards && e.target !== tr) return; e.preventDefault(); if (this.cards) this.toggleCard(c); else this.onSelect?.(c); }
      });

      // Farbmarkierung: lange auf die Symbolzelle drücken (Handy) bzw. Rechtsklick (Desktop).
      const anchorTd = tr.querySelector('td.col-anchor');
      if (anchorTd) {
        let lpTimer = null, lpX = 0, lpY = 0;
        const clearLp = () => { clearTimeout(lpTimer); lpTimer = null; };
        anchorTd.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          lpX = e.clientX; lpY = e.clientY;
          clearLp();
          lpTimer = setTimeout(() => {
            lpTimer = null;
            this._longPressed = true;
            setTimeout(() => { this._longPressed = false; }, 900);
            navigator.vibrate?.(15);
            this.onAction?.('colorTag', c, { anchor: anchorTd });
          }, 500);
        });
        anchorTd.addEventListener('pointermove', (e) => { if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 8) clearLp(); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => anchorTd.addEventListener(t, clearLp));
        anchorTd.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (this._longPressed) return;   // Handy: Long-Press hat das Fenster schon geöffnet
          this.onAction?.('colorTag', c, { anchor: anchorTd });
        });
      }

      if (this.cards && this.cardOpen === c.id && this._cc) bindCardChart(tr.querySelector('.cc'), { ...this._cc, onWin: (win) => { this.cardWin = win; } });
      tr.querySelector('.cc-head')?.addEventListener('click', (e) => {   // Umschalter Kurs | %, am Kopf gelauscht, weil ihn das Ziehen neu zeichnet
        if (!e.target.closest('[data-unit], [data-fog]')) return;
        e.stopPropagation();
        if (this.chartSwitch(e)) this.redrawRow(c.id, false);
      });
      tr.querySelector('.cc-open')?.addEventListener('click', (e) => { e.stopPropagation(); this.onSelect?.(c, { chart: true, back: true }); });
      tr.querySelector('.sg-btn')?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleScen(c); });
      tr.querySelectorAll('.fs-info, .dg').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); askGlossary(b.dataset.gl); }));
      tr.querySelectorAll('.ci-go').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.onSelect?.(c, { tab: b.dataset.tab }); }));
      tr.querySelector('.cd-exp')?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleCard(c); });

      // Checkbox
      tr.querySelector('.row-check').addEventListener('change', (e) => {
        if (e.target.checked) this.selected.add(c.id);
        else this.selected.delete(c.id);
        tr.classList.toggle('is-selected', e.target.checked);
        this.renderBulkBar();
        this.syncSelectAll();
      });

      // Star / Broker / Watch (Promote+Dismiss liegen im Detail-Sheet + Bulk-Leiste)
      tr.querySelector('[data-action="toggleStar"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('toggleStar', c); });
      tr.querySelector('[data-action="toggleBroker"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('toggleBroker', c); });
      tr.querySelector('[data-action="toggleWatch"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('toggleWatch', c); });
      tr.querySelector('[data-action="toggleDossier"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('toggleDossier', c); });
      tr.querySelector('[data-action="updateDossier"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); if (!e.currentTarget.disabled) this.onAction?.('updateDossier', c); });
      tr.querySelectorAll('[data-action="openTrigger"]').forEach((el) => el.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('openTrigger', c); }));
      tr.querySelector('[data-action="openNachkauf"]')?.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onAction?.('openNachkauf', c); });

      // TR cell: click copies the ISIN (fallback symbol) to the clipboard so
      // it can be pasted into the Trade Republic app search.
      const trCell = tr.querySelector('.tr-check');
      if (trCell) {
        const copyIsin = (e) => {
          e.stopPropagation();
          const val = trCell.dataset.copy;
          if (!val) return;
          if (navigator.clipboard) navigator.clipboard.writeText(val).catch(() => {});
          this.onAction?.('isinCopied', c, { value: val });
        };
        trCell.addEventListener('pointerup', (e) => e.stopPropagation());
        trCell.addEventListener('click', copyIsin);
        trCell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') copyIsin(e); });
      }

      // User price inputs (Mein Entry / Mein Ziel in the Preis view)
      tr.querySelectorAll('.price-input').forEach((inp) => {
        inp.addEventListener('pointerup', (e) => e.stopPropagation());
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
        inp.addEventListener('change', () => {
          // Input is shown in the display currency → convert back to native for storage.
          let value = inp.value === '' ? null : Number(inp.value);
          if (Number.isFinite(value)) value = Math.round((value / convFactor(c)) * 100) / 100;
          this.onAction?.('setUserPrice', c, { field: inp.dataset.field, value: Number.isFinite(value) ? value : null });
        });
      });

      return tr;
    };
    this._buildRow = buildRow;

    /* Erst die sichtbaren Zeilen, den Rest in Häppchen danach: die Liste steht sofort,
       ohne den Main-Thread für alle ~470 Zeilen am Stück zu blockieren. Steht die
       Seite schon weiter unten (Neuzeichnung nach Aktion), alles auf einmal – sonst
       spränge die Scrollposition. Eine neuere Zeichnung bricht ältere Häppchen ab. */
    const finish = () => {
      this.syncSelectAll(rows);
      this.renderBulkBar();
      this.onAfterRender?.();
      if (this._reveal) this.revealRow(this._reveal);
    };
    const appendRange = (from, to) => {
      const frag = document.createDocumentFragment();
      for (let i = from; i < to; i++) frag.appendChild(buildRow(rows[i]));
      this.tbody.appendChild(frag);
    };
    const FIRST = 40, CHUNK = 80;
    if (rows.length <= FIRST + CHUNK || keepY > 200) {
      appendRange(0, rows.length);
      if (keepY && scroller.scrollTop !== keepY) scroller.scrollTop = keepY;
      finish();
      return;
    }
    appendRange(0, FIRST);
    let i = FIRST;
    const step = () => {
      if (token !== this._renderToken) return;
      const to = Math.min(rows.length, i + CHUNK);
      appendRange(i, to);
      i = to;
      if (i < rows.length) setTimeout(step, 0);
      else finish();
    };
    setTimeout(step, 0);
  }

  renderBulkBar() {
    const count = this.selected.size;
    this.bulkCount.textContent = `${count} ausgewählt`;
    this.bulkBar.classList.toggle('is-open', count > 0);
    // Vergleich nur für 2–10 Titel: ausserhalb blass, Tippen erklärt warum (app.js).
    document.getElementById('bulk-compare')?.classList.toggle('is-dim', count < 2 || count > 10);
    this.onSelectionChange?.(count);
  }

  renderBulkActions() {
    const ba = document.getElementById('bulk-actions');
    if (!ba) return;
    ba.innerHTML = `
      <button class="bulk-btn bulk-btn--icon bulk-btn--del" id="bulk-delete" title="Ausgewählte löschen" aria-label="Löschen">${icons.trash}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-clear" title="Auswahl leeren" aria-label="Auswahl leeren">${icons.xMark}</button>
      <div class="bulk-spacer"></div>
      <button class="bulk-btn bulk-btn--icon" id="bulk-tv-data" title="TV-Daten laden" aria-label="TV-Daten"><img class="bulk-tvlogo" src="${TV_LOGO}" alt=""></button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-ls-quote" title="LS-Kurs laden" aria-label="LS-Kurs">${icons.activity}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-export" title="Exportieren" aria-label="Export">${icons.briefcase}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-promote" title="Promoten (Watchlist)" aria-label="Promoten">${icons.bookmark}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-dismiss" title="Ablehnen (Archiv)" aria-label="Ablehnen">${icons.archive}</button>
      <button class="bulk-btn bulk-btn--icon bulk-btn--ai" id="bulk-claude" title="Research-Prompt der Auswahl in neuem Claude-Chat öffnen" aria-label="Research in Claude">${CLAUDE_LOGO}</button>
      <button class="bulk-btn bulk-btn--icon bulk-btn--ai" id="bulk-chatgpt" title="Research-Prompt der Auswahl in ChatGPT öffnen" aria-label="Research in ChatGPT">${CHATGPT_LOGO}</button>
      <button class="bulk-btn bulk-btn--icon bulk-btn--ai" id="bulk-perplexity" title="Research-Prompt der Auswahl in Perplexity öffnen" aria-label="Research in Perplexity">${PERPLEXITY_LOGO}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-tr-check" title="TR-Check (Trade Republic)" aria-label="TR-Check">${icons.cart}</button>
      <button class="bulk-btn bulk-btn--icon" id="bulk-compare" title="Auswahl vergleichen (2 bis 10 Titel)" aria-label="Vergleichen">${icons.scale}</button>`;
    ba.querySelector('#bulk-dismiss').addEventListener('pointerup', () => this.onBulkAction?.('dismiss', [...this.selected]));
    ba.querySelector('#bulk-promote').addEventListener('pointerup', () => this.onBulkAction?.('promote', [...this.selected]));
    ba.querySelector('#bulk-export').addEventListener('pointerup',  () => this.onBulkAction?.('export',  [...this.selected]));
    ba.querySelector('#bulk-compare').addEventListener('pointerup', () => this.onBulkAction?.('compare', [...this.selected]));
    ba.querySelector('#bulk-tv-data').addEventListener('pointerup', () => this.onBulkAction?.('tv-data', [...this.selected]));
    ba.querySelector('#bulk-tr-check').addEventListener('pointerup', () => this.onBulkAction?.('tr-check', [...this.selected]));
    ba.querySelector('#bulk-ls-quote').addEventListener('pointerup', () => this.onBulkAction?.('ls-quote', [...this.selected]));
    // click statt pointerup: window.open braucht eine echte Nutzergeste, sonst blockt der Popup-Blocker.
    ba.querySelector('#bulk-claude').addEventListener('click', () => this.onBulkAction?.('ai-claude', [...this.selected]));
    ba.querySelector('#bulk-chatgpt').addEventListener('click', () => this.onBulkAction?.('ai-chatgpt', [...this.selected]));
    ba.querySelector('#bulk-perplexity').addEventListener('click', () => this.onBulkAction?.('ai-perplexity', [...this.selected]));
    ba.querySelector('#bulk-delete').addEventListener('pointerup',  () => this.onBulkAction?.('delete',  [...this.selected]));
    ba.querySelector('#bulk-clear').addEventListener('pointerup',   () => this.clearSelection());
  }

  bindSelectAll() {
    const sa = document.getElementById('select-all');
    if (!sa) return;
    sa.addEventListener('change', (e) => {
      const rows = this.getSorted(this.getFiltered());
      if (e.target.checked) rows.forEach((c) => this.selected.add(c.id));
      else this.selected.clear();
      this.renderRows();
      this.renderBulkBar();
    });
  }

  syncSelectAll(rows = this.getSorted(this.getFiltered())) {
    const sa = document.getElementById('select-all');
    if (!sa) return;
    const sel  = rows.filter((c) => this.selected.has(c.id)).length;
    sa.checked       = rows.length > 0 && sel === rows.length;
    sa.indeterminate = sel > 0 && sel < rows.length;
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function renderTrendScore(ts) {
  if (!ts) return '<span class="muted-dash">—</span>';
  const weekly = ts.weeklyAlign ? ' 🗓' : '';
  const tip = `${ts.label} (${Object.entries(ts.breakdown).map(([k, v]) => `${k.split('_')[0]}:${v}`).join(' ')})${ts.weeklyAlign ? ' · Wochentrend bestätigt' : ''}`;
  return `<span class="trend-score trend-score--${ts.labelCode}" title="${tip}">${ts.total}${weekly}</span>`;
}

// Returns an entry score, re-computing from stored tv_data if not yet cached.
function liveEntryScore(tv) {
  if (!tv) return null;
  if (tv.entry_score) return tv.entry_score;
  // Derive on the fly from whatever fields are already stored (BB.lower may be absent → 0 pts there)
  return computeEntryScore({
    RSI:           tv.rsi,
    'MACD.macd':   tv.macd,
    'MACD.signal': tv.macd_signal,
    'Stoch.K':     tv.stoch_k,
    'Stoch.D':     tv.stoch_d,
    close:         tv.close,
    EMA20:         tv.ema20,
    'BB.lower':    tv.bb_lower,
  });
}

// Returns an entry-prices result, re-computing from stored tv_data if not yet cached.
function liveEntryPrices(tv) {
  if (!tv) return null;
  if (tv.entry_prices) return tv.entry_prices;
  return computeEntryPrices({
    'BB.lower':           tv.bb_lower,
    'BB.upper':           tv.bb_upper,
    'Pivot.M.Classic.S1': tv.pivot_s1,
    'Pivot.M.Classic.R1': tv.pivot_r1,
    close:                tv.close,
    ATR:                  tv.atr,
  });
}

function renderEntryPrice(ep, side, factor = 1) {
  if (!ep) return '<span class="muted-dash">—</span>';
  const price = side === 'long' ? ep.longEntry : ep.shortEntry;
  if (price == null) return '<span class="muted-dash">—</span>';
  const bd = ep.breakdown;
  const f = (v) => (v != null ? fmtNum(v * factor) : null);
  const tipLines = side === 'long'
    ? [bd.meanRevLong != null  && `MR:${f(bd.meanRevLong)}`,
       bd.pivotLong   != null  && `Pivot:${f(bd.pivotLong)}`,
       bd.breakoutLong != null && `BO:${f(bd.breakoutLong)}`]
    : [bd.meanRevShort  != null  && `MR:${f(bd.meanRevShort)}`,
       bd.pivotShort    != null  && `Pivot:${f(bd.pivotShort)}`,
       bd.breakoutShort != null  && `BO:${f(bd.breakoutShort)}`];
  const tip = `${side === 'long' ? 'Long' : 'Short'} Entry · ${tipLines.filter(Boolean).join(' · ')} → Ø ${f(price)}`;
  return `<span class="entry-price entry-price--${side}" title="${tip}">${f(price)}</span>`;
}

// Returns a v2 health score, re-computing from stored tv_data if the cached value is v1 (0–20).
export function liveHealthScore(tv) {
  if (!tv) return null;
  const hs = tv.health_score;
  const isV2 = hs && hs.breakdown && 'A_Size' in hs.breakdown;
  if (isV2) return hs;
  // Derive v2 on the fly from whatever fields are already stored
  return computeHealthScore({
    market_cap_basic:              tv.market_cap,
    ebitda:                        tv.ebitda,
    total_revenue_yoy_growth_ttm:  tv.total_revenue_yoy_growth_ttm,
    ebitda_yoy_growth_ttm:         tv.ebitda_yoy_growth_ttm,
    free_cash_flow_yoy_growth_ttm: tv.free_cash_flow_yoy_growth_ttm,
    operating_margin:              tv.operating_margin,
    debt_to_equity:                tv.debt_to_equity,
    total_debt_to_ebitda_fy:       tv.total_debt_to_ebitda_fy,
  });
}

// Composite score over all standard-view metrics, computed live from tv_data.
export function liveOverallScore(tv) {
  if (!tv) return null;
  return computeOverallScore({
    perfW:         tv.perf_w,
    perf1M:        tv.perf_1m,
    change1D:      tv.change_1d,
    ebitdaGrowth:  tv.ebitda_yoy_growth_fy ?? tv.ebitda_yoy_growth_ttm,
    rating1M:      tv.recommend_all_1m,
    trendStrength: tv.trend_strength_score?.total,
    entry:         liveEntryScore(tv)?.total,
    health:        liveHealthScore(tv)?.total,
    cycle:         tv.cycle_score?.total,
  });
}

function renderTrCheck(c) {
  const t = c.tr_check;
  const copyVal = c.isin || c.symbol || '';
  // Click copies the ISIN (fallback symbol) to the clipboard – paste into the
  // Trade Republic app search. Works in every state (green/red/grey).
  const btn = (cls, glyph, title) =>
    `<span class="tr-check tr-check--${cls}" role="button" tabindex="0" data-copy="${copyVal}" title="${title}">${glyph}</span>`;
  const copyHint = copyVal ? `Klick: ISIN kopieren (${copyVal})` : 'Keine ISIN/Symbol zum Kopieren';
  if (!t) return btn('unknown', '?', `Ungeprüft – „TR-Check" in der Bulk-Leiste ausführen · ${copyHint}`);
  if (t.tradable) return btn('yes', '✓', `Handelbar${t.ls_name ? ' – ' + t.ls_name : ''} · ${copyHint}`);
  if (t.tradable === false) return btn('no', '✗', `Nicht über Trade Republic handelbar · ${copyHint}`);
  if (t.no_isin) return btn('unknown', '?', `Keine ISIN – erst „TV Daten“ laden · ${copyHint}`);
  return btn('unknown', '?', `Check fehlgeschlagen · ${copyHint}`);
}

// LS price cell (Standard view). EUR venue price, converted to the active
// display currency; carries the informative state tooltip.
function lsPriceCell(c) {
  const q = c.ls_quote;
  if (q?.loading) return '<span class="ls-loading" title="lädt…"></span>';
  if (!q)         return '<span class="muted-dash" title="Ungeprüft – „LS-Kurs“ in der Bulk-Leiste ausführen">—</span>';
  if (q.no_isin)  return '<span class="muted-dash" title="Keine ISIN – erst „TV Daten“ laden">—</span>';
  if (q.price == null) return `<span class="muted-dash" title="${q.error ?? 'Kein LS-Kurs'}">—</span>`;
  const sym = displayCurrency === 'USD' ? '$' : '€';
  const age = q.ts ? timeAgo(new Date(q.ts).toISOString()) : '';
  const tip = `LS-Kurs (Handelsplatz Trade Republic, EUR)${q.prev_close != null ? ` · Vortag ${fmtNum(q.prev_close, 2)}€` : ''}${age ? ` · Stand vor ${age}` : ''}`;
  return `<span class="${q._fetching ? 'is-fetching' : q._flash ? 'ls-flash' : ''}" title="${tip}">${sym}${fmtNum(q.price * convFromEur(), 2)}</span>`;
}

/* ── Analysten-Kursziel (TV) ───────────────────────────────────────────────
   `pt_average` kommt aus dem TV-Bulk-Abruf und steht in der Währung des
   Instruments — also dieselbe Umrechnung wie ATH & Co. über `fmtPrice`.
   Referenz für das Potenzial ist der LS-Kurs (EUR, der Preis auf TR), weil er
   der aktuellste ist; ohne ihn der TV-Close. Beide werden vor dem Vergleich in
   dieselbe Anzeigewährung gebracht, sonst käme Unsinn heraus. */
/* Das anzuzeigende Kursziel in Anzeigewährung — TV zuerst, sonst das
   angereicherte Yahoo-Ergebnis (das seine eigene Währung mitbringt). */
function ptTarget(c) {
  const tv = c.tv_data;
  if (tv?.pt_average != null) {
    return { value: tv.pt_average * convFactor(c), src: 'TV',
      low: tv.pt_low != null ? tv.pt_low * convFactor(c) : null,
      high: tv.pt_high != null ? tv.pt_high * convFactor(c) : null,
      note: tv.recommendation_total != null ? `${tv.recommendation_total} Ratings` : null };
  }
  const y = c.yh_targets;
  if (y?.mean != null) {
    const f = eurBasisFactor(c) && y.currency === c.currency ? convFactor(c) : convFactorFor(y.currency);
    if (f == null) return null;   // nicht umrechenbar — dann lieber nichts zeigen
    return { value: y.mean * f, src: 'Yahoo',
      low: y.low != null ? y.low * f : null,
      high: y.high != null ? y.high * f : null,
      note: y.analysts != null ? `${y.analysts} Schätzungen` : null };
  }
  return null;
}

export function ptUpsidePct(c) {
  const t = ptTarget(c);
  if (!t) return null;
  const ls = c.ls_quote?.price != null ? c.ls_quote.price * convFromEur() : null;
  const ref = ls ?? (c.tv_data?.close_1m ?? c.tv_data?.close ?? null) * convFactor(c);
  if (!(ref > 0)) return null;
  return (t.value / ref - 1) * 100;
}

// Zielpreis oben, Potenzial als kleinere zweite Zeile darunter (§2 Styleguide).
function ptCell(c) {
  const tv = c.tv_data;
  const t = ptTarget(c);
  if (!t) {
    if (!tv) return '<span class="muted-dash" title="Keine TV-Daten – „TV Daten“ laden">—</span>';
    if (!('pt_average' in tv)) {
      return '<span class="muted-dash" title="TV-Daten sind älter als das Kursziel-Feld – „TV Daten“ neu laden">—</span>';
    }
    // Ein Yahoo-Ziel in fremder Währung ist kein fehlender Wert, sondern ein
    // nicht umrechenbarer — das gehört benannt, sonst sucht man den Fehler.
    if (c.yh_targets?.mean != null) {
      return `<span class="muted-dash" title="Yahoos Kursziel steht in ${c.yh_targets.currency ?? '?'} – umrechenbar ist nur USD↔EUR">—</span>`;
    }
    const yhTried = c.yh_targets != null;
    return `<span class="muted-dash" title="Weder TradingView noch Yahoo führen ein Analysten-Kursziel${yhTried ? '' : ' (Yahoo wurde für diesen Titel noch nicht gefragt – „TV Daten“ laden)'}">—</span>`;
  }
  /* Nur der Zielpreis — das Potenzial steht im Tooltip. In der Trade-Ansicht
     hängt die Spalte neben „Target"; zwei Prozentzeilen nebeneinander lasen
     sich als Vergleich zweier Ziele, was sie nicht sind. */
  const up = ptUpsidePct(c);
  const spread = (t.low != null && t.high != null) ? ` · Spanne ${fmtNum(t.low, 2)}–${fmtNum(t.high, 2)}` : '';
  const note = t.note ? ` · ${t.note}` : '';
  const pot = up == null ? '' : ` · ${fmtPct(up)} zum ${c.ls_quote?.price != null ? 'LS-Kurs' : 'TV-Close'}`;
  return `<span title="Analysten-Konsensziel (${t.src})${pot}${spread}${note}">${fmtNum(t.value, 2)}</span>`;
}

/* ── Fairer Kurs (Reverse-DCF) ─────────────────────────────────────────────
   Dieselbe Rechnung wie im Fundamental-Tab des Detail-Sheets, inklusive
   Referenzkurs: der LS-Kurs, wenn vorhanden — das ist der Preis, den man auf TR
   zahlt. `fairValue` liefert den fairen Kurs in DERSELBEN Währung wie der
   übergebene Kurs, deshalb wird hier schon in Anzeigewährung gerechnet und
   danach NICHT noch einmal über `fmtPrice` umgerechnet. */
/** Fairer Kurs (Reverse-DCF) als Abstand zum Kurs in % (wie Spalte „Fair%“), sonst null. */
export function fairUpsidePct(c) {
  const f = fairPriceDisp(c);
  return f?.fair_price != null && f.upside != null ? f.upside * 100 : null;
}

function fairPriceDisp(c) {
  const tv = c.tv_data;
  if (!tv) return null;
  const ls = c.ls_quote?.price != null ? c.ls_quote.price * convFromEur() : null;
  const close = tv.close_1m ?? tv.close ?? null;
  const price = ls ?? (close != null ? close * convFactor(c) : null);
  if (!(price > 0)) return null;
  const f = fairValue(tv, { price });
  return f?.error ? null : f;
}

function fairCell(c) {
  const tv = c.tv_data;
  if (!tv) return '<span class="muted-dash" title="Keine TV-Daten – „TV Daten“ laden">—</span>';
  const f = fairPriceDisp(c);
  if (!f || f.fair_price == null) {
    /* Negativer FCF ist kein fehlender Wert, sondern ein Ergebnis: darauf lässt
       sich kein Barwert rechnen. Das gehört in den Tooltip, sonst sieht es wie
       ein Datenloch aus. */
    const why = fairValue(tv, {}).error === 'negative_fcf'
      ? 'Freier Cashflow ist negativ – darauf lässt sich kein fairer Kurs rechnen'
      : 'Marktkapitalisierung oder P/FCF fehlen in den TV-Daten';
    return `<span class="muted-dash" title="${why}">—</span>`;
  }
  const up = f.upside * 100;
  const tip = `Fairer Kurs (Reverse-DCF, wie im Fund.-Tab) · ${fmtPct(up)} zum `
    + `${c.ls_quote?.price != null ? 'LS-Kurs' : 'TV-Close'} · Basiswachstum `
    + `${fmtNum(f.base_growth * 100, 1)}% · Diskontsatz ${fmtNum(f.rate * 100, 1)}%`;
  return `<span title="${tip}">${fmtNum(f.fair_price, 2)}</span>`;
}

// LS change-vs-previous-close cell (Standard view).
function lsChgCell(c) {
  const q = c.ls_quote;
  if (!q || q.change_pct == null) return '<span class="muted-dash">—</span>';
  return `<span class="${posNegClass(q.change_pct)}${q._fetching ? ' is-fetching' : ''}">${fmtPct(q.change_pct)}</span>`;
}

// LS-10T-Trendrate (%/Tag, Regressionsgerade) + Kreuzungs-Marker ↗/↘.
function renderLsTrend(c) {
  const t = lsTrend(c);
  if (!t) return '<span class="muted-dash" title="Braucht ≥4 Tage LS-Historie">—</span>';
  const cross = t.crossedUp ? ' <b title="Kurs hat die Trendlinie nach oben gekreuzt">↗</b>'
    : t.crossedDown ? ' <b title="Kurs hat die Trendlinie nach unten gekreuzt">↘</b>' : '';
  const sign = t.ratePct > 0 ? '+' : '';
  return `<span class="${posNegClass(t.ratePct)}" title="Regressions-Steigung über ${t.days} LS-Tage · Kurs ${t.above ? 'über' : 'unter'} der Linie">${sign}${t.ratePct.toFixed(2)}%/T${cross}</span>`;
}

/* ── SMA200-Trend (Ø-Wachstum + Richtungspfeil) ──────────────────────────────
 * Hauptwert: Ø Wachstum der 200-Tage-Linie je Monat (geometrisch über das
 * ganze geladene Fenster). Pfeil: Richtung der LETZTEN ~21 Handelstage —
 * ▲ steigend · ▼ fallend · → seitwärts (Totband ±0,5 %, siehe sma-trend.js).
 *
 * Braucht die persistierten SMA-Serien aus dem 1J-Kerzenabruf (TD/YF); der
 * TV-Scanner liefert nur den Momentwert `sma200`, aus dem sich kein Wachstum
 * rechnen lässt. Ohne geladene Kerzen also bewusst „—" mit Hinweis im Tooltip.
 */
function renderSma200Trend(c) {
  const t = sma200Trend(c.swing_analysis);
  if (!t) {
    return `<span class="muted-dash" title="Braucht die Tageskerzen – im Detail-Sheet „1J TD/YF“ (Perf.-Tab) laden">—</span>`;
  }
  const cls = t.dir === 'up' ? 'pos' : t.dir === 'down' ? 'neg' : 'sma-tr--side';
  // Signiert und deutsch formatiert wie jede andere Prozentspalte (fmtNum).
  const sPct = (v, dec = 2) =>
    (v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), dec)}%`);
  const val = sPct(t.avgMonthlyPct);
  const src = t.source === 'yahoo' ? 'Yahoo' : t.source === 'twelvedata' ? 'TwelveData' : 'Kerzen';
  const tip = [
    `SMA200 ${SMA_DIR_LABEL[t.dir] ?? '—'} im letzten Monat (${MONTH_BARS} Handelstage)`,
    t.chg1mPct != null ? `1M ${sPct(t.chg1mPct)}` : null,
    t.chg3mPct != null ? `3M ${sPct(t.chg3mPct)}` : null,
    `Ø ${val}/Monat über ${t.days} Handelstage (${sPct(t.totalPct, 1)} gesamt)`,
    `Seitwärts-Band ±${fmtNum(SIDE_BAND_PCT, 1)}%`,
    `${src}${t.fromDate && t.toDate ? ` · ${isoDate(t.fromDate)}–${isoDate(t.toDate)}` : ''}`,
  ].filter(Boolean).join(' · ');

  return `<span class="sma-tr ${cls}" title="${tip}"><span class="sma-tr__arrow" aria-label="${SMA_DIR_LABEL[t.dir] ?? ''}">${SMA_DIR_GLYPH[t.dir] ?? '·'}</span>${val}</span>`;
}

// Trend-Radar-Score 0–100 (kurzfristig), ⚡ = frischer Kreuzungs-Trigger heute.
function renderTrendRadarScore(c) {
  const t = trendScore(c);
  if (!t) return '<span class="muted-dash" title="Braucht TV-Daten">—</span>';
  const cls = t.score >= 70 ? ' pos' : t.score < 40 ? ' neg' : '';
  return `<span class="${cls}" title="${t.badges.join(' · ') || 'keine aktiven Komponenten'}">${t.score}${t.fresh ? ' ⚡' : ''}</span>`;
}

// Merkliste cost basis ("Einstand") — the manual entry price from the merkliste
// portfolio (stored in EUR). Blank when the ticker isn't in the portfolio.
function renderMkEntry(c) {
  if (c.mk_entry == null) {
    return '<span class="muted-dash" title="Nicht im Merkliste-Portfolio / kein Entry gepflegt">—</span>';
  }
  const sym = displayCurrency === 'USD' ? '$' : '€';
  const px  = fmtNum(c.mk_entry * convFromEur(), 2);
  return `<span title="Entry: manueller Entry-Preis aus dem Merkliste-Portfolio (EUR)">${sym}${px}</span>`;
}

// ── Decision-view derived values + visuals ───────────────────────────────────

// P/L of a portfolio ticker: live LS price (EUR) vs. merkliste Einstand (EUR).
// pct needs entry+LS; absEur additionally needs entry_shares.
function plData(c) {
  const entry = c.mk_entry;
  const ls    = c.ls_quote?.price;
  if (entry == null || entry === 0 || ls == null) return null;
  const pct    = (ls - entry) / entry * 100;
  const absEur = c.mk_shares != null ? (ls - entry) * c.mk_shares : null;
  return { pct, absEur };
}

function renderPL(c) {
  const d = plData(c);
  if (!d) return '<span class="muted-dash" title="Braucht Entry (Merkliste) + LS-Kurs">—</span>';
  const cls = posNegClass(d.pct);
  const sym = displayCurrency === 'USD' ? '$' : '€';
  // Cell shows the % only; the absolute € lives in the tooltip.
  const tip = `P/L ${fmtPct(d.pct)}`
    + (d.absEur != null ? ` · ${d.absEur >= 0 ? '+' : '−'}${fmtNum(Math.abs(d.absEur * convFromEur()), 2)}${sym}` : '')
    + ` · Entry ${fmtNum(c.mk_entry * convFromEur(), 2)}${sym}`
    + (c.mk_shares != null ? ` · ${c.mk_shares} St.` : ' · keine Stückzahl');
  return `<span class="pl ${cls}" title="${tip}">${fmtPct(d.pct)}</span>`;
}

/** Absoluter P/L in Anzeigewährung. Braucht zusätzlich zur Entry-Zuordnung eine
 *  Stückzahl aus der Merkliste — ohne die ist nur die Prozent-Spalte belegt. */
function renderPLabs(c) {
  const d = plData(c);
  if (!d) return '<span class="muted-dash" title="Braucht Entry (Merkliste) + LS-Kurs">—</span>';
  if (d.absEur == null) {
    return '<span class="muted-dash" title="Keine Stückzahl in der Merkliste hinterlegt">—</span>';
  }
  const v = d.absEur * convFromEur();
  const sym = displayCurrency === 'USD' ? '$' : '€';
  const cls = posNegClass(d.absEur);
  const txt = `${d.absEur >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), 2)}${sym}`;
  const tip = `Absoluter P/L: ${txt}${c.mk_shares != null ? ` · ${c.mk_shares} St.` : ''}`;
  return `<span class="pl ${cls}" title="${tip}">${txt}</span>`;
}

// Position of the current price within its 52-week range (0..1). Native currency
// throughout (price + 52W hi/lo are all TV native), so no FX conversion needed.
function rangePos(tv) {
  const close = tv?.close_1m ?? tv?.close;
  const hi = tv?.price_52_week_high, lo = tv?.price_52_week_low;
  if (close == null || hi == null || lo == null || hi <= lo) return null;
  return Math.min(1, Math.max(0, (close - lo) / (hi - lo)));
}

function render52wRange(tv) {
  const pos = rangePos(tv);
  // Leere Zelle sichtbar machen: der Strich sagt sonst nicht, WARUM nichts da
  // ist. Der Tooltip nennt das fehlende Feld, damit man weiß, ob „TV Daten"
  // laden hilft oder die Spanne selbst kaputt ist.
  if (pos == null) {
    const close = tv?.close_1m ?? tv?.close;
    const miss = [];
    if (close == null) miss.push('Kurs');
    if (tv?.price_52_week_high == null) miss.push('52W-Hoch');
    if (tv?.price_52_week_low == null) miss.push('52W-Tief');
    // Typografische Anführungszeichen: ein ASCII-" würde das title="…"-Attribut
    // vorzeitig schließen und den Tooltip abschneiden.
    const why = miss.length
      ? `${miss.join(' + ')} fehlt – „TV Daten“ laden`
      : 'Spanne ungültig (Hoch ≤ Tief)';
    return `<span class="muted-dash" title="Keine 52W-Position: ${why}">—</span>`;
  }
  const close = tv.close_1m ?? tv.close;
  const pct = Math.round(pos * 100);
  const tip = `52W-Spanne: ${fmtNum(tv.price_52_week_low, 2)} … ${fmtNum(tv.price_52_week_high, 2)} · Kurs ${fmtNum(close, 2)} (${pct}% der Spanne)`;
  // Füllbalken bis zur Position: die Platzierung ist damit auch ohne genaues
  // Anvisieren des Punktes ablesbar.
  return `<span class="range52" title="${tip}"><span class="range52__bar">
    <span class="range52__track"><span class="range52__fill" style="width:${pct}%"></span></span>
    <span class="range52__dot" style="left:${pct}%"></span>
  </span><span class="range52__pct">${pct}</span></span>`;
}

// Consolidated direction chip: momentum traffic-light + 1M trend arrow.
/* ── Bias-Zelle: Ring (3 Zeitebenen) + Bulle/Bär + signierter Score ─────────
   Der Ring ist bewusst kein Füllstand-Donut: die drei Segmente stehen für
   Regime · Trend · Momentum, damit Uneinigkeit zwischen den Ebenen sichtbar
   wird — ein durchgehend grüner Ring heißt „alle drei einig", ein gemischter
   warnt vor einem Trend, der auf einer Ebene schon bröckelt. Diese Information
   trägt die Zahl daneben nicht. */
const DIR_GLYPH = { up: '▲', dn: '▼', flat: '–' };

function renderBias(c) {
  const tv = c.tv_data;
  const b = computeBias(tv);
  if (!b) return '<span class="muted-dash" title="Zu wenig TV-Daten für ein Bias – „TV Daten“ in der Subbar laden">—</span>';

  const tone = b.neutral ? 'flat' : b.sign > 0 ? 'pos' : 'neg';
  const num  = `${b.score > 0 ? '+' : b.score < 0 ? '−' : ''}${Math.abs(b.score)}`;

  const tip = [
    `Bias ${num} · ${biasLabel(b.score)}`,
    BIAS_LEVELS.map(([k, l]) => `${l} ${DIR_GLYPH[b.dirs[k]] ?? '?'}`).join(' · '),
    b.volBoost !== 1 ? `Volumen ${b.volBoost > 1 ? 'bestätigt' : 'dünn'} (×${b.volBoost})` : '',
    b.coverage < 1 ? `Datenabdeckung ${Math.round(b.coverage * 100)}%` : '',
  ].filter(Boolean).join(' · ');

  return `<div class="bias-cell" title="${tip}">
    ${biasRingSVG(b, { size: 34, icon: b.sign > 0 ? icons.bull : icons.bear })}
    <span class="bias-val ${tone}">${num}</span>
  </div>`;
}

/* ── Trenddauer (eigene Spalte, sortierbar) ──────────────────────────────────
 * Drei Quellen, absteigend belastbar:
 *   1. GEMESSEN aus der zwischengespeicherten TD-Historie (`bias_history`) —
 *      exakte Tage seit dem Richtungswechsel
 *   2. Tages-Aroon — exakt, aber bei 14 Tagen gedeckelt
 *   3. Performance-Leiter — nur eine Untergrenze („≥3M")
 *
 * Die gemessene Dauer wird NUR benutzt, wenn ihre Richtung zum aktuellen Bias
 * passt. Der letzte TD-Bar kann Tage alt sein; hat der Trend seither gedreht,
 * stünde in der Spalte sonst das Alter eines Trends, den es nicht mehr gibt.
 */
const isoDate = (s) => (s ? DATE_DMY.format(new Date(s)) : '—');

function trendDuration(c) {
  const tv = c.tv_data;
  const b = tv ? computeBias(tv) : null;
  if (!b || b.neutral) return null;

  const sa = c.swing_analysis;
  const bh = sa?.bias_history;
  if (bh?.series?.length) {
    const st = regimeStats(bh.series);
    if (st?.current && st.current.dir === b.sign) {
      return { days: st.current.days, label: `${st.current.days}T`, source: 'td', sign: b.sign,
               start: st.current.start, lastBar: bh.to, fetched: sa.checked_at };
    }
  }
  const age = trendAge(tv, b.sign);
  return age ? { days: age.days, label: age.label, sign: b.sign,
                 source: age.exact ? 'aroon' : 'ladder' } : null;
}

function renderTrendAge(c) {
  const d = trendDuration(c);
  if (!d) {
    return '<span class="muted-dash" title="Kein gerichteter Trend (neutrales Bias) oder keine TV-Daten">—</span>';
  }
  const dir = d.sign > 0 ? 'aufwärts' : 'abwärts';
  let tip, cls;
  if (d.source === 'td') {
    cls = 'tage tage--td';
    tip = `Gemessen aus der TD-Historie: ${dir} seit ${isoDate(d.start)} · letzter Kurstag ${isoDate(d.lastBar)}`
        + (d.fetched ? ` · Abruf vor ${timeAgo(d.fetched)}` : '');
  } else if (d.source === 'aroon') {
    cls = 'tage';
    tip = `Tages-Aroon: ${d.days} Tage seit dem letzten 14-Tage-${d.sign > 0 ? 'Tief' : 'Hoch'}`
        + ' · Reichweite max. 14 Tage, darüber greift die Performance-Leiter';
  } else {
    cls = 'tage tage--approx';
    tip = `Untergrenze aus dem Performance-Fenster, kein gemessenes Alter`
        + ' · „1J TD" im Perf.-Tab laden für die gemessene Dauer';
  }
  return `<span class="${cls}" title="${tip}">${d.label}</span>`;
}

// % cell with a magnitude-scaled red/green background tint (heat-strip effect).
function heatStyle(v) {
  if (v == null) return '';
  const a = Math.min(Math.abs(v) / 8, 1) * 0.30; // cap tint at ±8%
  const rgb = v > 0 ? '34,197,94' : v < 0 ? '239,68,68' : '0,0,0';
  return ` style="background:rgba(${rgb},${a.toFixed(3)})"`;
}
// Performance/change columns that get the heat-strip background in data views.
const HEAT_KEYS = new Set(['tv_chg1d','tv_chg1w','tv_chg1m','tv_perfw','tv_perf1m','tv_perf3m','tv_perf6m','tv_growth6m']);
/** Trenner-Klasse in das erste <th>/<td> eines Zell-Strings einsetzen (Spalten-Editor, seit 07.12.2026). */
function withGroupStart(html, on) {
  if (!on) return html;
  const m = /^(\s*<t[hd])([^>]*)>/.exec(html);
  if (!m) return html;
  const attrs = m[2];
  const next = /class="/.test(attrs) ? attrs.replace('class="', 'class="col-group-start ') : `${attrs} class="col-group-start"`;
  return html.replace(m[0], `${m[1]}${next}>`);
}

function heatPctTd(v) {
  return `<td class="num"${heatStyle(v)}><span class="${posNegClass(v)}">${fmtPct(v)}</span></td>`;
}

// ── Fundamental-Zellen (Standard- UND Fundamental-Ansicht) ───────────────────
// Beide Ansichten rendern dieselben Funktionen, damit die Formatierung nicht
// auseinanderläuft, wenn eine von beiden angefasst wird.

/* ── Range (Watch Ranges in der Liste) ───────────────────────────────────────
   Dieselbe Rechnung wie das Modal (range-levels.js). Die Cluster sind zu teuer für
   jeden Render über alle Zeilen, deshalb je Titel gecacht, bis sich eine Eingabe ändert. */
const rangeCache = new WeakMap();

function rangeOf(c) {
  const tv = c.tv_data;
  if (!tv) return null;
  const sig = [tv.fetched_at, tv.close, c.ls_quote?.price, c.ls_history?.length, c.swing_analysis?.checked_at,
    c.range_override?.sup, c.range_override?.res, c.eur_basis?.f, c.mk_entry, c.in_portfolio, fxEurUsd].join('|');
  const hit = rangeCache.get(c);
  if (hit?.sig === sig) return hit.val;
  let val = null;
  // Eine Range-Zelle darf nie die ganze Tabelle mitreissen.
  try {
    const { it, ov, lp, hist } = rangeInputs(c, fxEurUsd);
    const p = lp ?? it.p;
    if (p > 0) {
      const v = rangeView(it, ov, { p }, hist);
      const dist = (lvl) => (lvl > 0 ? (lvl / p - 1) * 100 : null);
      val = {
        sup: v.sup ?? null, res: v.res ?? null, st: v.st, pos: v.pos, conv: it.conv,
        sz: v.sz, rz: v.rz, lo: v.lo, hi: v.hi, p, brk: v.brk,
        entry: c.in_portfolio && c.mk_entry > 0 ? +c.mk_entry : null,
        distSup: dist(v.sup), distRes: dist(v.res), manSup: v.supM, manRes: v.resM,
        trend: rangeTrend(hist?.c ?? ls10Series(c)?.prices),
      };
    }
  } catch (err) {
    console.warn('[range]', c.symbol, err.message);
  }
  rangeCache.set(c, { sig, val });
  return val;
}

/* Glocke am Level: scharf, ausgelöst, abweichend oder im Archiv wirkungslos. */
const ALARM_TIP = {
  armed: (x) => `Alarm scharf auf ${x}: Push bei Berührung, zweiter Push beim Bruch`,
  fired: (x) => `Alarm ausgelöst: Kurs hat ${x} erreicht`,
  moved: (x) => `Alarm steht noch auf ${x}, nicht auf diesem Level. Der Server zieht ihn im nächsten Lauf nach`,
  dead:  (x) => `Alarm auf ${x} feuert nicht: Im Archiv prüft der Server keine Alarme`,
};

function rangeLevelCell(c, side, archived = false) {
  const r = rangeOf(c);
  const lvl = r?.[side];
  if (!(lvl > 0)) return '<span class="muted-dash">—</span>';
  const dist = side === 'sup' ? r.distSup : r.distRes;
  const manual = side === 'sup' ? r.manSup : r.manRes;
  // Levels liegen in EUR; nicht umrechenbare Währungen bleiben nativ.
  const shown = lvl * (r.conv ? convFromEur() : 1);
  const tone = dist >= 10 ? ' up' : dist <= -10 ? ' dn' : '';
  const f = r.conv ? convFromEur() : 1;
  const al = r.conv ? levelAlarm(c, side, lvl, r.p, { archived }) : { state: '', thr: null };
  const bell = al.state ? `<i class="rg-al rg-al--${al.state}">${icons.bell}</i>` : '';
  // Nach einem Bruch steht das gebrochene Level auf der anderen Seite — wie im Modal.
  const broken = r.brk && r.brk.side !== side;
  const mark = broken ? `<b class="rg-brk">${r.st === 'up' ? '\u2191' : '\u2193'}</b> ` : '';
  const tips = [];
  if (broken) {
    const lbl = `${r.st === 'up' ? 'Resistance' : 'Support'} ${fmtNum(r.brk.lvl * f, 2)} um mehr als 0,5 % durchbrochen`;
    tips.push(al.state && al.state !== 'dead' ? `${lbl} (mit Alarm)` : `${lbl}. Nur Anzeige: kein Alarm, kein Push`);
  }
  if (al.state) tips.push(ALARM_TIP[al.state](fmtNum(al.thr * f, 2)));
  if (manual) tips.push('Manuell gesetztes Level');
  tips.push('Tippen zum Einstellen');
  return `<div class="rg-lv${tone}" data-level="${side}" title="${tips.join(' \u00b7 ')}">
    <span>${bell}${fmtNum(shown, 2)}</span><small>${mark}${dist >= 0 ? '+' : '\u2212'}${fmtNum(Math.abs(dist), 1)} %</small>
  </div>`;
}

/* Band wie im Range-Modal: Schiene, Support- und Resistance-Zone, Kursmarke, ★-Einstand,
   Pfeil für den 5-Tage-Trend. Rechnung und Grenzen kommen aus rangeView. */
function rangeBarCell(c) {
  const r = rangeOf(c);
  if (!r || (r.pos == null && !r.st) || !(r.hi > r.lo)) return '<span class="muted-dash">—</span>';
  const X = (x) => Math.max(0, Math.min(100, (x - r.lo) / (r.hi - r.lo) * 100));
  const zone = (z, lvl, cls) => {
    if (z) return `<i class="${cls}" style="left:${X(z[0]).toFixed(1)}%;width:${Math.max(2, X(z[1]) - X(z[0])).toFixed(1)}%"></i>`;
    return lvl != null ? `<i class="${cls}" style="left:${(X(lvl) - 1).toFixed(1)}%;width:2%"></i>` : '';
  };
  const px = X(r.p);
  const tip = r.st === 'up' ? 'Über der Resistance ausgebrochen' : r.st === 'dn' ? 'Unter den Support gebrochen'
    : `Position in der Range: ${fmtNum(r.pos * 100, 0)} %`;
  const t = r.trend;
  const arrow = t?.dir
    ? `<svg class="rg-tr rg-tr--${t.dir}" style="left:${t.dir === 'up' ? `min(calc(100% - 10px),calc(${px.toFixed(1)}% + 5px))` : `max(0px,calc(${px.toFixed(1)}% - 15px))`}" viewBox="0 0 10 10" aria-hidden="true"><path d="${t.dir === 'up' ? 'M3 2l4 3-4 3' : 'M7 2L3 5l4 3'}"/></svg>`
    : '';
  const trendTip = t ? ` · 5 Tage ${t.ch >= 0 ? '+' : '\u2212'}${fmtNum(Math.abs(t.ch), 1)} %` : '';
  const ek = r.entry ? `<i class="rg-ek${r.entry < r.lo || r.entry > r.hi ? ' rg-ek--out' : ''}" style="left:${X(r.entry).toFixed(1)}%"></i>` : '';
  return `<div class="rg-trk" title="${tip}${trendTip}"><i class="rg-rail"></i>${zone(r.sz, r.sup, 'rg-zs')}${zone(r.rz, r.res, 'rg-zr')}${ek}<i class="rg-mk${r.st ? ` rg-mk--${r.st}` : ''}" style="left:${px.toFixed(1)}%"></i>${arrow}</div>`;
}

/* Glocke am Symbol: nur bei aktivem Alarm, farbig sobald einer ausgelöst ist. */
/* Analysten-Saldo, Spalte „Ana": kommt aus dem Blob `analyst`, nur im Speicher am Titel. */
function analystNetCell(c) {
  const a = c.analyst_30d;
  if (!a || (!a.up && !a.down)) return '<span class="muted-dash">—</span>';
  return `<span class="pos">+${a.up}</span>/<span class="neg">\u2212${a.down}</span>`;
}

function roicCell(c) {
  const v = c.tv_data?.return_on_invested_capital;
  return `<span class="${posNegClass(v)}">${v != null ? fmtNum(v, 1) + '%' : '—'}</span>`;
}

function divCell(c) {
  const v = c.tv_data?.dividend_yield;
  return `<span class="${posNegClass(v)}">${v != null ? fmtNum(v, 2) + '%' : '—'}</span>`;
}

function ebitdaCell(c) {
  return fmtMCap(c.tv_data?.ebitda);
}

/* Qualitäts-Tint der Fundamental-Spalten in der Standard-Ansicht.
   Gleiche Idee wie der Heat-Strip der Perf-Spalten (heatStyle): die Güte soll
   ohne Zahlenlesen erkennbar sein. Alpha bleibt bei ≤0.30, damit die Zahl
   lesbar bleibt; die Skalen sind kennzahlspezifisch, weil "gut" hier nicht
   einfach "positiv" heißt. */
function tintBg(positive, strength) {
  const a = Math.min(Math.max(strength, 0), 1) * 0.30;
  if (a <= 0) return '';
  return ` style="background:rgba(${positive ? '34,197,94' : '239,68,68'},${a.toFixed(3)})"`;
}

/* ROIC: unter 0 = Kapitalvernichtung (rot, voll bei −15%), 0–10% neutral,
   ab 10% solide → grüne Rampe, voll ab 25%. */
function roicTint(tv) {
  const v = tv?.return_on_invested_capital;
  if (v == null) return '';
  if (v < 0)   return tintBg(false, -v / 15);
  if (v >= 10) return tintBg(true, (v - 10) / 15);
  return '';
}

/* Dividendenrendite: nur Ausschüttung tönt (grün), voll ab 5%. Keine
   Dividende = kein Tint (nicht negativ – ein Wachstumswert ist deshalb nicht
   schlechter). */
function divTint(tv) {
  const v = tv?.dividend_yield;
  if (v == null || v <= 0) return '';
  return tintBg(true, v / 5);
}

/* EBITDA: der Absolutwert allein sagt wenig – getönt wird nach der Richtung.
   Negatives EBITDA = rot (voll), sonst nach YoY-Wachstum, voll bei ±25%. */
function ebitdaTint(tv) {
  const v = tv?.ebitda;
  if (v == null) return '';
  if (v < 0) return tintBg(false, 1);
  const g = tv.ebitda_yoy_growth_fy ?? tv.ebitda_yoy_growth_ttm;
  if (g == null) return '';
  return tintBg(g >= 0, Math.abs(g) / 25);
}

function renderOverallScore(os) {
  if (!os) return '<span class="muted-dash">—</span>';
  const tip = `${os.label} (${Object.entries(os.breakdown).map(([k, v]) => `${k}:${v}`).join(' ')}) · Datenabdeckung ${os.coverage}/100`;
  const w = Math.max(0, Math.min(100, os.total));
  return `<span class="overall-score overall-score--${os.labelCode}" title="${tip}">${os.total}` +
    `<span class="score-gauge"><span class="score-gauge__fill" style="width:${w}%"></span></span></span>`;
}

/* „Score“ (Schlüssel score_neu) und „Substanz“ (lib/score-neu.js). */
/* Chance +20 % / Risiko −20 % in 3 Wochen (lib/move-odds.js); Tönung voll ab 25 %. */
function oddsTd(c, side) {
  const o = moveOdds(c);
  if (!o) return '<td class="num"><span class="muted-dash" title="Nur für Aktien mit ATRP">—</span></td>';
  const tip = `Chance +20 %: ${oddsText(o.up)} · Risiko −20 %: ${oddsText(o.down)} · ATRP ${fmtNum(o.atrp, 1)} %${o.estAtrp ? ' (geschätzt)' : ''}${o.earnings ? ' · Quartalszahlen in den nächsten 3 Wochen, nicht eingerechnet' : ''}`;
  return `<td class="num"${tintBg(side === 'up', o[side] / 25)}><span${o.estAtrp ? ' class="is-proxy"' : ''} title="${tip}">${oddsText(o[side])}</span></td>`;
}
function ptDriftCell(c) {
  const d = ptDrift(c.tv_data);
  if (!d) return '<span class="muted-dash" title="Braucht mindestens 4 Wochen aufgezeichnete Kursziele">—</span>';
  return `<span class="${posNegClass(d.diff)}" title="Ø-Ziel ${fmtPct(d.pt)} · Kurs ${fmtPct(d.price)} · seit ${d.days} Tagen">${d.diff >= 0 ? '+' : '−'}${fmtNum(Math.abs(d.diff), 1)}</span>`;
}
const scorePill = (v, cls, tip, pre = '') => `<span class="overall-score overall-score--${cls}" title="${tip}">${pre}${v}` +
  `<span class="score-gauge"><span class="score-gauge__fill" style="width:${v}%"></span></span></span>`;
function smaTsCell(c) {
  const s = smaTrendScore(c);
  if (s?.score == null) return '<span class="muted-dash" title="SMA20, SMA50 oder SMA200 fehlt">—</span>';
  return scorePill(s.score, { strong: 'STRONG', dev: 'MIXED', weak: 'WEAK' }[s.status], `${TREND_STATUS[s.status]?.label ?? ''}${s.partial ? ' · kürzere Historie' : ''}`, s.partial ? '~' : '');
}
function prognoseCell(c) {
  const s = prognoseOf(c);
  if (s?.score == null) return `<span class="muted-dash" title="${s?.why ?? 'keine TV-Daten'}">—</span>`;
  return scorePill(s.score, { strong: 'STRONG', mid: 'MIXED', weak: 'WEAK' }[s.level], s.parts.map((p) => `${p.label} ${p.pts}`).join(' · '));
}
function newScoreCell(c, kind) {
  const { score, sub } = newScores(c);
  const r = kind === 'score' ? score : sub;
  if (r.total == null) return `<span class="muted-dash" title="${r.why}">—</span>`;
  const warn = kind === 'score' && scoreWarn(score, sub);
  const tip = kind === 'score'
    ? `${r.level} · Momentum ${r.momentum} (Rang ${r.region === 'US' ? 'USA' : 'Europa'}) · Zahlen ${r.zahlen ?? 'fehlen'}${warn ? ` · Vorsicht: Substanz nur ${sub.total}` : ''}`
    : `${r.level} · Firma ${r.firma} · Preis ${r.preis}`;
  return `<span class="overall-score overall-score--${NEW_SCORE_CLASS[r.level]}${warn ? ' overall-score--warn' : ''}${r.proxy ? ' is-proxy' : ''}" title="${r.proxy ? `${r.note} · ` : ''}${tip}">${r.total}` +
    `<span class="score-gauge"><span class="score-gauge__fill" style="width:${r.total}%"></span></span></span>`;
}

function renderUpside(up, side) {
  const v = side === 'up' ? up?.upside : up?.downside;
  if (v == null) return '<span class="muted-dash">—</span>';
  const target = side === 'up' ? up.upTarget : up.downTarget;
  const tipParts = [
    target != null ? `Level: ${fmtNum(target)}` : 'kein Level (Range offen)',
    up.drift != null ? `Drift: ${fmtPct(up.drift)}/M` : null,
    up.sigma != null ? `σ: ±${fmtNum(up.sigma, 1)}%` : null,
    up.earningsSoon ? '⚠ Earnings innerhalb ~1 Monat' : null,
  ].filter(Boolean);
  const warn = up.earningsSoon ? ' ⚠' : '';
  return `<span class="${posNegClass(v)}" title="${tipParts.join(' · ')}">${fmtPct(v)}${warn}</span>`;
}

function chipLink(href, logo, label, extraClass = '') {
  if (href) {
    return `<a href="${href}" class="link-chip ${extraClass}" target="_blank" rel="noopener" title="${label}" aria-label="${label}">
      <img src="${logo}" alt=""></a>`;
  }
  return `<span class="link-chip link-chip--missing ${extraClass}" aria-hidden="true"><img src="${logo}" alt=""></span>`;
}
