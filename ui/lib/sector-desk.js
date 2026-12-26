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
 * Thesen v2 (seit 21.12.2026, AP3 „Score schärfen“, Ziel 3): Greta entwickelt laufend neue Thesen, schlank und gedeckelt.
 *  - Kettenformat `chain` {driver, effect, winners[], losers[], confirm} – Pflicht für neue und angepasste Hypothesen ab CHAIN_SINCE.
 *    Lesart: Treiber → Wirkung → Profiteure/Verlierer → Bestätigung → Bruch (= `invalid_if` + `checks`).
 *  - Auslöser `trigger` (optional, Text): warum die These jetzt entsteht, meist ein auffälliger Sub-Sektor ohne These (`thesisTriggers`).
 *  - Deckel `THESIS_CAPS`: höchstens 3 neue Sub-Sektor-Thesen je ISO-Woche, höchstens 15 aktive Sub-Sektor-Thesen.
 *    Die 19 Grundhypothesen der Sektoren zählen nicht mit. `push.mjs` prüft das gegen den Blob (`capErrors`).
 *  - Zustand `hypoHealth` intakt | schwächer | widerlegt: rechnet der Monitor-Lauf täglich aus Bruchpunkten, Messung und Viktors Trend.
 */
export const CHAIN_SINCE = '2026-12-22';
export const THESIS_CAPS = { newPerWeek: 3, activeSub: 15 };
export const HEALTH = ['intakt', 'schwächer', 'widerlegt'];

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
    if (it?.trigger != null && typeof it.trigger !== 'string') errs.push(`${at}.trigger muss Text sein`);
    const needChain = (it?.status === 'neu' || it?.status === 'angepasst') && String(entry?.day ?? '') >= CHAIN_SINCE;
    if (it?.chain != null || needChain) {
      const ch = it?.chain;
      const txt = (k) => typeof ch?.[k] === 'string' && ch[k].trim();
      const arr = (k) => ch?.[k] == null || (Array.isArray(ch[k]) && ch[k].every((x) => typeof x === 'string' && x.trim()));
      if (!ch || typeof ch !== 'object') errs.push(`${at}.chain fehlt (Treiber → Wirkung → Profiteure/Verlierer → Bestätigung)`);
      else {
        for (const k of ['driver', 'effect', 'confirm']) if (!txt(k)) errs.push(`${at}.chain.${k} fehlt`);
        if (!arr('winners') || !arr('losers')) errs.push(`${at}.chain.winners/losers müssen Textlisten sein`);
        if (!(ch.winners?.length || ch.losers?.length)) errs.push(`${at}.chain braucht Profiteure oder Verlierer`);
      }
    }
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

/** Briefings → { hypo, trend, health }: je Knoten-Schlüssel die Einträge, neueste zuerst ({ ...item, day, sources }).
 *  `review` = market-Blob `desk_review` (Monitor-Lauf): dann je Knoten der Zustand in `health[key]`. */
