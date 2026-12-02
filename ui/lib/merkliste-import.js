/**
 * Merkliste portfolio import.
 *
 * Reads the merkliste app's public "main" blob (the watchlist/portfolio) and
 * extracts each ticker's manual entry price (`user.entry_price_manual`, stored
 * in EUR — the Trade-Republic display currency). Used to surface the user's
 * cost basis ("Einstand") next to the LS live quote in the Discovery table.
 *
 * Browser → merkliste-app.netlify.app has no CORS, so the read goes through the
 * Discovery scrape-proxy (the merkliste blob URL is on the proxy allowlist).
 *
 * Match key: SYMBOL only. Merkliste tickers carry no ISIN, and the exchange
 * strings differ between the two apps, so symbol+exchange is unreliable. We
 * index each merkliste entry under its symbol plus its yahoo/twelvedata symbol
 * aliases, then look up Discovery candidates by symbol (and yahoo_symbol).
 */

const MERKLISTE_BLOB_URL = 'https://merkliste-app.netlify.app/.netlify/functions/blob';

const up = (v) => String(v ?? '').trim().toUpperCase();

/* Firmenname ohne Rechtsform/Zusätze: Rückfall-Schlüssel, wenn kein Symbol passt. Beispiel: Merkliste „2DG“
   (Börse München, „Sivers Semiconductors AB (publ)“) ↔ Discovery „SIVE“ (Stockholm, „Sivers Semiconductors AB“). */
const NAME_NOISE = /\b(publ|ab|asa|as|se|ag|nv|sa|spa|plc|inc|corp|corporation|co|company|ltd|limited|holding|holdings|group|class [a-c]|cl [a-c]|ord|adr)\b/g;
/* Erstes Wort des normierten Namens (ab 5 Zeichen): Rückfall, wenn sich der Firmenname geändert hat oder die
   Quellen ihn verschieden schreiben (Sivers: „Sivers Semiconductors AB“ vs. früher „Sivers IMA Holding AB“).
   Gilt nur, wenn das Wort genau einem Titel gehört (siehe uniqueTokenMap). */
export function nameToken(n) {
  const w = normCompanyName(n).split(' ')[0] ?? '';
  return w.length >= 5 ? w : '';
}

/** Map Wort → Wert nur für Wörter, die genau einem Schlüssel (`keyOf`) gehören. */
export function uniqueTokenMap(items, nameOf, keyOf) {
  const seen = new Map();
  for (const it of items) {
    const t = nameToken(nameOf(it));
    if (!t) continue;
    const k = keyOf(it), prev = seen.get(t);
    if (!prev) seen.set(t, { k, it });
    else if (prev.k !== k) prev.dup = true;
  }
  const out = new Map();
  for (const [t, v] of seen) if (!v.dup) out.set(t, v.it);
  return out;
}

export function normCompanyName(n) {
  const v = String(n ?? '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[.,&'’-]/g, ' ').replace(NAME_NOISE, ' ').replace(/\s+/g, ' ').trim();
  return v.length >= 4 ? v : '';
}

/**
 * Fetch the merkliste blob through the proxy and build a symbol → entry map.
 * @returns {{ bySym: Map<string,number> } | null}
 */
export async function fetchMerklisteEntries({ backendUrl, secret }) {
  const proxyUrl = `${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`;
  const res = await fetch(proxyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({ url: MERKLISTE_BLOB_URL, method: 'GET' }),
  });
  const wrapper = await res.json();
  if (!wrapper?.ok || wrapper.status !== 200) return null;

  let data; try { data = JSON.parse(wrapper.body); } catch { return null; }
  const tickers = Array.isArray(data?.tickers) ? data.tickers : [];

  const bySym = new Map();
  const byName = new Map();   // normierter Firmenname → Eintrag (nur Rückfall in applyMerklisteEntries)
  for (const t of tickers) {
    const entry = t?.user?.entry_price_manual;
    if (entry == null) continue;
    const shares = t?.user?.entry_shares ?? null;
    const trades = Array.isArray(t?.user?.trades) ? t.user.trades : [];
    const s = t?.stamm ?? {};
    const rec = { entry, shares, trades, symbol: s.symbol };
    for (const alias of [s.symbol, s.yahoo_symbol, s.twelvedata_symbol]) {
      const key = up(alias);
      if (key) bySym.set(key, rec);
    }
    const nk = normCompanyName(s.name);
    if (nk && !byName.has(nk)) byName.set(nk, rec);
  }
  // tickers/savedAt: das ganze Tagebuch für das Portfolio-Fenster (portfolio-modal.js), nur gelesen.
  const byToken = uniqueTokenMap(tickers.filter((t) => t?.user?.entry_price_manual != null), (t) => t?.stamm?.name,
    (t) => up(t?.stamm?.symbol));
  for (const [tok, t] of byToken) byToken.set(tok, bySym.get(up(t.stamm?.symbol)));
  return { bySym, byName, byToken, tickers, savedAt: data?.savedAt ?? null };
}

/**
 * Attach `mk_entry` (EUR) and `mk_shares` (count, or null) to each candidate by
 * symbol match. Sets null when the ticker isn't in the portfolio.
 * @returns {number} count of candidates that matched a portfolio entry
 */
export function applyMerklisteEntries(candidates, maps) {
  if (!maps?.bySym || !Array.isArray(candidates)) return 0;
  let matched = 0;
  for (const c of candidates) {
    let hit = null;
    // Manual override (merkliste_symbol) is tried last, as an explicit fallback.
    for (const alias of [c.symbol, c.yahoo_symbol, c.merkliste_symbol]) {
      const key = up(alias);
      if (key && maps.bySym.has(key)) { hit = maps.bySym.get(key); break; }
    }
    // Kein Symbol passt: über den Firmennamen (anderes Listing desselben Titels, z. B. SIVE ↔ 2DG).
    if (!hit && maps.byName) hit = maps.byName.get(normCompanyName(c.name ?? c.tv_data?.description)) ?? null;
    if (!hit && maps.byToken) hit = maps.byToken.get(nameToken(c.name ?? c.tv_data?.description)) ?? null;
    c.mk_entry  = hit ? hit.entry : null;
    c.mk_shares = hit ? hit.shares : null;
    // Trades aus dem Tagebuch (Detail-Sheet › Position) – nicht-aufzählbar, landet nie im Blob.
    Object.defineProperty(c, 'mk_trades', { value: hit ? hit.trades : null, configurable: true, enumerable: false, writable: true });
    Object.defineProperty(c, 'mk_symbol', { value: hit ? hit.symbol : null, configurable: true, enumerable: false, writable: true });
    if (hit) matched++;
  }
  return matched;
}
