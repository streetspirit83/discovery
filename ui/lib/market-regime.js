/**
 * Marktlage je Region für die Handelsregeln (seit 25.12.2026, Greta/Viktor) — „Don't fight the tape“.
 *
 * Schwach = Index unter seiner SMA200 oder weniger als `breadth` % der Aktien über ihrer SMA200. USA: S&P 500, Aktien ab 2 Mrd. USD (wie die
 * Markttag-Ampel). Europa: STOXX Europe 600, Aktien ab 1 Mrd. aus 15 Ländern. Dazu die Drittel-Grenzen der Region für „3 Monate stark,
 * Woche schwach“ (`p3hi`, `pwlo`). Ein Rang gegen die Region, keine festen Prozente, wie im Rückblick (Projekt-Doc „Trading-Hypothesen, Fassung 2“).
 *
 * Kosten: drei Proxy-Runden, höchstens alle 6 h je Gerät (localStorage `discovery_market_regime`). Ältere Werte gelten bis 4 Tage weiter.
 */
import { setItemSafe } from './safe-storage.js?v=20261225b';

export const REGIME = { breadth: 40, minRows: 200, ttlMs: 6 * 36e5, maxAgeMs: 4 * 864e5, retryMs: 2 * 6e4 };
const KEY = 'discovery_market_regime';
const COLS = ['close', 'SMA200', 'Perf.3M', 'Perf.W'];
const EUROPE = ['germany', 'uk', 'france', 'netherlands', 'italy', 'spain', 'sweden', 'switzerland', 'denmark', 'norway', 'finland', 'belgium', 'austria', 'poland', 'portugal'];
const REGIONS = {
  US: { label: 'USA', index: 'SP:SPX', name: 'S&P 500', endpoint: 'america', markets: ['america'], cap: 2e9 },
  EU: { label: 'Europa', index: 'TVC:SXXP', name: 'STOXX 600', endpoint: 'global', markets: EUROPE, cap: 1e9 },
};
export const REGIME_REGIONS = Object.keys(REGIONS);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Scanner-Zeilen (`COLS`) und Indexzeile [close, SMA200] → Marktlage einer Region oder null ohne brauchbare Daten. */
export function regimeOf(region, rows, idx) {
  const r = REGIONS[region];
  const both = (rows ?? []).filter((d) => num(d[0]) != null && num(d[1]) > 0);
  const breadth = both.length >= REGIME.minRows ? (both.filter((d) => d[0] > d[1]).length / both.length) * 100 : null;
  const dist = num(idx?.[0]) != null && num(idx?.[1]) > 0 ? (idx[0] / idx[1] - 1) * 100 : null;
  if (breadth == null && dist == null) return null;
  const at = (i, q) => { const v = (rows ?? []).map((d) => num(d[i])).filter((x) => x != null).sort((a, b) => a - b); return v.length >= REGIME.minRows ? v[Math.floor(v.length * q)] : null; };
  const below = dist != null && dist < 0, thin = breadth != null && breadth < REGIME.breadth;
  return { region, label: r.label, name: r.name, dist, breadth, below, thin, weak: below || thin, partial: breadth == null || dist == null, p3hi: at(2, 2 / 3), pwlo: at(3, 1 / 3) };
}

let mem = null, loading = null, failAt = 0;
function stored() {
  if (mem) return mem;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.at && s.regions) mem = s; } catch { /* leer oder gesperrt */ }
  return mem;
}
/** Marktlage einer Region ('US' | 'EU') aus dem Speicher, samt `at`, oder null. */
export function marketRegime(region) {
  const s = stored(), r = s?.regions?.[region];
  return r && Date.now() - s.at <= REGIME.maxAgeMs ? { ...r, at: s.at } : null;
}
/** Neu holen? Nach einem Fehler erst nach `retryMs` wieder. */
export const regimeStale = () => !loading && Date.now() - failAt > REGIME.retryMs && !(Date.now() - (stored()?.at ?? 0) < REGIME.ttlMs);

async function scan({ backendUrl, secret }, endpoint, body) {
  const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({ url: `https://scanner.tradingview.com/${endpoint}/scan`, method: 'POST', headers: { 'Content-Type': 'application/json' }, body }),
  });
  const w = await res.json().catch(() => null);
  if (!res.ok || !w?.ok || w.status !== 200) throw new Error(`TV-Scanner: ${w?.error ?? w?.status ?? res.status}`);
  return JSON.parse(w.body)?.data ?? [];
}

/** Holt beide Regionen, wenn der Stand älter als 6 h ist. Parallele Aufrufe teilen sich den Abruf. @returns {Promise<boolean>} neue Daten? */
export function loadMarketRegime(auth) {
  if (loading) return loading;
  if (!auth?.backendUrl || !auth?.secret || !regimeStale()) return Promise.resolve(false);
  loading = (async () => {
    const idxP = scan(auth, 'global', { symbols: { tickers: REGIME_REGIONS.map((k) => REGIONS[k].index), query: { types: [] } }, columns: ['close', 'SMA200'] }).catch(() => []);
    const rowsP = REGIME_REGIONS.map((k) => scan(auth, REGIONS[k].endpoint, {
      filter: [{ left: 'market_cap_basic', operation: 'greater', right: REGIONS[k].cap }, { left: 'is_primary', operation: 'equal', right: true }, { left: 'type', operation: 'equal', right: 'stock' }],
      markets: REGIONS[k].markets, columns: COLS, range: [0, 4000],
    }).catch(() => []));
    const idx = new Map((await idxP).map((r) => [r.s, r.d])), rows = await Promise.all(rowsP);
    const regions = {}, old = stored()?.regions ?? {};
    REGIME_REGIONS.forEach((k, i) => { const r = regimeOf(k, rows[i].map((x) => x.d), idx.get(REGIONS[k].index)); if (r) regions[k] = r; });
    const full = REGIME_REGIONS.every((k) => regions[k] && !regions[k].partial && regions[k].p3hi != null);
    if (!full) failAt = Date.now();
    if (!Object.keys(regions).length) return false;
    // Teilausfall: in dieser Sitzung zeigen, aber bald erneut versuchen und keinen vollständigen Stand überschreiben.
    if (!full && Object.keys(old).length) return false;
    mem = { at: full ? Date.now() : Date.now() - REGIME.ttlMs, regions };
    if (full) setItemSafe(KEY, JSON.stringify(mem));
    return true;
  })().catch(() => { failAt = Date.now(); return false; }).finally(() => { loading = null; });
  return loading;
}
