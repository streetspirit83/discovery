/**
 * Vorauswahl für die Sitzung des KI-Teams (docs/KI_TEAM.md): node tools/ki-team/scan.mjs > kandidaten.json
 * Rechnet den ganzen Markt mit dem Code der App und gibt drei Listen aus, nur Titel von Lang & Schwarz:
 *   trade      Handelsregel „günstig“, Substanz über 20 oder Finanzwert, nach Score
 *   anlage     Score und Substanz ab 67, kein fallendes Messer, nach dem schwächeren Wert
 *   spekulativ Chance auf +20 % in 15 Handelstagen nach move-odds.js, Aufwärtstrend, ATRP ab 5, nach Chance
 * Die Richtung der SMA200 ist aus der letzten Tagesänderung hochgerechnet. Nur lesen, speichert nichts.
 */
import { computeScoreNeu, computeSubstanz } from '../../ui/lib/score-neu.js';
import { SCORE_REF as REF } from '../../ui/lib/score-ref.js';
import { tradeRule } from '../../ui/lib/trade-rules.js';
import { moveOdds } from '../../ui/lib/move-odds.js';
import { loadExclusions, excludedBy, loadFocus, inFocus, lsTradable } from '../auto-rotation/hard-filter.mjs';

const F = { description: 'description', sector: 'sector', industry: 'industry', isin: 'isin', currency: 'currency', market_cap: 'market_cap_basic', close: 'close',
  perf_w: 'Perf.W', perf_1m: 'Perf.1M', perf_3m: 'Perf.3M', perf_6m: 'Perf.6M', perf_y: 'Perf.Y', perf_all: 'Perf.All', atrp: 'ATRP', sma200: 'SMA200', sma200_prev: 'SMA200[1]', sma50: 'SMA50', rsi: 'RSI',
  price_52_week_high: 'price_52_week_high', return_on_invested_capital: 'return_on_invested_capital', free_cash_flow_ttm: 'free_cash_flow_ttm', total_assets_fq: 'total_assets_fq',
  share_buyback_ratio_fy: 'share_buyback_ratio_fy', price_revenue_ttm: 'price_revenue_ttm', net_margin_ttm: 'net_margin_ttm', operating_margin_ttm: 'operating_margin_ttm', free_cash_flow_margin_ttm: 'free_cash_flow_margin_ttm',
  net_income_yoy_growth_fq: 'net_income_yoy_growth_fq', total_revenue_yoy_growth_fq: 'total_revenue_yoy_growth_fq', total_revenue_yoy_growth_ttm: 'total_revenue_yoy_growth_ttm',
  pe: 'price_earnings_ttm', net_debt: 'net_debt_fq', ebitda: 'ebitda_ttm', earnings_next_date: 'earnings_release_next_date', price_target_average: 'price_target_average', volume: 'average_volume_30d_calc' };
const K = Object.keys(F), EU = ['germany', 'uk', 'france', 'netherlands', 'belgium', 'portugal', 'italy', 'spain', 'austria', 'sweden', 'switzerland', 'denmark', 'norway', 'finland'];
async function scan(market, cap) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const j = await (await fetch(`https://scanner.tradingview.com/${market}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ markets: [market], columns: Object.values(F), range: [from, from + 1000],
      sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }, { left: 'market_cap_basic', operation: 'greater', right: cap }] }) })).json();
    if (!Array.isArray(j.data)) throw new Error(`${market}: ${JSON.stringify(j).slice(0, 200)}`);
    out.push(...j.data.map((r) => ({ ticker: r.s, tv: Object.fromEntries(K.map((k, i) => [k, r.d[i]])) })));
    if (j.data.length < 1000) return out;
  }
}
const q = (l, k, p) => { const s = l.map((r) => r.tv[k]).filter(Number.isFinite).sort((a, b) => a - b); return s[Math.round(p * (s.length - 1))]; };
const regime = (l, cap, label) => { const b = l.filter((r) => r.tv.market_cap >= cap), s = b.filter((r) => r.tv.sma200 > 0);
  return { label, name: label, dist: null, weak: false, breadth: s.filter((r) => r.tv.close > r.tv.sma200).length / s.length * 100, p3hi: q(b, 'perf_3m', 2 / 3), p3mid: q(b, 'perf_3m', 0.5), pwlo: q(b, 'perf_w', 1 / 3) }; };
const us = await scan('america', 1e9), eu = []; for (const m of EU) eu.push(...await scan(m, 5e8));
const ex = loadExclusions(), focus = loadFocus(), all = [], lage = {};
for (const [region, rows, cap] of [['USA', us, 2e9], ['Europa', eu, 1e9]]) {
  const m = lage[region] = regime(rows, cap, region);
  for (const r of rows) {
    const t = r.tv, [exchange, ...s] = r.ticker.split(':'), step = t.sma200 > 0 && t.sma200_prev > 0 ? (t.sma200 / t.sma200_prev - 1) * 20 : null;
    if (step != null) t.sma_hist = Array.from({ length: 22 }, (_, i) => [0, 0, 0, 0, t.sma200 / (1 + step * i / 20)]);
    const c = { symbol: s.join(':'), exchange, name: t.description, sector: t.sector, sub_sector: t.industry, tv_data: t };
    if (/^meta platforms/i.test(t.description ?? '') || excludedBy(c, ex) || !inFocus(c, focus)) continue;
    const a = computeScoreNeu(c, REF), b = computeSubstanz(c, REF), rule = tradeRule(c, m), o = moveOdds(c), umsatz = (t.volume ?? 0) * (t.close ?? 0) / (t.currency === 'GBX' ? 100 : 1);
    if (a.total == null || a.proxy || !(t.atrp >= 0.8) || umsatz < 2e6) continue;
    const { sma_hist, sma200_prev, ...kennzahlen } = t;
    all.push({ ticker: r.ticker, region, score: a.total, momentum: a.momentum, substanz: b.total, firma: b.firma ?? null, preis: b.preis ?? null, regel: rule?.key, bereich: rule?.range ?? null, chance20: o?.up, risiko20: o?.down, tagesumsatz: Math.round(umsatz),
      einmaleffekt: t.net_margin_ttm > t.operating_margin_ttm, zahlen: t.earnings_next_date ? new Date(t.earnings_next_date * 1000).toISOString().slice(0, 10) : null, ...kennzahlen });
  }
}
async function top(list, n) { const out = []; for (const x of list) { if (out.length >= n) break; if (await lsTradable({ isin: x.isin }) === true) out.push(x); } return out; }
const weak = (x) => Math.min(x.score, x.substanz), up = (x) => x.close > x.sma200 && x.perf_3m > 0;
console.log(JSON.stringify({ stand: new Date().toISOString(), lage,
  trade: await top(all.filter((x) => x.regel === 'go' && (x.substanz > 20 || x.sector === 'Finance')).sort((a, b) => b.score - a.score), 20),
  anlage: await top(all.filter((x) => x.substanz >= 67 && x.score >= 67 && !['knife', 'trend'].includes(x.regel)).sort((a, b) => weak(b) - weak(a)), 20),
  spekulativ: await top(all.filter((x) => x.atrp >= 5 && x.score >= 60 && up(x) && x.tagesumsatz >= 1e7).sort((a, b) => b.chance20 - a.chance20), 20) }, null, 1));
