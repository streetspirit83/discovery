/**
 * Social Media für Gretas Scout (seit 18.12.2026): Reddit-Erwähnungen über ApeWisdom.
 *
 * ApeWisdom (https://apewisdom.io/api/) zählt Ticker-Erwähnungen in den grossen Börsen-Subreddits
 * (wallstreetbets, stocks, investing, StockMarket, options …) und auf 4chan /biz/; kostenlos, ohne
 * Schlüssel. Gemessen 18.12.2026: GET /api/v1.0/filter/all-stocks/page/<n> → {count, pages,
 * current_page, results:[{rank, ticker, name, mentions, upvotes, rank_24h_ago, mentions_24h_ago}]},
 * 100 je Seite, ~730 Ticker, Fenster 24 h. Nur US-Ticker – europäische Titel lassen sich nicht
 * zuordnen und bekommen `match: 'nicht erfasst'` (Greta sucht dort selbst).
 *
 * Ergebnis landet als `social` in „Discovery Rankings.json“ (Monitor-Lauf), zusammen mit `focus`
 * (★-Depottitel und Augen-Titel). Fehler kosten nur diesen Block, nie den Bericht.
 */

const API = 'https://apewisdom.io/api/v1.0/filter/all-stocks/page/';
const US = new Set(['NASDAQ', 'NYSE', 'AMEX', 'NYSEARCA', 'CBOE', 'BATS']);
const MAX_PAGES = 10;

const num = (v) => (Number.isFinite(+v) ? +v : null);
const unesc = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"');

/** Alle Seiten der Gesamtliste; wirft, wenn schon die erste Seite fehlt. */
export async function fetchApeWisdom(fetchImpl = fetch) {
  const rows = [];
  let pages = 1;
  for (let p = 1; p <= Math.min(pages, MAX_PAGES); p++) {
    const res = await fetchImpl(`${API}${p}`, { headers: { 'User-Agent': 'Mozilla/5.0 discovery-monitor' } });
    if (!res.ok) { if (p === 1) throw new Error(`ApeWisdom HTTP ${res.status}`); break; }
    const j = await res.json();
    pages = num(j.pages) ?? 1;
    for (const r of j.results ?? []) {
      if (!r?.ticker) continue;
      rows.push({ ticker: String(r.ticker).toUpperCase(), name: unesc(r.name), rank: num(r.rank), mentions: num(r.mentions) ?? 0,
        upvotes: num(r.upvotes) ?? 0, rank_24h_ago: num(r.rank_24h_ago), mentions_24h_ago: num(r.mentions_24h_ago) });
    }
  }
  return rows;
}

/** Tendenz der Erwähnungen gegen den Vortag. */
export function trendOf(now, before) {
  if (!(now > 0)) return 'kaum';
  if (before == null || before <= 0) return now >= 10 ? 'neu' : 'kaum';
  const r = now / before;
  return r >= 1.5 ? 'steigend' : r <= 0.67 ? 'fallend' : 'stabil';
}

const isStar = (c) => !!(c.in_portfolio || Number(c.mk_shares) > 0);
const isEye = (c) => c._bucket === 'watch' && !!c.watch_flag;

/**
 * ★-Depottitel und Augen-Titel aus den Kandidaten (nach applyMerklisteEntries), Depot zuerst.
 * Kennzahlen aus den Berichtszeilen (`stocks`, falls vorhanden), sonst aus tv_data.
 */
export function buildFocus(cands, stocks = []) {
  const byKey = new Map(stocks.map((s) => [`${s.symbol}:${s.exchange}`, s]));
  const seen = new Set();
  const out = [];
  for (const c of cands) {
    const star = isStar(c), eye = isEye(c);
    if (!star && !eye) continue;
    const key = `${c.symbol}:${c.exchange ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const s = byKey.get(key) ?? {};
    const tv = c.tv_data ?? {};
    out.push({ symbol: c.symbol, exchange: c.exchange ?? null, name: s.name ?? c.name ?? tv.description ?? c.symbol,
      sector: s.sector ?? c.sector ?? null, star, eye, bucket: c._bucket ?? null,
      close: s.close ?? tv.close ?? null, chg_1d: s.chg_1d ?? null, perf_1w: s.perf_1w ?? null, perf_1m: s.perf_1m ?? null,
      rsi: s.rsi ?? null, score: s.score ?? null, earnings_next: s.earnings_next ?? null });
  }
  return out.sort((a, b) => (b.star - a.star) || (b.eye - a.eye) || String(a.symbol).localeCompare(String(b.symbol)));
}

/**
 * Reddit-Zahlen je Fokus-Titel plus Trending-Listen.
 * @param focus  aus buildFocus
 * @param rows   aus fetchApeWisdom
 * @param known  Set der Symbole im Workspace (Watch, Archiv, Inbox)
 */
export function buildSocial(focus, rows, known = new Set(), { at = new Date().toISOString(), top = 25 } = {}) {
  const byTicker = new Map(rows.map((r) => [r.ticker, r]));
  const items = focus.map((f) => {
    const base = { symbol: f.symbol, exchange: f.exchange, name: f.name, star: f.star, eye: f.eye };
    if (!US.has(String(f.exchange ?? '').toUpperCase())) return { ...base, match: 'nicht erfasst' };
    const r = byTicker.get(String(f.symbol).toUpperCase());
    if (!r) return { ...base, match: 'keine Erwähnung', mentions: 0, trend: 'kaum' };
    return { ...base, match: 'ok', rank: r.rank, mentions: r.mentions, mentions_24h_ago: r.mentions_24h_ago,
      upvotes: r.upvotes, rank_24h_ago: r.rank_24h_ago, trend: trendOf(r.mentions, r.mentions_24h_ago) };
  });
  const tag = (r) => ({ ticker: r.ticker, name: r.name, rank: r.rank, mentions: r.mentions, mentions_24h_ago: r.mentions_24h_ago,
    upvotes: r.upvotes, trend: trendOf(r.mentions, r.mentions_24h_ago), in_workspace: known.has(r.ticker) });
  const trending = rows.filter((r) => r.mentions >= 20).sort((a, b) => b.mentions - a.mentions).slice(0, top).map(tag);
  const rising = rows.filter((r) => r.mentions >= 15 && (r.mentions_24h_ago ?? 0) > 0)
    .map((r) => ({ r, x: r.mentions / r.mentions_24h_ago })).filter((o) => o.x >= 2)
    .sort((a, b) => b.x - a.x).slice(0, 15).map((o) => tag(o.r));
  return { available: true, source: 'ApeWisdom (Reddit-Erwähnungen, 24 h)', at, n_tickers: rows.length,
    focus: items, trending, rising,
    note: 'Nur US-Ticker. Erwähnungen messen Aufmerksamkeit, nicht Qualität; Spitzen gehen oft einem Rücksetzer voraus.' };
}
