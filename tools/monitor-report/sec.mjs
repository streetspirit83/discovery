/**
 * SEC-Pflichtmeldungen im Monitor-Lauf (Ein-/Ausgabe; Logik in ui/lib/sec-filings.js).
 *
 * Ziel: US-Titel aus der Watchlist und alle ★-Depottitel. Je Titel ein Abruf von
 * data.sec.gov/submissions – höchstens ~8 je Sekunde (SEC erlaubt 10). Ergebnis:
 *   - block  → `sec_filings` im Bericht (Meldungen seit `since`, für Briefing und Doc)
 *   - byKey  → je Titel die Meldungen der letzten 60 Tage, landet im analyst-Blob (`sec`)
 *              und erscheint in der App im News-Tab.
 * Fehler kosten nur diesen Block, nie den Bericht.
 *
 * User-Agent: Die SEC bittet um eine Kontaktangabe. Sie kommt aus der Repo-Variable
 * SEC_USER_AGENT (Workflow monitor-report.yml), sonst ein schlichter Name.
 */

import { cikMap, filingsFrom, filingLabel, filingTone, secTicker, SEC_US_EXCHANGES } from '../../ui/lib/sec-filings.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';

const SEC_HEADERS = { 'User-Agent': process.env.SEC_USER_AGENT || 'DiscoveryWorkspace/1.0', Accept: 'application/json' };
const BATCH = 4;
const PAUSE_MS = 550;
const KEEP_DAYS = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const keyOf = (c) => `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange || ''}`;
const isStar = (c) => !!(c.in_portfolio || Number(c.mk_shares) > 0);
const dayMinus = (iso, days) => new Date(Date.parse(`${iso}T12:00:00Z`) - days * 864e5).toISOString().slice(0, 10);

/** Ziel-Titel: US-Börse und (Watchlist oder ★). */
export function secTargets(cands) {
  return cands.filter((c) => SEC_US_EXCHANGES.has(String(normalizeExchange(c.exchange) || c.exchange || '').toUpperCase())
    && (c._bucket === 'watch' || isStar(c)));
}

async function getJson(url, fetchFn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetchFn(url, { headers: SEC_HEADERS });
    if (res.status === 404) return null;                      // keine SEC-Meldepflicht
    if (res.ok) return res.json();
    if (attempt === 0 && (res.status === 429 || res.status >= 500)) { await sleep(2000); continue; }
    throw new Error(`HTTP ${res.status}`);
  }
  return null;
}

/**
 * @param cands  Kandidaten nach applyMerklisteEntries (für ★)
 * @param tradingDay  Handelstag des Berichts; `since` = 3 Kalendertage davor
 */
export async function collectSec(cands, tradingDay, { fetchFn = fetch, log = console.log } = {}) {
  const since = dayMinus(tradingDay, 3);
  const keepSince = dayMinus(tradingDay, KEEP_DAYS);
  const targets = secTargets(cands);
  const ciks = cikMap(await getJson('https://www.sec.gov/files/company_tickers.json', fetchFn));
  if (!ciks.size) throw new Error('company_tickers.json leer');
  const byKey = {};
  const items = [];
  let mapped = 0, failed = 0;
  const unmapped = [];
  for (let i = 0; i < targets.length; i += BATCH) {
    await Promise.all(targets.slice(i, i + BATCH).map(async (c) => {
      const cik = ciks.get(secTicker(c.symbol));
      if (!cik) { unmapped.push(c.symbol); return; }
      mapped++;
      try {
        const sub = await getJson(`https://data.sec.gov/submissions/CIK${cik}.json`, fetchFn);
        const list = filingsFrom(sub, { since: keepSince, max: 8 });
        if (list.length) byKey[keyOf(c)] = list;
        for (const f of list) {
          if (f.date < since) continue;
          items.push({
            symbol: c.symbol, exchange: normalizeExchange(c.exchange) || c.exchange, name: c.name ?? c.tv_data?.description ?? c.symbol,
            bucket: c._bucket ?? null, eye: c._bucket === 'watch' && !!c.watch_flag, star: isStar(c),
            date: f.date, at: f.at, form: f.form, items: f.items, label: filingLabel(f), tone: filingTone(f), url: f.url,
          });
        }
      } catch (e) {
        failed++;
        log(`SEC ${c.symbol}: ${e.message}`);
      }
    }));
    if (i + BATCH < targets.length) await sleep(PAUSE_MS);
  }
  const rank = { neg: 0, key: 1 };
  items.sort((a, b) => (rank[a.tone] ?? 2) - (rank[b.tone] ?? 2) || (b.star - a.star) || (b.eye - a.eye) || String(b.at ?? b.date).localeCompare(String(a.at ?? a.date)));
  log(`SEC: ${mapped}/${targets.length} Titel mit CIK, ${failed} Fehler, ${items.length} Meldungen seit ${since}${unmapped.length ? ` · ohne CIK: ${unmapped.slice(0, 15).join(', ')}${unmapped.length > 15 ? ' …' : ''}` : ''}`);
  return {
    block: { available: true, source: 'SEC EDGAR (data.sec.gov)', since, scanned: targets.length, mapped, failed, items },
    byKey,
  };
}
