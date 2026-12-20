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
// Seit 20.12.2026 deckt Greta alle Sektoren ab (eine Grundhypothese je Sektor plus vertiefte Sub-Sektoren), daher mehr Platz.
const MAX_ITEMS = { hypo: 32, trend: 40 };
const MAX_BYTES = 40000;          // der market-Blob wird beim App-Start geladen
const MAX_CHECKS = 3;

/**
 * Messbare Bruchpunkte (seit 20.12.2026, Viktor): Je Hypothese bis zu drei `checks` {metric, op '<'|'>', value, label?}.
 * Der Monitor-Lauf und die App rechnen sie gegen die Kennzahlen des Knotens (`sector_desk.stats`), statt dass jemand
 * den Text von `invalid_if` lesen muss. Werte in Prozent bzw. Prozentpunkten.
 */
export const CHECK_METRICS = {
  mkt_p1:    { label: 'Markt 1M',             get: (r) => r?.mkt?.p1 },
  mkt_p3:    { label: 'Markt 3M',             get: (r) => r?.mkt?.p3 },
  mkt_p6:    { label: 'Markt 6M',             get: (r) => r?.mkt?.p6 },
  mkt_br50:  { label: 'Breite über SMA50',    get: (r) => r?.mkt?.br50 },
  mkt_br200: { label: 'Breite über SMA200',   get: (r) => r?.mkt?.br200 },
  etf_rel_1m:{ label: 'ETF rel. MSCI World 1M', get: (r) => r?.etf?.rel_1m },
  etf_rel_3m:{ label: 'ETF rel. MSCI World 3M', get: (r) => r?.etf?.rel_3m },
  own_br200: { label: 'Eigene Titel über SMA200', get: (r) => r?.above_sma200_pct },
  own_p3:    { label: 'Eigene Titel 3M (Median)', get: (r) => r?.perf_3m },
};
const OPS = ['<', '>'];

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
    if (it?.checks != null) {
      if (!Array.isArray(it.checks) || it.checks.length > MAX_CHECKS) errs.push(`${at}.checks: Liste mit höchstens ${MAX_CHECKS} Einträgen`);
      else it.checks.forEach((c, j) => {
        if (!CHECK_METRICS[c?.metric]) errs.push(`${at}.checks[${j}].metric muss ${Object.keys(CHECK_METRICS).join('|')} sein`);
        if (!OPS.includes(c?.op)) errs.push(`${at}.checks[${j}].op muss < oder > sein`);
        if (!Number.isFinite(c?.value)) errs.push(`${at}.checks[${j}].value muss eine Zahl sein`);
      });
    }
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

/**
 * Kurzstand eines Knotens für ein Badge (Detail-Sheet, seit 20.12.2026): geltende Hypothese plus Viktors Trend.
 * Nur die eigene Hypothese des Knotens; verworfene zählen nicht. null = keine.
 */
export function deskBadge(desk, sector, sub = null) {
  if (!desk || !sector) return null;
  const key = sub ? `${sector}\u0001${sub}` : sector;
  const h = desk.hypo?.[key]?.[0];
  if (!h || h.status === 'verworfen') return null;
  const t = desk.trend?.[key]?.[0] ?? null;
  return { stance: h.stance, confidence: h.confidence, horizon: h.horizon, thesis: h.thesis, day: h.day,
    trend: t?.phase ?? null, contra: t?.vs_hypo === 'widerspricht' };
}

/** Nur der geltende Stand je Knoten (für „Discovery Rankings.json“, gelesen von Viktor und Greta). */
export function currentDesk(briefings) {
  const d = deskOf(briefings);
  const first = (o) => Object.values(o).map((l) => l[0]);
  return { hypo: first(d.hypo), trend: first(d.trend) };
}

/* ── Prüfung (seit 20.12.2026) ────────────────────────────────────────────── */

/** Kennzahlen-Zeile eines Knotens aus `sector_desk.stats` (Sektor bzw. Sub-Sektor). */
export const statsRow = (stats, it) => (stats ?? []).find((r) => r.sector === it?.sector && (r.sub_sector ?? null) === (it?.sub_sector ?? null)) ?? null;

/** Bruchpunkte gegen die aktuellen Kennzahlen → [{ ...check, label, now, hit }] (hit = Bruchpunkt erreicht, now null = kein Wert). */
export function evalChecks(it, row) {
  return (it?.checks ?? []).map((c) => {
    const m = CHECK_METRICS[c.metric];
    const v = m?.get(row);
    const now = v == null || !Number.isFinite(Number(v)) ? null : Number(v);
    return { ...c, label: c.label || m?.label || c.metric, now, hit: now == null ? null : c.op === '<' ? now < c.value : now > c.value };
  });
}

/** Ab diesen Werten urteilt die Messung (Tage seit Aufstellung, Abstand zum Weltmarkt in Prozentpunkten). */
export const REVIEW = { minDays: 14, band: 2, neutralBand: 3 };

/**
 * Hält die Haltung? Branchen-ETF gegen MSCI World seit dem Tag der Hypothese.
 * @param {object} it    Hypothese (mit `day`)
 * @param {number|null} etfPct    ETF seit `day` in %
 * @param {number|null} worldPct  MSCI World seit `day` in %
 * @returns {{ rel, days, verdict:'richtig'|'falsch'|'offen'|'zu früh' }|null}
 */
export function reviewHypo(it, etfPct, worldPct, today = new Date().toISOString().slice(0, 10)) {
  if (etfPct == null || worldPct == null || !it?.day) return null;
  const rel = Math.round((etfPct - worldPct) * 10) / 10;
  const days = Math.round((Date.parse(today) - Date.parse(it.day)) / 86400000);
  let verdict = 'offen';
  if (days < REVIEW.minDays) verdict = 'zu früh';
  else if (it.stance === 'neutral') verdict = Math.abs(rel) <= REVIEW.neutralBand ? 'richtig' : 'falsch';
  else if (Math.abs(rel) >= REVIEW.band) verdict = (rel > 0) === (it.stance === 'positiv') ? 'richtig' : 'falsch';
  return { rel, days, verdict };
}
