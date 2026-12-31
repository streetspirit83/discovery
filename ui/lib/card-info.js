/**
 * Infozeilen der aufgeklappten Karte (seit 01.01.2027, Vorgabe David: Variante A mit dem Punkteband aus B). Reine Logik, reine Anzeige.
 *   clusterStats  Mega-Cluster des Titels und sein Platz darin nach der Entwicklung über 1 Monat, dazu die Lage aller Titel für das Band
 *   corrBars      Bindung an den Branchen-ETF als 1 bis 5 Balken; ab 3 Balken „eng“ wie `corrTie`
 *   earningsIn    Tage bis zu den nächsten Quartalszahlen (Berliner Kalender)
 */
import { megaClusterOf, megaClusterLabel } from './sector-clusters.js?v=20260807a';
import { peersOf } from './card-driver.js?v=20270101a';

export const CI = { minPeers: 4, bars: [0.3, 0.6, 0.75, 0.9], days: 90 };
const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const day = (t) => Date.parse(`${new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })}T00:00:00Z`);

/** @returns {{ key, label, rank?, n?, own?, dots? }|null} own/dots = Lage 0…1 zwischen 5. und 95. Perzentil, links schwach */
export function clusterStats(c, pool = []) {
  const key = megaClusterOf(c?.sector);
  if (!key) return null;
  const out = { key, label: megaClusterLabel(key) }, v = num(c.tv_data?.perf_1m);
  const others = v == null ? [] : peersOf(c, pool).filter((p) => megaClusterOf(p.sector) === key).map((p) => num(p.tv_data.perf_1m)).filter((x) => x != null);
  if (others.length < CI.minPeers) return out;
  const all = [...others, v].sort((a, b) => a - b), q = (p) => all[Math.round(p * (all.length - 1))], lo = q(0.05), hi = q(0.95), at = (x) => (hi > lo ? Math.max(0, Math.min(1, (x - lo) / (hi - lo))) : 0.5);
  return { ...out, rank: others.filter((x) => x > v).length + 1, n: all.length, own: at(v), dots: others.map(at) };
}

export const corrBars = (r) => (num(r) == null ? null : 1 + CI.bars.filter((x) => r >= x).length);

/** @param sec Zeitstempel in Sekunden. @returns {{ days, pos }|null} pos 0…1, rechts = heute */
export function earningsIn(sec, now = Date.now()) {
  const s = num(sec); if (s == null) return null;
  const days = Math.round((day(s * 1000) - day(now)) / 864e5);
  return days < 0 ? null : { days, pos: 1 - Math.min(1, days / CI.days) };
}
