/**
 * Friedhof (Blob `graveyard`, seit 25.12.2026; in der App sichtbar seit 02.01.2027, Vorgabe David) – rein.
 * Dort liegen je Titel nur minimale Daten unter `items["SYM:BÖRSE"]` (netlify/functions/lib/trash.js, `bury`). `revive` baut daraus wieder
 * einen vollständigen Kandidaten für die Inbox. Gemeinsam für App und Rückhol-Scan (tools/restore-scan).
 */
import { buildLinks } from './link-builder.js?v=20260819m';
import { MARKETS } from './tv-fields.js?v=20261123a';

const EURONEXT = { FR: '.PA', NL: '.AS', BE: '.BR', PT: '.LS' };
const SUFFIX = { VIE: '.VI', ...Object.fromEntries(MARKETS.flatMap((m) => m.exchanges.map((e) => [e, m.yahooSuffix]))) };
export const splitKey = (key) => { const i = key.lastIndexOf(':'); return { symbol: key.slice(0, i), exchange: key.slice(i + 1) }; };

/** Blob → Liste, jüngste zuerst: [{ key, symbol, exchange, name, at, reason, score, sub, blocked }]. */
export const graveList = (doc) => Object.entries(doc?.items ?? {}).map(([key, g]) => ({ key, ...splitKey(key), ...g }))
  .sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')) || a.symbol.localeCompare(b.symbol));

export function revive(key, g, { id, now }) {
  const { symbol, exchange } = splitKey(key);
  const suffix = exchange === 'EURONEXT' ? EURONEXT[String(g.isin ?? '').slice(0, 2)] ?? '.PA' : SUFFIX[exchange] ?? '';
  const yahoo_symbol = symbol.replace(/[._]/g, '-') + suffix;
  return { id, symbol, exchange, yahoo_symbol, isin: g.isin ?? null, name: g.name ?? symbol, sources: [], links: buildLinks({ exchange, symbol, yahooSymbol: yahoo_symbol }),
    workspace_state: 'new', notes: '', enrichment: null, first_discovered_at: now, last_updated_at: now };
}
