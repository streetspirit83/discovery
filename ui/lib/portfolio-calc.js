/**
 * Portfolio aus der Merkliste (seit 01.12.2026) – reine Rechnung, kein DOM, kein Netz.
 *
 * Die Merkliste bleibt das Trading-Tagebuch (Käufe/Verkäufe je Datum, Archiv). Die Discovery liest
 * ihren `main`-Blob nur und rechnet hier dasselbe wie die Merkliste:
 *   – Position (Kalk. `position` in merkliste-app/app.js): Kurs gegen `user.entry_price_manual`
 *     (EUR) × `user.entry_shares`. Kurs = LS-Kurs der Discovery, sonst der in der Merkliste
 *     gespeicherte Kurs (USD über den EUR/USD-Kurs nach EUR, wie dort).
 *   – Realisiert (`_buildArchiveEntries`): Trades je Titel nach Datum, laufender Ø-Einstand,
 *     P/L je Verkauf = (Verkaufskurs − Ø-Einstand) × Stück.
 */

export const STRATEGY_TARGETS_DEFAULT = { long: 50, swing: 30, breakout: 20 };

const up = (v) => String(v ?? '').trim().toUpperCase();

/** Alle Schlüssel, unter denen ein Merkliste-Titel gefunden wird (Symbol, Yahoo, TwelveData). */
/** Schlüssel eines Merkliste-Titels; `discovery_symbol` setzt app.js, wenn der Titel nur über den Namen passt (2DG → SIVE). */
export function mkKeys(t) {
  const s = t?.stamm ?? {};
  return [...new Set([s.discovery_symbol, s.symbol, s.yahoo_symbol, s.twelvedata_symbol].map(up).filter(Boolean))];
}

/** Trades nach Datum, ohne Datum ans Ende (wie die Merkliste). */
export function sortedTrades(trades) {
  return [...(trades || [])].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });
}

/**
 * Laufende Rechnung über die Trades eines Titels.
 * @returns {{ sells: {tr, pl_abs, avgCost}[], shares: number, avgCost: number|null, realized: number }}
 */
export function walkTrades(trades) {
  const sells = [];
  let runningShares = 0, runningCost = 0, realized = 0;
  for (const tr of sortedTrades(trades)) {
    if (tr.type === 'buy' && tr.price != null && tr.shares != null) {
      runningShares += tr.shares;
      runningCost += tr.price * tr.shares;
    } else if (tr.type === 'sell' && tr.shares != null) {
      const avgCost = runningShares > 0 ? +(runningCost / runningShares).toFixed(4) : null;
      const pl_abs = (tr.price != null && avgCost != null) ? +((tr.price - avgCost) * tr.shares).toFixed(2) : null;
      sells.push({ tr, pl_abs, avgCost });
      if (pl_abs != null) realized += pl_abs;
      const sold = Math.min(tr.shares, runningShares);
      if (runningShares > 0) {
        runningCost -= (runningCost / runningShares) * sold;
        runningShares -= sold;
      }
      if (runningShares <= 0) { runningShares = 0; runningCost = 0; }
    }
  }
  return { sells, shares: runningShares, avgCost: runningShares > 0 ? runningCost / runningShares : null, realized: +realized.toFixed(2) };
}

/** Verkaufsarchiv über alle Titel, neueste zuerst (= `_buildArchiveEntries`). */
export function archiveEntries(tickers) {
  const entries = [];
  for (const t of tickers || []) {
    if (!(t?.user?.trades || []).length) continue;
    for (const s of walkTrades(t.user.trades).sells) entries.push({ t, ...s });
  }
  return entries.sort((a, b) => (b.tr.date || '').localeCompare(a.tr.date || ''));
}

/**
 * Saldo je Titel (seit 26.12.2026): alle Verkäufe eines Titels zusammen, Summen passen zu `archiveEntries`.
 * `closed` = nichts mehr im Bestand: weder laut Trades noch als Portfolio-Position mit Stückzahl.
 * Einsatz/Erlös zählen nur Verkäufe mit bekanntem Einstand (`noCost` = Verkäufe ohne), damit P/L % dazu passt.
 */
