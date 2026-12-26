/**
 * Insider buy adapter – SEC EDGAR Form 4 filings
 *
 * Replaces openinsider.com scraping (blocked on cloud IPs).
 * Fetches P-Purchase Form 4 filings directly from SEC EDGAR.
 * Filters: value ≥ $500K, Form 4 of the last 4 business days (EDGAR daily index, since 26.12.2026).
 */

import { v4 as uuidv4 } from 'uuid';
import { buildLinks } from './_shared/link-builder.js';
import { parseFormIndex, indexDays, indexUrl } from './_shared/edgar-index.js';

const log = (level, msg, data = {}) =>
  process.stdout.write(
    JSON.stringify({ level, msg, ts: new Date().toISOString(), ...data }) + '\n',
  );

// SEC requires identifying User-Agent per their automated-access policy: Repo-Variable SEC_USER_AGENT (wie tools/monitor-report/sec.mjs)
const SEC_HEADERS = {
  'User-Agent': process.env.SEC_USER_AGENT || 'DiscoveryWorkspace/1.0',
  Accept: 'application/json, text/plain, */*',
};

const MIN_VALUE_USD = 500_000;  // lowered from $1M to surface more meaningful buys
// Seit 26.12.2026 EDGAR-Tagesindex statt EFTS-Volltextsuche (EFTS antwortete am 23. und 25.12. mit 500).
// Der Lauf ist Mo/Mi/Fr: 4 Handelstage zurück decken die Lücke übers Wochenende; ältere sind schon importiert (append dedupliziert).
const INDEX_DAYS = 4;
const MAX_FILINGS = 2500;   // ≈ 450 Form 4 je Handelstag
const DELAY_MS = 120;       // SEC: höchstens 10 Abrufe je Sekunde
const RETRIES = 3;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Abruf mit Wiederholung bei Netzfehlern, 429 und 5xx (Pausen 2 s, 6 s). 404 kommt sofort zurück. */
async function secFetch(url, headers = SEC_HEADERS) {
  let last;
  for (let i = 0; i < RETRIES; i++) {
    try {
      const res = await fetch(url, { headers });
      if (res.ok || res.status === 404 || (res.status < 500 && res.status !== 429)) return res;
      last = new Error(`HTTP ${res.status}`);
    } catch (e) { last = e; }
    if (i < RETRIES - 1) await sleep(2000 * (i * 2 + 1));
  }
  throw last;
}

// Matches content between XML tags, including multi-line values
function xmlTag(xml, tag) {
  return (xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`)) ?? [])[1]?.trim();
}

// Matches <tag>\s*<value>…</value> pattern used in Form 4 amount fields
function xmlValue(xml, tag) {
  return (xml.match(new RegExp(`<${tag}>[\\s\\S]*?<value>([\\s\\S]*?)<\\/value>`)) ?? [])[1]?.trim();
}

/** Form-4-Meldungen der letzten INDEX_DAYS Börsentage aus dem EDGAR-Tagesindex (`_shared/edgar-index.js`), neueste zuerst. */
async function searchForm4s() {
  const all = [];
  let found = 0;
  for (const day of indexDays(INDEX_DAYS)) {
    if (found >= INDEX_DAYS || all.length >= MAX_FILINGS) break;
    const res = await secFetch(indexUrl(day), { ...SEC_HEADERS, Accept: 'text/plain, */*' });
    await sleep(DELAY_MS);
    const text = await res.text();
    // Fehlender Index (Feiertag, noch nicht erschienen): 404 oder S3-„AccessDenied“ (gemessen 26.12.2026 für den 24. und 25.12.).
    // Ein 403 ohne diese Kennung ist eine Sperre (fehlender User-Agent) und bricht ab.
    if (res.status === 404 || (res.status === 403 && text.includes('<Code>AccessDenied</Code>'))) { log('info', 'edgar: no daily index', { day }); continue; }
    if (!res.ok) throw new Error(`EDGAR daily index ${day}: HTTP ${res.status}`);
    const rows = parseFormIndex(text);
    log('info', 'edgar: daily index', { day, form4: rows.length });
    all.push(...rows);
    found++;
  }
  if (!found) throw new Error('EDGAR daily index: kein Tagesindex gefunden');
  log('info', 'edgar: filings', { days: found, total: all.length, using: Math.min(all.length, MAX_FILINGS) });
  return all.slice(0, MAX_FILINGS);
}

/**
 * Fetch a Form 4 submission (full .txt, contains the ownershipDocument XML) and extract purchase transactions.
 */
async function parseForm4(path) {
  const res = await secFetch(`https://www.sec.gov/Archives/${path}`, { ...SEC_HEADERS, Accept: 'text/plain, text/xml, */*' });
  if (!res.ok) return null;
  const xml = await res.text();

  const issuerTicker = xmlTag(xml, 'issuerTradingSymbol');
  // Fonds ohne Börsennotiz melden „NONE“ oder „N/A“ (gemessen 26.12.2026: Blackstone-, Brookfield-Kreditfonds)
  if (!issuerTicker || !/^[A-Za-z][A-Za-z0-9.-]{0,9}$/.test(issuerTicker.trim()) || /^(NONE|NA)$/i.test(issuerTicker.trim())) return null;

  const issuerName = xmlTag(xml, 'issuerName');
  const issuerCik = xmlTag(xml, 'issuerCik');
  const insiderName = xmlTag(xml, 'rptOwnerName');
  const insiderTitle = xmlTag(xml, 'officerTitle');

  const purchases = [];
  const re = /<nonDerivativeTransaction>([\s\S]*?)<\/nonDerivativeTransaction>/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const block = m[1];
    if (xmlTag(block, 'transactionCode') !== 'P') continue;
    if (xmlValue(block, 'transactionAcquiredDisposedCode') !== 'A') continue;

    const shares = parseFloat(xmlValue(block, 'transactionShares') ?? '0') || 0;
    const price = parseFloat(xmlValue(block, 'transactionPricePerShare') ?? '0') || 0;
    const value = shares * price;
    const date = xmlValue(block, 'transactionDate');

    if (value >= MIN_VALUE_USD) purchases.push({ shares, price, value, date });
  }

  return { issuerTicker: issuerTicker.toUpperCase(), issuerName, issuerCik, insiderName, insiderTitle, purchases };
}

