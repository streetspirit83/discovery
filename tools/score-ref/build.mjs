/**
 * Vergleichstabellen für „Score neu“ und „Substanz“ neu bauen (ui/lib/score-ref.js).
 *
 *   node tools/score-ref/build.mjs          schreibt ui/lib/score-ref.js
 *   node tools/score-ref/build.mjs --dry    zeigt nur die Eckwerte
 *
 * Quelle: TradingView-Scanner, direkt. USA ab 1 Mrd. USD Börsenwert, Europa ab 500 Mio. USD, nur Aktien an ihrer
 * Hauptbörse. Momentum je Region, Zahlen und Substanz gegen US-Firmen ohne Finanzwerte (so getestet am 24.12.2026).
 * Jede Tabelle hat 101 Stützstellen (0 … 100 %). Danach `?v=` von score-ref.js hochzählen (Kette bis index.html).
 */
import fs from 'node:fs';
import { momentumRaw, momentumShortRaw, zahlenInputs, substanzInputs, rankIn, SUB_KEYS } from '../../ui/lib/score-neu.js';

const FIELDS = {
  name: 'name', sector: 'sector', type: 'type', market_cap: 'market_cap_basic', close: 'close',
  perf_1m: 'Perf.1M', perf_3m: 'Perf.3M', perf_6m: 'Perf.6M', perf_y: 'Perf.Y', perf_all: 'Perf.All', atrp: 'ATRP',
  return_on_invested_capital: 'return_on_invested_capital', free_cash_flow_ttm: 'free_cash_flow_ttm', total_assets_fq: 'total_assets_fq',
  share_buyback_ratio_fy: 'share_buyback_ratio_fy', price_revenue_ttm: 'price_revenue_ttm', net_margin_ttm: 'net_margin_ttm',
  free_cash_flow_margin_ttm: 'free_cash_flow_margin_ttm', net_income_yoy_growth_fq: 'net_income_yoy_growth_fq',
  total_revenue_yoy_growth_fq: 'total_revenue_yoy_growth_fq', total_revenue_yoy_growth_ttm: 'total_revenue_yoy_growth_ttm',
};
const KEYS = Object.keys(FIELDS);
const EU = ['germany', 'uk', 'france', 'netherlands', 'belgium', 'portugal', 'italy', 'spain', 'austria', 'sweden', 'switzerland', 'denmark', 'norway', 'finland'];

async function scan(market, minCap) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`https://scanner.tradingview.com/${market}/scan`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markets: [market], columns: Object.values(FIELDS), range: [from, from + 1000], sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }, { left: 'market_cap_basic', operation: 'greater', right: minCap }] }),
    });
    const j = await res.json();
    if (!Array.isArray(j.data)) throw new Error(`${market}: ${JSON.stringify(j).slice(0, 200)}`);
    out.push(...j.data.map((r) => Object.fromEntries(KEYS.map((k, i) => [k, r.d[i]]))));
    if (j.data.length < 1000) return out;
  }
}

const grid = (vals) => {
  const s = vals.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (s.length < 200) throw new Error(`Zu wenig Werte: ${s.length}`);
  return Array.from({ length: 101 }, (_, i) => Number(s[Math.round((i / 100) * (s.length - 1))].toPrecision(4)));
};

const us = await scan('america', 1e9);
const eu = [];
for (const m of EU) eu.push(...await scan(m, 5e8));
const nf = us.filter((t) => t.sector !== 'Finance');
const ref = { mom: { US: grid(us.map(momentumRaw)), EU: grid(eu.map(momentumRaw)) } };
// Kurze Historie: Tabellen je Zeitraum, nur aus Titeln mit vollem Jahr.
const full = (l) => l.filter((t) => momentumRaw(t) != null);
const short = (f, ex) => ({ US: grid(full(us).map((t) => momentumShortRaw(t, f, ex))), EU: grid(full(eu).map((t) => momentumShortRaw(t, f, ex))) });
const extra = { mom6: short('perf_6m', true), mom3: short('perf_3m', true), mom1: short('perf_1m', false) };
const inputs = nf.map((t) => ({ ...zahlenInputs(t), ...substanzInputs(t) }));
for (const k of Object.keys(inputs[0])) ref[k] = grid(inputs.map((x) => x[k]).filter((v) => v != null));
const raw = inputs.map((x) => {
  const part = (keys) => { const r = keys.map((k) => rankIn(ref[k], x[k])).filter((v) => v != null); return r.length >= 2 ? r.reduce((a, b) => a + b, 0) / r.length : null; };
  const a = part(SUB_KEYS.firma), b = part(SUB_KEYS.preis);
  return a == null || b == null ? null : (a + b) / 2;
}).filter((v) => v != null);
ref.substanz = grid(raw);
const med = (list) => { const s = list.map((t) => t.atrp).filter((v) => v > 0).sort((a, b) => a - b); return Number(s[s.length >> 1].toFixed(2)); };
const atrp = { US: med(us), EU: med(eu) };
const n = { US: us.filter((t) => momentumRaw(t) != null).length, EU: eu.filter((t) => momentumRaw(t) != null).length, substanz: raw.length };
const day = new Date().toISOString().slice(0, 10);
console.log(day, JSON.stringify(n), 'ATRP', JSON.stringify(atrp), 'Momentum-Median', ref.mom.US[50], ref.mom.EU[50]);
if (!process.argv.includes('--dry')) {
  const row = (k, v) => `  ${k}: [${v.join(',')}],`;
  fs.writeFileSync(new URL('../../ui/lib/score-ref.js', import.meta.url), `/** Vergleichstabellen für lib/score-neu.js, gebaut mit tools/score-ref/build.mjs. Nicht von Hand ändern. */
export const SCORE_REF = {
  date: '${day}',
  n: ${JSON.stringify(n)},
  atrp: ${JSON.stringify(atrp)},
  mom: {
  ${row('US', ref.mom.US)}
  ${row('EU', ref.mom.EU)}
  },
${Object.entries(extra).map(([k, v]) => `  ${k}: {\n  ${row('US', v.US)}\n  ${row('EU', v.EU)}\n  },`).join('\n')}
${Object.entries(ref).filter(([k]) => k !== 'mom').map(([k, v]) => row(k, v)).join('\n')}
};
`);
}
