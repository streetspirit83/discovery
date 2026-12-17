/**
 * Investmenthypothesen je Sektor/Sub-Sektor (seit 17.12.2026) – reine Logik für die Sektor-Map, `push.mjs` und den Monitor-Lauf.
 *
 * Zwei Arten im market-Blob, geschrieben von den geplanten Aufgaben über market-briefing.yml:
 *   kind 'hypo'  (Greta, sonntags)  items[{ sector, sub_sector|null, stance positiv|neutral|negativ, confidence hoch|mittel|gering,
 *                                    horizon, thesis, evidence[{text}], counter, invalid_if, status neu|bestätigt|angepasst|verworfen,
 *                                    change?, symbols[{symbol,exchange,why}] }]
 *   kind 'trend' (Viktor, samstags) items[{ sector, sub_sector|null, phase aufwärts|dreht auf|seitwärts|dreht ab|abwärts,
 *                                    vs_hypo stützt|neutral|widerspricht|keine, text }]
 * `sector`/`sub_sector` sind die Namen aus dem Baum (TradingView, englisch), sonst fände die Anzeige den Knoten nicht.
 * Ein Lauf bringt nur die geprüften Branchen mit; je Knoten gilt der jüngste Eintrag, ältere bilden den Verlauf.
 */

export const STANCES = ['positiv', 'neutral', 'negativ'];
export const STATUSES = ['neu', 'bestätigt', 'angepasst', 'verworfen'];
export const PHASES = ['aufwärts', 'dreht auf', 'seitwärts', 'dreht ab', 'abwärts'];
export const VS_HYPO = ['stützt', 'neutral', 'widerspricht', 'keine'];
const CONFIDENCE = ['hoch', 'mittel', 'gering'];
const MAX_ITEMS = { hypo: 12, trend: 24 };
const MAX_BYTES = 24000;          // der market-Blob wird beim App-Start geladen

/** Schlüssel wie im Baum (`sector-tree.js`): Sektor bzw. Sektor␁Sub-Sektor. */
export const deskKey = (it) => (it?.sub_sector ? `${it.sector}\u0001${it.sub_sector}` : String(it?.sector ?? ''));

/** Prüft einen Eintrag der Art hypo/trend → Liste der Fehler (leer = gut). */
export function validateDesk(entry) {
  const errs = [];
  const kind = entry?.kind;
  const items = entry?.items;
  if (!Array.isArray(items) || !items.length) return ['items fehlt'];
  if (items.length > MAX_ITEMS[kind]) errs.push(`höchstens ${MAX_ITEMS[kind]} items`);
  if (JSON.stringify(entry).length > MAX_BYTES) errs.push(`Eintrag grösser als ${MAX_BYTES / 1000} KB`);
  const seen = new Set();
  items.forEach((it, i) => {
    const at = `items[${i}]`;
    const need = (k) => { if (typeof it?.[k] !== 'string' || !it[k].trim()) errs.push(`${at}.${k} fehlt`); };
    const oneOf = (k, list) => { if (!list.includes(it?.[k])) errs.push(`${at}.${k} muss ${list.join('|')} sein`); };
    need('sector');
    const key = deskKey(it);
    if (seen.has(key)) errs.push(`${at}: ${key.replace('\u0001', ' › ')} doppelt`);
    seen.add(key);
    if (kind === 'trend') { oneOf('phase', PHASES); oneOf('vs_hypo', VS_HYPO); need('text'); return; }
    oneOf('stance', STANCES); oneOf('confidence', CONFIDENCE); oneOf('status', STATUSES);
    for (const k of ['horizon', 'thesis', 'counter', 'invalid_if']) need(k);      // Gegenargument und Bruchpunkt sind Pflicht
    if (!Array.isArray(it?.evidence) || !it.evidence.length) errs.push(`${at}.evidence fehlt`);
    if (it?.symbols != null && !Array.isArray(it.symbols)) errs.push(`${at}.symbols hat das falsche Format`);
  });
  return errs;
}

/** Briefings → { hypo, trend }: je Knoten-Schlüssel die Einträge, neueste zuerst ({ ...item, day, sources }). */
export function deskOf(briefings) {
  const out = { hypo: {}, trend: {} };
  const list = (briefings ?? []).filter((b) => b?.day && (b.kind === 'hypo' || b.kind === 'trend') && Array.isArray(b.items))
    .sort((a, b) => (a.day < b.day ? 1 : -1));
  for (const b of list) for (const it of b.items) {
    const key = deskKey(it);
    if (key) (out[b.kind][key] ??= []).push({ ...it, day: b.day });
  }
  return out;
}

/** Nur der geltende Stand je Knoten (für „Discovery Rankings.json“, gelesen von Viktor und Greta). */
export function currentDesk(briefings) {
  const d = deskOf(briefings);
  const first = (o) => Object.values(o).map((l) => l[0]);
  return { hypo: first(d.hypo), trend: first(d.trend) };
}
