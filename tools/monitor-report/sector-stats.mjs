/**
 * Kennzahlen der eigenen Titel je Sektor und Sub-Sektor für die Team-Aufgaben (Viktor: Trend-Check, Greta: Hypothesen).
 * Namen wie im Baum der Sektor-Map (`dimsOf`), damit die Einträge dort landen. Sub-Sektoren erst ab MIN_SUB Titeln.
 */
import { dimsOf, median, perfOf } from '../../ui/lib/market-scope.js';
import { metricsOf } from '../../ui/lib/rankings-filter.js';
import { sectorEtf } from '../../ui/lib/sector-context.js';
import { WORLD, SEP } from '../../ui/lib/sector-market.js';
import { evalChecks, reviewHypo, statsRow, hypoHealth, deskKey } from '../../ui/lib/sector-desk.js';
import { marketOf, perfSince } from './sector-market.mjs';

const MIN_SUB = 3;
const MIN_SUB_CAP_BN = 400;          // Sub-Sektoren ohne eigene Titel erst ab diesem Börsenwert (Markt, Mrd. USD)
const SKIP = /^(Government|Miscellaneous)$/;
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

function stat(list) {
  const med = (f) => r1(median(list.map(f).filter((v) => v != null && Number.isFinite(v))));
  const share = (f) => { const v = list.map(f).filter((x) => x != null); return v.length ? Math.round((v.filter(Boolean).length / v.length) * 100) : null; };
  const lead = list.filter((x) => perfOf(x.c, 'perf_3m') != null).sort((a, b) => perfOf(b.c, 'perf_3m') - perfOf(a.c, 'perf_3m')).slice(0, 4)
    .map((x) => `${x.c.symbol}:${x.c.exchange}`);
  return { n: list.length, perf_1w: med((x) => perfOf(x.c, 'perf_w')), perf_1m: med((x) => perfOf(x.c, 'perf_1m')), perf_3m: med((x) => perfOf(x.c, 'perf_3m')),
    above_sma50_pct: share((x) => x.m?.above_sma50), above_sma200_pct: share((x) => x.m?.above_sma200),
    bias: med((x) => x.m?.bias), rsi: med((x) => x.m?.rsi), health: med((x) => x.m?.health), leaders_3m: lead };
}

/**
 * @param {object[]} cands   eigene Titel (Watchlist + Archiv)
 * @param {object|null} market  `loadSectorMarket` aus sector-market.mjs (seit 20.12.2026): dann alle Sektoren des Markts,
 *   grosse Sub-Sektoren auch ohne eigene Titel, je Zeile zusätzlich `mkt` und `etf`. Die eigenen Kennzahlen bleiben oben.
 */
export function sectorStats(cands, market = null) {
  const groups = new Map();
  const add = (sector, sub, x) => { const k = `${sector}\u0001${sub ?? ''}`; if (!groups.has(k)) groups.set(k, { sector, sub_sector: sub, list: [] }); groups.get(k).list.push(x); };
  for (const c of cands ?? []) {
    if (!c.sector) continue;
    const x = { c, m: metricsOf(c) };
    const d = dimsOf(c);
    add(d.sector, null, x);
    if (c.sub_sector) add(d.sector, d.sub, x);
  }
  const own = [...groups.values()].filter((g) => !g.sub_sector || g.list.length >= MIN_SUB).map(({ list, ...g }) => ({ ...g, ...stat(list) }));
  const rows = new Map(own.map((r) => [r.sub_sector ? `${r.sector}${SEP}${r.sub_sector}` : r.sector, r]));
  if (market?.market) {
    for (const [k, m] of Object.entries(market.market)) {
      const [sector, sub] = k.split(SEP);
      if (SKIP.test(sector) || rows.has(k)) continue;
      if (sub ? m.cap_bn >= MIN_SUB_CAP_BN : m.n >= 20) rows.set(k, { sector, sub_sector: sub ?? null, n: 0 });
    }
    for (const r of rows.values()) Object.assign(r, marketOf(market, r.sector, r.sub_sector));
  }
  return [...rows.values()].filter((r) => !SKIP.test(r.sector))
    .sort((a, b) => a.sector.localeCompare(b.sector) || Number(!!a.sub_sector) - Number(!!b.sub_sector) || (b.mkt?.cap_bn ?? 0) - (a.mkt?.cap_bn ?? 0) || b.n - a.n);
}

/**
 * Prüfung der geltenden Hypothesen (seit 20.12.2026): Bruchpunkte gegen die Kennzahlen und Branchen-ETF gegen MSCI World
 * seit dem Tag der Hypothese. Für Greta (sonntags) und Viktor (samstags) in „Discovery Rankings.json“.
 * Seit 21.12.2026 (Thesen v2) zusätzlich `health` intakt|schwächer|widerlegt mit Gründen (`hypoHealth`, Viktors Trend zählt mit);
 * der Monitor-Lauf legt das als `desk_review` in den market-Blob, damit die Sektor-Map den Zustand zeigt.
 */
export function hypoReview(hypos, stats, market, trends = []) {
  const world = market?.etf?.[WORLD.sym];
  const contraOf = new Map((trends ?? []).map((t) => [deskKey(t), t.vs_hypo === 'widerspricht']));
  return (hypos ?? []).filter((h) => h.status !== 'verworfen').map((h) => {
    const e = sectorEtf({ sector: h.sector, sub_sector: h.sub_sector });
    const bars = e ? market?.etf?.[e.sym] : null;
    const rv = reviewHypo(h, perfSince(bars, h.day), perfSince(world, h.day));
    const checks = evalChecks(h, statsRow(stats, h));
    const hl = hypoHealth({ checks, verdict: rv?.verdict ?? null, contra: contraOf.get(deskKey(h)) === true });
    return { health: hl.health, why: hl.why, sector: h.sector, sub_sector: h.sub_sector ?? null, day: h.day, stance: h.stance, etf: e?.sym ?? null,
      ...(rv ?? { rel: null, days: null, verdict: 'nicht messbar' }),
      checks: checks.map(({ metric, op, value, now, hit }) => ({ metric, op, value, now, hit })),
      broken: checks.some((c) => c.hit === true) };
  });
}
