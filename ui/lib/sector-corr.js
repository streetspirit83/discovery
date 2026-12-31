/**
 * Sektor-Korrelation für Liste und Monitor (seit 05.12.2026).
 *
 * Dieselbe Rechnung wie der Block „Sektor-Entwicklung“ im Trend-Tab (`etfRelation` in sector-context.js):
 * Korrelation und Beta der Tagesrenditen über 60 gemeinsame Handelstage gegen den Branchen-ETF, dazu die
 * relative Stärke 1W–6M. Nur Titel mit gespeicherten Tageskerzen (`swing_analysis.ohlc`) — die übrigen bleiben leer,
 * bis ihre Kerzen einmal geladen wurden (Detail-Sheet, Watch Ranges).
 *
 * Die ETF-Kurse lädt `loadSectorEtfs` einmal je Sitzung und ETF (`fetchEtfBars` teilt Ergebnis und laufenden Abruf
 * mit dem Detail-Sheet), danach rechnet `sectorCorr(c)` synchron und cacht je Titel (WeakMap, Schlüssel = Kerzen- und
 * ETF-Array), damit Tabelle und Monitor bei jeder Neuzeichnung nichts neu rechnen.
 */

import { etfRelation, sectorEtf } from './sector-context.js?v=20261220g';
import { fetchEtfBars } from './sector-etf-fetch.js?v=20261205s';

const ETF_BARS = new Map();          // sym → bars (nur Erfolge)
const CACHE = new WeakMap();         // c → { ohlc, bars, v }

/** Bindungsstufe wie `sectorVerdict`: eng ≥ 0,6 · mittel ≥ 0,3 · lose. */
export const corrTie = (r) => (r == null ? null : r >= 0.6 ? 'eng' : r >= 0.3 ? 'mittel' : 'lose');

/** Ergebnis für einen Titel oder null: { etf, r, beta, r120, rel:{perf_w,…}, days }. */
export function sectorCorr(c) {
  const ohlc = c?.swing_analysis?.ohlc;
  const etf = sectorEtf(c);
  if (!etf || !ohlc?.length) return null;
  const bars = ETF_BARS.get(etf.sym);
  if (!bars) return null;
  const hit = CACHE.get(c);
  if (hit && hit.ohlc === ohlc && hit.bars === bars) return hit.v;
  const rel = etfRelation(ohlc, bars);
  const v = rel?.corr60 == null ? null
    : { etf, r: rel.corr60, beta: rel.beta60, r120: rel.corr120, rel: rel.rel, etfPerf: rel.etfPerf, days: rel.days, asOf: rel.asOf };
  CACHE.set(c, { ohlc, bars, v });
  return v;
}

/** Wird für diesen Titel noch ein ETF gebraucht? (Kerzen da, ETF bekannt, Kurse noch nicht geladen) */
const needsEtf = (c) => { const e = c?.swing_analysis?.ohlc?.length ? sectorEtf(c) : null; return e && !ETF_BARS.has(e.sym) ? e.sym : null; };

/**
 * Lädt die ETF-Kurse, die die Titel brauchen (drei parallel, Yahoo antwortet sonst mit 429).
 * @returns {Promise<number>} Anzahl neu geladener ETFs (0 = nichts Neues, keine Neuzeichnung nötig)
 */
export async function loadSectorEtfs(cands, cfg) {
  const syms = [...new Set((cands ?? []).map(needsEtf).filter(Boolean))];
  let n = 0;
  for (let i = 0; i < syms.length; i += 3) {
    await Promise.all(syms.slice(i, i + 3).map(async (s) => {
      const r = await fetchEtfBars(s, cfg);
      if (r?.bars?.length) { ETF_BARS.set(s, r.bars); n++; }
    }));
  }
  return n;
}