export function archiveByTicker(tickers) {
  const out = [];
  for (const t of tickers || []) {
    const w = walkTrades(t?.user?.trades);
    if (!w.sells.length) continue;
    let cost = 0, proceeds = 0, noCost = 0, last = '';
    for (const { tr, pl_abs, avgCost } of w.sells) {
      if ((tr.date || '') > last) last = tr.date;
      if (pl_abs == null) { noCost++; continue; }
      cost += avgCost * tr.shares;
      proceeds += tr.price * tr.shares;
    }
    const known = w.sells.length > noCost;
    const held = t.user.bucket === 'portfolio' && t.user.entry_shares > 0;
    out.push({
      t, closed: !held && w.shares < 1e-6, sells: w.sells.length, noCost, last,
      cost: known ? +cost.toFixed(2) : null, proceeds: known ? +proceeds.toFixed(2) : null,
      pl_abs: known ? w.realized : null, pl_pct: known && cost > 0 ? +(w.realized / cost * 100).toFixed(2) : null,
    });
  }
  return out;
}

/** Kurs des Merkliste-Eintrags in EUR (USD → EUR wie `flat()`); andere Währungen bleiben, wie dort. */
function mkPriceEur(t, fx) {
  const q = t.quotes ?? {};
  const ccy = q.currency_returned || t.stamm?.currency;
  if (q.price == null) return null;
  if (ccy === 'USD') return fx ? +(q.price / fx).toFixed(4) : null;
  return q.price;
}

/**
 * Portfolio-Zeilen (Bucket „portfolio“) im Format, das die Grafiken der Merkliste erwarten.
 * @param {object[]} tickers  Merkliste-Ticker
 * @param {{ live?: (t:object)=>({price:number, at?:string}|null), fx?: number|null }} [opts]
 */
export function portfolioRows(tickers, { live = null, fx = null } = {}) {
  return (tickers || []).filter((t) => t?.user?.bucket === 'portfolio').map((t) => {
    const s = t.stamm ?? {}, u = t.user ?? {}, q = t.quotes ?? {};
    const c = t.calculations?.trends ?? {};
    const lv = live?.(t) ?? null;
    const price = lv?.price ?? mkPriceEur(t, fx);
    const entry = u.entry_price_manual, sh = u.entry_shares;
    let performance_pct = null, performance_abs = null, position_value = null, position_pl_abs = null;
    if (price != null && entry != null) {
      performance_abs = +(price - entry).toFixed(2);
      performance_pct = +((performance_abs / entry) * 100).toFixed(2);
      position_value = sh != null ? +(price * sh).toFixed(2) : null;
      position_pl_abs = sh != null ? +((price - entry) * sh).toFixed(2) : null;
    }
    return {
      id: t.id, symbol: s.symbol, name: s.name, exchange: s.exchange, keys: mkKeys(t),
      asset_type: s.asset_type, sector: s.sector, priority: u.priority,
      entry_price_manual: entry, entry_shares: sh, target_pct: u.target_pct ?? null, trades: u.trades || [],
      rsi: q.rsi ?? null, sentiment_score: c.sentiment_score ?? null,
      price, price_src: lv?.price != null ? 'LS' : (price != null ? 'Merkliste' : null), price_at: lv?.at ?? (q.ts ? new Date(q.ts).toISOString() : null),
      performance_pct, performance_abs, position_value, position_pl_abs,
    };
  });
}

/** Merkliste-Ticker zu einem Discovery-Kandidaten (Symbol, Yahoo-Symbol, manuelles Merkliste-Symbol). */
export function findTicker(tickers, c) {
  const want = [c?.symbol, c?.yahoo_symbol, c?.merkliste_symbol].map(up).filter(Boolean);
  if (!want.length) return null;
  return (tickers || []).find((t) => mkKeys(t).some((k) => want.includes(k))) ?? null;
}
