/**
 * Harte Kriterien der Auto-Rotation – reine Logik ohne I/O (Version 2 seit 25.12.2026, Vorgabe David).
 *
 * 1. Sperrliste (exclusions.json: Sub-Sektoren, Firmennamen, Kürzel) – alle Buckets, auch ETFs. Geschützte Titel (Stern/Auge/Alarm) bleiben und
 *    stehen nur im Bericht.
 * 2. Nur Inbox, alle drei müssen bestätigt sein:
 *    - TradingView: Der Titel liefert Daten und einen Score. Sonst wartet er in der Inbox, nach `waitDays` Tagen Papierkorb.
 *    - Fokus: Sektor aus einem zugelassenen Mega-Cluster (focus.json).
 *    - Lang & Schwarz: per ISIN-Suche gelistet. Unklar (keine ISIN, Netzfehler) = wartet ebenso.
 * Gelöscht wird in den Papierkorb. Sub-Sektor, Fokus und LS sperren dauerhaft (`blocked`), die Quellen bringen sie nicht zurück.
 * Die früheren Kriterien ATH-Nähe, Finanzlage und Bias sind entfallen: Score und Substanz entscheiden.
 */
import { readFileSync } from 'node:fs';
import { megaClusterOf } from '../../ui/lib/sector-clusters.js';

export const HARD = { version: 2, waitDays: 5 };

export function loadFocus(url = new URL('./focus.json', import.meta.url)) {
  return new Set(JSON.parse(readFileSync(url, 'utf8')).clusters);
}
/** Im Fokus? Ohne bekannten Sektor nein. */
export const inFocus = (c, focus) => focus.has(megaClusterOf(c.sector ?? c.tv_data?.sector));

export function loadExclusions(url = new URL('./exclusions.json', import.meta.url)) {
  const j = JSON.parse(readFileSync(url, 'utf8'));
  const flat = (o, f) => Object.entries(o ?? {}).flatMap(([group, list]) => list.map((s) => [f(String(s).trim()), group]));
  return { subs: new Map(flat(j.groups, (s) => s.toLowerCase())), names: flat(j.names, (s) => new RegExp(s, 'i')), symbols: new Map(flat(j.symbols, (s) => s.toUpperCase())) };
}

/** Gesperrt nach Sub-Sektor, Firmenname oder (nur ohne Sub-Sektor) Kürzel → { group, sub_sector } | null; `sub_sector` = Fundstelle für den Bericht. */
export function excludedBy(c, excl) {
  const sub = String(c.sub_sector ?? c.tv_data?.industry ?? '').trim();
  const bySub = sub ? excl.subs.get(sub.toLowerCase()) : null;
  if (bySub) return { group: bySub, sub_sector: sub };
  for (const n of [c.name, c.company_name, c.tv_data?.description]) {
    const hit = n ? excl.names.find(([re]) => re.test(String(n).trim())) : null;
    if (hit) return { group: hit[1], sub_sector: String(n).trim() };
  }
  const sym = String(c.symbol ?? '').toUpperCase(), bySym = !sub ? excl.symbols.get(sym) : null;
  return bySym ? { group: bySym, sub_sector: `Kürzel ${sym}` } : null;
}

const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
/** LS-Handelbarkeit: true (gelistet) · false (ISIN bei LS nicht gefunden) · null (unklar: keine ISIN, Netzfehler). */
export async function lsTradable(c, fetchImpl = fetch) {
  if (c.tr_check?.ls_id || c.ls_quote?.instrument_id || c.tr_check?.tradable === true) return true;
  const isin = String(c.isin ?? c.tv_data?.isin ?? '').trim().toUpperCase();
  if (!ISIN_RE.test(isin)) return null;
  try {
    const res = await fetchImpl(`https://www.ls-tc.de/_rpc/json/.lstc/instrument/search/main?q=${encodeURIComponent(isin)}&localeId=2`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return null;
    const arr = JSON.parse(await res.text());
    if (!Array.isArray(arr)) return null;
    return arr.some((x) => String(x.isin ?? '').toUpperCase() === isin);
  } catch { return null; }
}
