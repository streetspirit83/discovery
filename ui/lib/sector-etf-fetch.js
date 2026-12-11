/**
 * Tageskurse eines Sektor-ETF über Yahoo chart v8 (scrape-proxy), für den Sektor-Block im Trend-Tab
 * (`lib/sector-context.js`). Ein Abruf je ETF und Sitzung: viele Titel teilen sich denselben ETF, deshalb
 * merkt sich das Modul Ergebnis und laufenden Abruf je Symbol (auch Fehler, bis zum nächsten Laden).
 * Header wie `tv-swings.js`: ohne Origin/Referer antwortet Yahoo mit 429.
 */

import { parseYahooChart } from './tv-swings.js?v=20260818a';

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
  'Origin': 'https://finance.yahoo.com',
  'Referer': 'https://finance.yahoo.com/',
};

const cache = new Map();   // sym → Promise<{bars}|{error}>

export function fetchEtfBars(sym, { backendUrl, secret }) {
  if (!backendUrl || !secret) return Promise.resolve({ error: 'Backend nicht konfiguriert' });
  if (cache.has(sym)) return cache.get(sym);
  const p = (async () => {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1y&interval=1d`;
    try {
      const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
        body: JSON.stringify({ url, method: 'GET', headers: YF_HEADERS }),
      });
      const w = await res.json();
      if (!w?.ok || w.status !== 200) return { error: w?.status === 429 ? 'Yahoo-Limit (429)' : `Yahoo HTTP ${w?.status ?? '?'}` };
      const { bars } = parseYahooChart(JSON.parse(w.body));
      return bars.length ? { bars } : { error: 'keine Kurse' };
    } catch (e) {
      return { error: e.message };
    }
  })();
  cache.set(sym, p);
  // Fehler nicht für die ganze Sitzung festhalten: nach 2 min darf es erneut versucht werden.
  p.then((r) => { if (r.error) setTimeout(() => cache.delete(sym), 120000); });
  return p;
}
