/**
 * Marktlauf (seit 01.01.2027, Vorgabe David) – der ganze Markt nach den Werten, nach denen die Rotation entscheidet.
 *
 * Alle Aktien an der Hauptbörse (USA ab 1 Mrd. USD, Europa ab 500 Mio. USD) werden mit `score-neu.js` gerechnet. In die Inbox kommen Titel,
 * bei denen Score UND Substanz mindestens 67 erreichen, die noch in keinem Bucket liegen und bei Lang & Schwarz gelistet sind, die besten
 * zuerst (nach dem schwächeren der beiden Werte), höchstens MAX je Lauf. Gerechnet wird jeden Börsentag neu; über den Verbleib entscheidet
 * danach die Auto-Rotation mit ihrer Obergrenze. Hintergrund: Projekt-Doc „titel-zufluss-inbox“, Ursache 1.
 *
 * Nicht dabei: fallende Messer (mindestens 30 % unter dem 52W-Hoch und unter der SMA200), Ersatzwerte wegen kurzer Historie, dünner Handel,
 * Titel mit fast stehendem Kurs (Übernahmen). `einmaleffekt` = Nettomarge über der operativen Marge, die Substanz kann geschönt sein.
 *
 * Scanner direkt (wie tools/score-ref/build.mjs). Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; optional MAX, SYMBOLS, DRY_PRINT=1 (nur Liste, ohne Backend).
 */
import { rowsToCandidates } from '../ui/lib/tv-screener.js?v=20261123a';
import { buildLinks } from '../ui/lib/link-builder.js';
import { computeScoreNeu, computeSubstanz, regionOf } from '../ui/lib/score-neu.js';
import { SCORE_REF } from '../ui/lib/score-ref.js';
import { loadExclusions, excludedBy, loadFocus, inFocus, lsTradable } from '../tools/auto-rotation/hard-filter.mjs';

const log = (level, msg, data = {}) => process.stdout.write(JSON.stringify({ level, msg, ts: new Date().toISOString(), ...data }) + '\n');

export const RULES = { min: 67, max: 20, minAtrp: 0.8, minTurnover: 2e6, knife: 30, capUS: 1e9, capEU: 5e8 };
const EU = ['germany', 'uk', 'france', 'netherlands', 'belgium', 'portugal', 'italy', 'spain', 'austria', 'sweden', 'switzerland', 'denmark', 'norway', 'finland'];
const F = {
  description: 'description', sector: 'sector', industry: 'industry', isin: 'isin', currency: 'currency', market_cap: 'market_cap_basic', close: 'close',
  perf_1m: 'Perf.1M', perf_3m: 'Perf.3M', perf_6m: 'Perf.6M', perf_y: 'Perf.Y', perf_all: 'Perf.All', atrp: 'ATRP', sma200: 'SMA200', high: 'price_52_week_high',
  volume: 'average_volume_30d_calc', operating_margin_ttm: 'operating_margin_ttm',
  return_on_invested_capital: 'return_on_invested_capital', free_cash_flow_ttm: 'free_cash_flow_ttm', total_assets_fq: 'total_assets_fq',
  share_buyback_ratio_fy: 'share_buyback_ratio_fy', price_revenue_ttm: 'price_revenue_ttm', net_margin_ttm: 'net_margin_ttm',
  free_cash_flow_margin_ttm: 'free_cash_flow_margin_ttm', net_income_yoy_growth_fq: 'net_income_yoy_growth_fq',
  total_revenue_yoy_growth_fq: 'total_revenue_yoy_growth_fq', total_revenue_yoy_growth_ttm: 'total_revenue_yoy_growth_ttm',
};
/* Börsenländer ohne Eintrag in tv-fields.js: Yahoo-Endung selbst setzen, sonst zeigt das Kürzel auf eine fremde US-Aktie. */
const YAHOO = { belgium: '.BR', portugal: '.LS', austria: '.VI' };
const KEYS = Object.keys(F), COLUMNS = Object.values(F);

async function scan(market, minCap) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`https://scanner.tradingview.com/${market}/scan`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markets: [market], columns: COLUMNS, range: [from, from + 1000], sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }, { left: 'market_cap_basic', operation: 'greater', right: minCap }] }),
    });
    const j = await res.json();
    if (!Array.isArray(j.data)) throw new Error(`${market}: ${JSON.stringify(j).slice(0, 200)}`);
    out.push(...j.data.map((row) => ({ row, market, tv: Object.fromEntries(KEYS.map((k, i) => [k, row.d[i]])) })));
    if (j.data.length < 1000) return out;
  }
}

/* Mit Region, sonst verdeckt Balfour Beatty (LSE:BBY) die US-Aktie Best Buy (NYSE:BBY). */
const keyOf = (symbol, exchange) => `${regionOf(exchange)}:${String(symbol ?? '').toUpperCase().replace(/[._]/g, '')}`;

