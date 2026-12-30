/**
 * Sperrliste am Eingang der Inbox (seit 30.12.2026, Vorgabe David): Quellen liefern oft nur Symbol und Börse. Hier werden Branche und
 * Name über den TradingView-Scanner ergänzt (nur zum Prüfen) und gesperrte Titel aussortiert, bevor sie in der App erscheinen.
 * Fällt der Abruf aus, zählt, was der Kandidat selbst mitbringt; den Rest holt die nächtliche Auto-Rotation.
 */
import { loadExclusions, excludedBy } from '../auto-rotation/hard-filter.mjs';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';

const US = ['NASDAQ', 'NYSE', 'AMEX'];
const tickersOf = (c) => {
  const sym = String(c.symbol ?? '').trim().toUpperCase(), ex = normalizeExchange(c.exchange) || String(c.exchange ?? '').toUpperCase();
  if (!sym) return [];
  const own = ex && ex !== 'UNKNOWN' ? [`${ex}:${sym}`] : [];
  return [...new Set([...own, ...(!own.length || US.includes(ex) ? US.map((u) => `${u}:${sym}`) : [])])];
};

async function scan(tickers, { backendUrl, secret }, fetchImpl) {
  const res = await fetchImpl(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({ url: 'https://scanner.tradingview.com/global/scan', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: { symbols: { tickers }, columns: ['description', 'industry'] } }),
  });
  const w = await res.json();
  if (!w?.ok || w.status !== 200) throw new Error(String(w?.error ?? w?.status ?? res.status));
  return JSON.parse(w.body).data ?? [];
}

/** → { keep, blocked: [{ c, why }], error } */
export async function gateCandidates(cands, auth, { fetchImpl = fetch, excl = loadExclusions() } = {}) {
  const info = new Map();
  let error = null;
  try {
    const all = [...new Set(cands.flatMap(tickersOf))];
    for (let i = 0; i < all.length; i += 400) for (const r of await scan(all.slice(i, i + 400), auth, fetchImpl)) info.set(r.s, r.d);
  } catch (e) { error = e.message; }
  const keep = [], blocked = [];
  for (const c of cands) {
    const d = tickersOf(c).map((t) => info.get(t)).find(Boolean);
    const ex = excludedBy({ ...c, sub_sector: d?.[1] ?? c.sub_sector }, excl) ?? (d ? excludedBy({ symbol: c.symbol, name: d[0], sub_sector: d[1] }, excl) : null);
    if (ex) blocked.push({ c, why: `${ex.group} (${ex.sub_sector})` }); else keep.push(c);
  }
  return { keep, blocked, error };
}
