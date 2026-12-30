/**
 * Börsenwert im Größenvergleich (Detail-Sheet › Fund., seit 28.12.2026, Vorgabe David) — reine Logik.
 * Lage auf einer logarithmischen Skala (100 Mio. bis 5 Bio. USD) mit den Größenklassen der App (`marketCapBucket`), dazu
 * die übrigen Titel des Sub-Sektors aus dem eigenen Bestand (unter `MIN_PEERS` ersatzweise der Sektor). Grob in USD über `mcapUsd`.
 */
import { mcapUsd } from './compare-data.js?v=20261213d';
import { normCompanyName } from './merkliste-import.js?v=20261202g';

export const MC_CLASSES = [['Micro', 300e6], ['Small', 2e9], ['Mid', 10e9], ['Large', 200e9], ['Mega', Infinity]];
const LO = Math.log10(100e6), HI = Math.log10(5e12), MIN_PEERS = 3;
/** Lage auf der Skala in %, an den Enden gekappt. */
export const mcPos = (v) => Math.min(100, Math.max(0, ((Math.log10(v) - LO) / (HI - LO)) * 100));
/** Breite je Klasse in % der Skala. */
export const MC_ZONES = MC_CLASSES.map(([label, to], i) => {
  const a = i ? mcPos(MC_CLASSES[i - 1][1]) : 0, b = to === Infinity ? 100 : mcPos(to);
  return { label, from: a, width: b - a };
});

/** Größenklasse und Lage auf der Skala: { usd, cls, pos } oder null. */
export function mcapClass(c) {
  const usd = mcapUsd(c);
  return usd ? { usd, cls: MC_CLASSES.find(([, to]) => usd < to)[0], pos: mcPos(usd) } : null;
}

/** { usd, cls, group, level: 'sub'|'sec', peers:[{sym, usd}], median, rank, n } oder null ohne Börsenwert. Je Firma zählt ein Listing. */
export function mcapScale(c, universe = []) {
  const usd = mcapUsd(c);
  if (!usd) return null;
  const idOf = (x) => normCompanyName(x.name ?? x.tv_data?.description) || `${x.symbol}:${x.exchange}`;
  const seen = new Set([idOf(c)]), sec = [], sub = [];
  for (const p of universe) {
    if (!c.sector || p?.sector !== c.sector || p.id === c.id || (p.symbol === c.symbol && p.exchange === c.exchange)) continue;
    const v = mcapUsd(p), id = idOf(p);
    if (!v || seen.has(id)) continue;
    seen.add(id);
    const e = { sym: p.symbol, usd: v };
    sec.push(e);
    if (c.sub_sector && p.sub_sector === c.sub_sector) sub.push(e);
  }
  const level = sub.length >= MIN_PEERS ? 'sub' : 'sec';
  const peers = (level === 'sub' ? sub : sec).sort((a, b) => b.usd - a.usd);
  const m = peers.length >> 1;
  const enough = peers.length >= MIN_PEERS;
  return {
    usd, cls: MC_CLASSES.find(([, to]) => usd < to)[0], level, group: level === 'sub' ? c.sub_sector : c.sector,
    peers: enough ? peers : [], n: peers.length + 1, rank: enough ? 1 + peers.filter((p) => p.usd > usd).length : null,
    median: enough ? (peers.length % 2 ? peers[m].usd : (peers[m - 1].usd + peers[m].usd) / 2) : null,
  };
}
