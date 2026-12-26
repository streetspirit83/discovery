/** Abrufe des Themen-Signals: TradingView-Scanner und ETF-Bestände. Alles frei und ohne Schlüssel, direkt aus der Action. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchRetry } from '../lib/fetch-retry.mjs';
import { MARKET_GROUP_BY_SLUG } from '../../ui/lib/tv-fields.js';

const UA = { 'User-Agent': 'Mozilla/5.0' };
const COLS = { name: 'description', isin: 'isin', sector: 'sector', sub: 'industry', cap: 'market_cap_basic', close: 'close', sma200: 'SMA200',
  p1: 'Perf.1M', p3: 'Perf.3M', p6: 'Perf.6M', g: 'total_revenue_yoy_growth_ttm', gq: 'total_revenue_yoy_growth_fq', su: 'revenue_surprise_percent_fq' };
export const MIN_CAP = 1e9;

async function scan(endpoint, markets, extra) {
  const res = await fetchRetry(`https://scanner.tradingview.com/${endpoint}/scan`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...UA },
    body: JSON.stringify({ markets, columns: Object.values(COLS), sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 5000],
      filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true },
        { left: 'market_cap_basic', operation: 'greater', right: MIN_CAP }, ...extra] }),
  }, { idempotent: true, label: `scanner ${endpoint}` });
  const j = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(j?.data)) throw new Error(`Scanner ${endpoint}: ${j?.error ?? res.status}`);
  const keys = Object.keys(COLS);
  return j.data.map(({ s, d }) => Object.fromEntries([['s', s], ...keys.map((k, i) => [k, d[i]])]));
}
/** Hauptlistings ab 1 Mrd. USD: USA und Europa-Gruppe des Screeners. */
export async function fetchUniverse() {
  const rows = [...await scan('america', ['america'], [{ left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] }]),
    ...await scan('global', MARKET_GROUP_BY_SLUG.get('europe').markets, [])];
  return [...new Map(rows.map((r) => [r.s, r])).values()];
}

/**
 * ETF → Thema, nur wo der Fonds das Thema eng trifft. Bewusst nicht dabei: ITB (viele Baumärkte und Zulieferer), XTN/IYT (Fluglinien, Bahn),
 * IDEF (Software und Raumfahrt), IBLC (AMD, IBM, Mastercard), Robotik-ETF (KI, Chips), Strominfrastruktur (viele Versorger).
 */
export const ETFS = [
  { theme: 'chips', id: 'SOXX', ishares: '239705/ishares-semiconductor-etf' }, { theme: 'chips', id: 'XSD' },
  { theme: 'cybersecurity', id: 'IHAK', ishares: '307352/ishares-cybersecurity-and-tech-etf' },
  { theme: 'saas', id: 'IGV', ishares: '239771/ishares-expanded-tech-software-sector-etf' }, { theme: 'saas', id: 'XSW' },
  { theme: 'renewables', id: 'ICLN', ishares: '239738/ishares-global-clean-energy-etf' },
  { theme: 'gold-silver', id: 'RING', ishares: '239654/ishares-msci-global-gold-miners-etf' },
  { theme: 'copper', id: 'ICOP', ishares: '332280/ishares-copper-and-metals-mining-etf' },
  { theme: 'lithium', id: 'ILIT', ishares: '332281/ishares-lithium-miners-and-producers-etf' },
  { theme: 'ev', id: 'IDRV', ishares: '307332/ishares-self-driving-ev-and-tech-etf' },
  { theme: 'aerospace', id: 'XAR' }, { theme: 'small-molecule', id: 'XBI' }, { theme: 'retail-banking', id: 'KRE' },
  { theme: 'oil-services', id: 'XES' }, { theme: 'oil-services', id: 'IEZ', ishares: '239518/ishares-u-s-oil-equipment-services-etf' },
  { theme: 'oil-gas', id: 'XOP' }, { theme: 'oil-gas', id: 'IEO', ishares: '239517/ishares-u-s-oil-gas-exploration-production-etf' },
];

export function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

/** iShares-CSV → {asOf, rows:[{ticker, name, us}]}. */
export function parseIshares(text) {
  const rows = parseCsv(text.replace(/^\ufeff/, ''));
  const at = rows.findIndex((r) => r[0] === 'Ticker');
  if (at < 0) throw new Error('keine Bestandsliste (Aufbau geändert?)');
  const ix = (n) => rows[at].indexOf(n);
  return { asOf: rows.find((r) => /^Fund Holdings as of/.test(r[0]))?.[1] ?? null,
    rows: rows.slice(at + 1).filter((r) => r[ix('Asset Class')] === 'Equity').map((r) => ({ ticker: r[ix('Ticker')], name: r[ix('Name')], us: r[ix('Location')] === 'United States' })) };
}