// Cache per issuer CIK to avoid redundant fetches
const exchangeCache = new Map();

async function resolveExchange(issuerCik) {
  if (exchangeCache.has(issuerCik)) return exchangeCache.get(issuerCik);
  const cik10 = String(parseInt(issuerCik, 10)).padStart(10, '0');
  const res = await secFetch(`https://data.sec.gov/submissions/CIK${cik10}.json`);
  const exchange = res.ok ? ((await res.json()).exchanges?.[0] ?? 'NASDAQ') : 'NASDAQ';
  exchangeCache.set(issuerCik, exchange);
  return exchange;
}

export async function fetchCandidates() {
  const hits = await searchForm4s();

  const byTicker = new Map();

  for (const hit of hits) {
    const { accessionNo, path, fileDate } = hit;
    const src = { file_date: fileDate };

    await sleep(DELAY_MS);
    let form4;
    try {
      form4 = await parseForm4(path);
    } catch (e) {
      log('debug', 'edgar: parse failed', { accessionNo, error: e.message });
      continue;
    }
    if (!form4 || form4.purchases.length === 0) continue;

    const { issuerTicker, issuerName, issuerCik, insiderName, insiderTitle, purchases } = form4;

    let exchange = 'NASDAQ';
    if (issuerCik) {
      await sleep(DELAY_MS);
      exchange = await resolveExchange(issuerCik).catch(() => 'NASDAQ');
    }

    for (const p of purchases) {
      if (!byTicker.has(issuerTicker)) {
        byTicker.set(issuerTicker, { name: issuerName, exchange, insiders: [] });
      }
      byTicker.get(issuerTicker).insiders.push({
        name: insiderName, title: insiderTitle,
        ...p, filingDate: src.file_date, accessionNo,
      });
    }
  }

  log('info', 'edgar: qualified tickers', { count: byTicker.size });
  if (byTicker.size === 0) return [];

  const now = new Date().toISOString();
  return [...byTicker.entries()].map(([ticker, data]) => ({
    id: uuidv4(),
    symbol: ticker,
    exchange: data.exchange,
    yahoo_symbol: ticker,
    isin: null,
    name: data.name,
    sources: data.insiders.map((ins) => ({
      adapter: 'openinsider',
      source_url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${ticker}&type=4&dateb=&owner=include&count=10`,
      discovered_at: now,
      signal_type: 'insider_buy',
      raw_signal: {
        ticker, company: data.name,
        insider_name: ins.name, insider_title: ins.title,
        trade_date: ins.date, filing_date: ins.filingDate,
        price: ins.price, qty: ins.shares, value: ins.value,
      },
      info_snippet: `${ins.title || 'Insider'} ${ins.name} bought ${ins.shares.toLocaleString()} shares at $${ins.price.toFixed(2)} (${ins.value >= 1e6 ? `$${(ins.value / 1e6).toFixed(1)}M` : `$${Math.round(ins.value / 1e3)}K`})`,
    })),
    links: buildLinks({ exchange: data.exchange, symbol: ticker, yahooSymbol: ticker }),
    workspace_state: 'new',
    notes: '',
    enrichment: null,
    first_discovered_at: now,
    last_updated_at: now,
  }));
}