export function deskOf(briefings, review = null) {
  const out = { hypo: {}, trend: {}, health: {} };
  for (const r of review?.items ?? []) out.health[deskKey(r)] = r;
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

/* ── Thesen v2: Deckel, Zustand, Auslöser (seit 21.12.2026) ────────────────── */

/** ISO-Woche „JJJJ-Www“ eines Tages. */
export function isoWeek(day) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const w = Math.ceil((Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}

/** Stand der Deckel aus den Briefings (plus optional einem neuen Eintrag, der denselben Tag ersetzt). */
export function capState(briefings, entry = null, today = entry?.day ?? new Date().toISOString().slice(0, 10)) {
  const list = (briefings ?? []).filter((b) => b?.kind === 'hypo' && !(entry && b.day === entry.day));
  if (entry) list.push(entry);
  const desk = deskOf(list);
  const active = Object.values(desk.hypo).map((l) => l[0]).filter((h) => h.sub_sector && h.status !== 'verworfen');
  const week = isoWeek(today);
  // „Neu“ = erste Fassung eines Sub-Sektor-Knotens in dieser Woche (Ersatz nach einer verworfenen These zählt mit).
  const fresh = new Set();
  for (const [key, l] of Object.entries(desk.hypo)) {
    if (!key.includes('\u0001')) continue;
    for (const h of l) if (h.status === 'neu' && isoWeek(h.day) === week) fresh.add(key);
  }
  return { week, active_sub: active.length, new_week: fresh.size,
    room_new: Math.max(0, Math.min(THESIS_CAPS.newPerWeek - fresh.size, THESIS_CAPS.activeSub - active.length)), caps: THESIS_CAPS };
}

/** Deckel-Prüfung für `push.mjs` → Fehlerliste (leer = gut). */
export function capErrors(briefings, entry) {
  if (entry?.kind !== 'hypo') return [];
  const st = capState(briefings, entry);
  const errs = [];
  if (st.new_week > THESIS_CAPS.newPerWeek) errs.push(`höchstens ${THESIS_CAPS.newPerWeek} neue Sub-Sektor-Thesen je Woche (${st.week}: ${st.new_week})`);
  if (st.active_sub > THESIS_CAPS.activeSub) errs.push(`höchstens ${THESIS_CAPS.activeSub} aktive Sub-Sektor-Thesen (jetzt ${st.active_sub}) – erst eine schwache verwerfen`);
  return errs;
}

/** Abstand, ab dem ein Bruchpunkt als „nah“ gilt (Prozentpunkte; Breite in Punkten des Anteils). */
export const NEAR = { mkt_br50: 5, mkt_br200: 5, own_br200: 5, default: 2 };

/**
 * Zustand einer geltenden Hypothese → { health, why[] }.
 * widerlegt = ein Bruchpunkt ausgelöst · schwächer = Bruchpunkt nah, Messung „falsch“ oder Viktors Trend widerspricht · sonst intakt.
 */
export function hypoHealth({ checks = [], verdict = null, contra = false } = {}) {
  const hit = checks.filter((c) => c.hit === true);
  if (hit.length) return { health: 'widerlegt', why: hit.map((c) => `${c.label ?? c.metric} ${c.op} ${c.value} (jetzt ${c.now})`) };
  const why = [];
  for (const c of checks) {
    if (c.now == null) continue;
    if (Math.abs(c.now - c.value) <= (NEAR[c.metric] ?? NEAR.default)) why.push(`${c.label ?? c.metric} nah am Bruchpunkt (${c.now} zu ${c.value})`);
  }
  if (verdict === 'falsch') why.push('ETF läuft gegen die Haltung (Messung gegen MSCI World)');
  if (contra) why.push('Viktors Trend widerspricht');
  return { health: why.length ? 'schwächer' : 'intakt', why };
}

/** Auslöser-Schwellen: wann ein Sub-Sektor ohne eigene These „auffällt“. */
export const TRIGGER = { etfRel1m: 4, vsSector1m: 5, vsSector3m: 8, breadthGap: 20, minCapBn: 20, max: 8 };

/**
 * Auffällige Sub-Sektoren ohne eigene geltende These (für Gretas Routine, im Monitor-Lauf gerechnet).
 * Signale (je erfüllt = Punkte): Branchen-ETF 1M deutlich gegen MSCI World, Markt 1M/3M deutlich gegen den eigenen Sektor,
 * Breite über SMA50 deutlich anders als im Sektor, viele eigene Titel im Momentum-Einstieg (`me` je Zeile, optional).
 * @returns [{ sector, sub_sector, score, dir: 'stark'|'schwach'|'gemischt', reasons[] }] – höchstens TRIGGER.max, stärkste zuerst.
 */
export function thesisTriggers(stats, hypos) {
  const has = new Set((hypos ?? []).filter((h) => h.status !== 'verworfen').map(deskKey));
  const bySector = new Map((stats ?? []).filter((r) => !r.sub_sector).map((r) => [r.sector, r]));
  const out = [];
  for (const r of stats ?? []) {
    if (!r.sub_sector || has.has(deskKey(r))) continue;
    if ((r.mkt?.cap_bn ?? 0) < TRIGGER.minCapBn && (r.n ?? 0) < 3) continue;
    const sec = bySector.get(r.sector);
    const reasons = [];
    let up = 0, down = 0;
    const note = (v, lim, text) => { if (v == null || Math.abs(v) < lim) return; reasons.push(text(v)); if (v > 0) up++; else down++; };
    const f = (v) => `${v > 0 ? '+' : ''}${String(Math.round(v * 10) / 10).replace('.', ',')}`;
    note(r.etf?.rel_1m, TRIGGER.etfRel1m, (v) => `ETF 1M ${f(v)} Pp gegen MSCI World`);
    if (sec?.mkt && r.mkt) {
      note(r.mkt.p1 != null && sec.mkt.p1 != null ? r.mkt.p1 - sec.mkt.p1 : null, TRIGGER.vsSector1m, (v) => `Markt 1M ${f(v)} Pp gegen den Sektor`);
      note(r.mkt.p3 != null && sec.mkt.p3 != null ? r.mkt.p3 - sec.mkt.p3 : null, TRIGGER.vsSector3m, (v) => `Markt 3M ${f(v)} Pp gegen den Sektor`);
      note(r.mkt.br50 != null && sec.mkt.br50 != null ? r.mkt.br50 - sec.mkt.br50 : null, TRIGGER.breadthGap, (v) => `Breite SMA50 ${f(v)} Pp gegen den Sektor`);
    }
    if ((r.me ?? 0) >= 2) { reasons.push(`${r.me} eigene Titel im Momentum-Einstieg`); up++; }
    if (!reasons.length) continue;
    const size = Math.log10(Math.max(10, r.mkt?.cap_bn ?? 10));      // grosse Branchen leicht vorn
    out.push({ sector: r.sector, sub_sector: r.sub_sector, score: Math.round((reasons.length * 10 + size * 3) * 10) / 10,
      dir: up && down ? 'gemischt' : up ? 'stark' : 'schwach', reasons, cap_bn: r.mkt?.cap_bn ?? null, n: r.n ?? 0 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, TRIGGER.max);
}