const unxml = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
/** State-Street-XLSX (ein Blatt) → {asOf, rows:[{ticker, name, cusip, us}]}; `unzip` ist auf den Runnern vorhanden. */
export function parseSpdr(buf) {
  const dir = mkdtempSync(join(tmpdir(), 'spdr-'));
  try {
    const f = join(dir, 'h.xlsx'); writeFileSync(f, buf);
    const part = (p) => { try { return execFileSync('unzip', ['-p', f, p], { maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch { return ''; } };
    const shared = [...part('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml(m[1]));
    const rows = [...part('xl/worksheets/sheet1.xml').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((m) => {
      const o = {};
      for (const [, attrs, body] of m[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const c = /r="([A-Z]+)/.exec(attrs)?.[1]; const v = unxml(/<(?:v|is)>([\s\S]*?)<\/(?:v|is)>/.exec(body ?? '')?.[1] ?? '');
        if (c) o[c] = /t="s"/.test(attrs) ? shared[Number(v)] : v;
      }
      return o;
    });
    const at = rows.findIndex((r) => r.A === 'Name' && r.B === 'Ticker');
    if (at < 0) throw new Error('keine Bestandsliste (Aufbau geändert?)');
    return { asOf: rows.find((r) => /^As of/.test(r.B ?? ''))?.B.slice(6) ?? null,
      rows: rows.slice(at + 1).filter((r) => r.A && r.B && r.B !== '-').map((r) => ({ name: r.A, ticker: r.B, cusip: r.C, us: true })) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const nameKey = (x) => String(x ?? '').toLowerCase().replace(/\badr\b.*$/, '').replace(/\b(inc|corp|corporation|plc|ltd|limited|ag|sa|se|nv|spa|ab|asa|oyj|class [a-z]|co|holdings?|company|group|the|as)\b/g, '').replace(/[^a-z0-9]/g, '');
const tick = (x) => String(x ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Ordnet ETF-Zeilen den Titeln zu: CUSIP aus der US-ISIN, US-Ticker, sonst Firmenname. */
export function matcherOf(titles) {
  const cusip = new Map(), us = new Map(), name = new Map();
  for (const t of titles) {
    if (t.isin?.startsWith('US')) cusip.set(t.isin.slice(2, 11), t.s);
    if (/^(NASDAQ|NYSE|AMEX):/.test(t.s)) us.set(tick(t.s.split(':')[1]), t.s);
    const k = nameKey(t.name); if (k.length > 3 && !name.has(k)) name.set(k, t.s);
  }
  return (r) => cusip.get(r.cusip) ?? (r.us ? us.get(tick(r.ticker)) : null) ?? name.get(nameKey(r.name)) ?? null;
}

/** Alle ETF-Bestände. `prev` = {id:{as_of, day, s[]}} vom letzten Erfolg, gilt bei einem Ausfall höchstens 60 Tage weiter. */
export async function fetchEtfs(titles, { prev = {}, day, log = console.warn } = {}) {
  const match = matcherOf(titles); const store = {}; const themes = {};
  for (const e of ETFS) {
    try {
      const url = e.ishares ? `https://www.ishares.com/us/products/${e.ishares}/latest-holdings.csv`
        : `https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-${e.id.toLowerCase()}.xlsx`;
      const res = await fetchRetry(url, { headers: UA }, { idempotent: true, label: e.id });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const h = e.ishares ? parseIshares(await res.text()) : parseSpdr(Buffer.from(await res.arrayBuffer()));
      const s = [...new Set(h.rows.map(match).filter(Boolean))];
      if (h.rows.length < 10 || !s.length) throw new Error(`nur ${h.rows.length} Zeilen, ${s.length} zugeordnet`);
      store[e.id] = { as_of: h.asOf, day, n: h.rows.length, s };
    } catch (err) {
      const p = prev[e.id];
      if (p && (Date.parse(day) - Date.parse(p.day)) / 864e5 <= 60) { store[e.id] = p; log(`ETF ${e.id}: ${err.message} – Bestand vom ${p.day} gilt weiter`); }
      else { log(`ETF ${e.id}: ${err.message} – Thema ${e.theme} ohne diesen ETF`); continue; }
    }
    themes[e.theme] = new Set([...(themes[e.theme] ?? []), ...store[e.id].s]);
  }
  return { store, themes };
}
