/**
 * Kennzahlen der eigenen Titel je Sektor und Sub-Sektor für die Team-Aufgaben (Viktor: Trend-Check, Greta: Hypothesen).
 * Namen wie im Baum der Sektor-Map (`dimsOf`), damit die Einträge dort landen. Sub-Sektoren erst ab MIN_SUB Titeln.
 */
import { dimsOf, median, perfOf } from '../../ui/lib/market-scope.js';
import { metricsOf } from '../../ui/lib/rankings-filter.js';

const MIN_SUB = 3;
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

export function sectorStats(cands) {
  const groups = new Map();
  const add = (sector, sub, x) => { const k = `${sector}\u0001${sub ?? ''}`; if (!groups.has(k)) groups.set(k, { sector, sub_sector: sub, list: [] }); groups.get(k).list.push(x); };
  for (const c of cands ?? []) {
    if (!c.sector) continue;
    const x = { c, m: metricsOf(c) };
    const d = dimsOf(c);
    add(d.sector, null, x);
    if (c.sub_sector) add(d.sector, d.sub, x);
  }
  return [...groups.values()].filter((g) => !g.sub_sector || g.list.length >= MIN_SUB)
    .map(({ list, ...g }) => ({ ...g, ...stat(list) }))
    .sort((a, b) => a.sector.localeCompare(b.sector) || Number(!!a.sub_sector) - Number(!!b.sub_sector) || b.n - a.n);
}