/** Reine Logik: Treffer mit Score und Substanz, beste zuerst. `known` = Set aus keyOf je Bucket-Titel. */
export function pick(rows, { known = new Set(), excl, focus, rules = RULES } = {}) {
  const hits = [];
  for (const r of rows) {
    const t = r.tv, [ex, ...s] = r.row.s.split(':'), symbol = s.join(':').toUpperCase();
    const turnover = (t.volume ?? 0) * (t.close ?? 0) / (t.currency === 'GBX' ? 100 : 1);
    if (!(t.atrp >= rules.minAtrp) || turnover < rules.minTurnover) continue;
    if (t.high > 0 && t.sma200 > 0 && t.close < t.sma200 && t.close <= t.high * (1 - rules.knife / 100)) continue;
    const c = { symbol, exchange: ex, name: t.description, sector: t.sector, sub_sector: t.industry, tv_data: t };
    const a = computeScoreNeu(c, SCORE_REF), b = computeSubstanz(c, SCORE_REF);
    if (a.total == null || b.total == null || a.proxy || b.proxy || a.total < rules.min || b.total < rules.min) continue;
    if (/^meta platforms/i.test(t.description ?? '') || excludedBy(c, excl) || !inFocus(c, focus)) continue;
    hits.push({ ...r, symbol, score: a.total, sub: b.total, known: known.has(keyOf(symbol, ex)), einmaleffekt: t.net_margin_ttm > t.operating_margin_ttm });
  }
  return hits.sort((x, y) => Math.min(y.score, y.sub) - Math.min(x.score, x.sub) || y.score + y.sub - x.score - x.sub);
}

async function knownSymbols() {
  const url = String(process.env.DISCOVERY_BACKEND_URL ?? '').replace(/\/$/, ''), secret = process.env.DISCOVERY_SECRET ?? '';
  if (!url || !secret) throw new Error('DISCOVERY_BACKEND_URL / DISCOVERY_SECRET not set');
  const set = new Set();
  for (const blob_type of ['watch', 'archive', 'inbox']) {
    const res = await fetch(`${url}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret }, body: JSON.stringify({ op: 'read', blob_type }) });
    const j = await res.json();
    if (!res.ok || !j?.ok || !Array.isArray(j.data?.candidates)) throw new Error(`storage ${blob_type}: ${j?.error ?? res.status}`);
    for (const c of j.data.candidates) set.add(keyOf(c.symbol, c.exchange));
  }
  return set;
}

export async function fetchCandidates() {
  const dry = process.env.DRY_PRINT === '1', max = /^\d+$/.test(process.env.MAX ?? '') ? Number(process.env.MAX) : RULES.max;
  const known = dry ? new Set() : await knownSymbols();
  const rows = await scan('america', RULES.capUS);
  for (const m of EU) rows.push(...await scan(m, RULES.capEU));
  const hits = pick(rows, { known, excl: loadExclusions(), focus: loadFocus() });
  const out = [], noLs = [];
  const add = (h, signal, info) => {
    const [c] = rowsToCandidates([h.row], { market: h.market, columns: COLUMNS, presetId: 'market-scan', presetLabel: 'Marktlauf', filter: [] });
    if (!c) return;
    c.isin = h.tv.isin;
    if (YAHOO[h.market]) { c.yahoo_symbol = `${c.symbol}${YAHOO[h.market]}`; c.links = buildLinks({ exchange: c.exchange, symbol: c.symbol, yahooSymbol: c.yahoo_symbol }); }
    Object.assign(c.sources[0], { adapter: 'market-scan', raw_signal: { ...signal, sector: h.tv.sector, industry: h.tv.industry }, info_snippet: info });
    out.push(c);
  };
  // Vom KI-Team ausgewählte Titel (SYMBOLS=NASDAQ:ABC,XETR:XYZ) ohne Mindestwerte; LS-Prüfung und Sperrliste gelten trotzdem.
  const want = new Set(String(process.env.SYMBOLS ?? '').toUpperCase().split(/[\s,]+/).filter(Boolean));
  for (const r of rows.filter((x) => want.has(x.row.s.toUpperCase()))) {
    const [ex, sym] = r.row.s.split(':');
    if (known.has(keyOf(sym, ex))) continue;
    if (await lsTradable({ isin: r.tv.isin }) !== true) { noLs.push(sym); continue; }
    add(r, { team: true }, 'KI-Team: für das Musterdepot ausgewählt');
  }
  const team = out.length;
  for (const h of hits.filter((x) => !x.known && !want.has(x.row.s.toUpperCase()))) {
    if (out.length - team >= max) break;
    if (await lsTradable({ isin: h.tv.isin }) !== true) { noLs.push(h.symbol); continue; }
    add(h, { score: h.score, substanz: h.sub, rank: out.length - team + 1, einmaleffekt: h.einmaleffekt }, `Marktlauf: Score ${h.score} · Substanz ${h.sub}${h.einmaleffekt ? ' · Einmaleffekt möglich' : ''}`);
  }
  log('info', 'market-scan: ready', { universe: rows.length, treffer: hits.length, in_app: hits.filter((x) => x.known).length, ohne_ls: noLs, team, count: out.length });
  return out;
}

if (process.env.DRY_PRINT === '1' && process.argv[1]?.endsWith('market-scan.js')) {
  for (const c of await fetchCandidates()) console.log(c.exchange, c.symbol, c.yahoo_symbol, c.isin, c.name, '|', c.sources[0].info_snippet);
}
