/**
 * Vergleich (Bulk-Leiste, seit 13.12.2026) – reine Logik für `components/compare-board.js`.
 *
 * Drei Bausteine, alle währungsneutral:
 *   - Treemap: Sub-Sektor → Titel, Fläche = Börsenwert grob in USD (`USD_PER`), wahlweise gestaucht (√).
 *   - Kursverlauf: Tagesschlüsse je Titel, auf 100 zum Startdatum des Zeitraums indexiert.
 *   - Bewertung: Fair% und PTØ% als Abstand zum Kurs (werden vom Aufrufer geliefert), KGV, RSI.
 *
 * Kursreihen in dieser Reihenfolge: gespeicherte Tageskerzen (`swing_analysis.ohlc`), EUR-Basis
 * (`eur_basis`, nur Fremdwährungen), sonst die in der Sitzung nachgeladene LS-Historie (`hist`-Argument).
 */

import { USD_PER } from './rankings-filter.js?v=20261126a';

export const COMPARE_MAX = 10;
export const COMPARE_MIN = 2;

/** Serienfarbe (Token) je Position in der Auswahl. Zehn Slots, nie zyklisch. */
export const seriesColor = (i) => `var(--series-${i + 1})`;

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Börsenwert grob in USD (nur für Flächen, nicht für Aussagen). */
export function mcapUsd(c) {
  const cap = num(c?.tv_data?.market_cap);
  if (!(cap > 0)) return null;
  const rate = USD_PER[String(c.currency ?? c.tv_data?.currency ?? 'USD').toUpperCase()] ?? 1;
  return cap * rate;
}

/**
 * Gruppen für die Treemap: je Sub-Sektor die Titel mit Fläche.
 * Titel ohne Börsenwert bekommen den kleinsten vorhandenen Wert, damit sie sichtbar bleiben.
 * @param {Array<{c:object,i:number}>} items
 * Jede Kachel bekommt mindestens 12 % der Gesamtfläche (`MIN_SHARE`).
 * @param {{sqrt?:boolean}} opts
 */
export function treemapGroups(items, { sqrt = true } = {}) {
  const caps = items.map(({ c }) => mcapUsd(c)).filter((v) => v > 0);
  const floor = caps.length ? Math.min(...caps) : 1e9;
  const groups = new Map();
  for (const { c, i } of items) {
    const sub = c.sub_sector || c.tv_data?.industry || c.sector || 'Ohne Sub-Sektor';
    const cap = mcapUsd(c);
    const size = sqrt ? Math.sqrt(cap ?? floor) : (cap ?? floor);
    if (!groups.has(sub)) groups.set(sub, { sub, sector: c.sector ?? null, items: [] });
    groups.get(sub).items.push({ c, i, cap, size, missingCap: cap == null });
  }
  // Mindestfläche je Kachel (12 % der Summe), damit kleine Titel samt Gruppenbeschriftung lesbar bleiben.
  const all = [...groups.values()].flatMap((g) => g.items);
  const minSize = all.reduce((t, x) => t + x.size, 0) * MIN_SHARE;
  for (const x of all) x.size = Math.max(x.size, minSize);
  return [...groups.values()].sort((a, b) => sum(b) - sum(a));
}
const MIN_SHARE = 0.12;
const sum = (g) => g.items.reduce((s, x) => s + x.size, 0);

const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

/** Tagesschlüsse eines Titels aus den gespeicherten Daten → {src, t:[YYYY-MM-DD], c:[Schluss]} oder null. */
export function storedSeries(c) {
  const ohlc = c?.swing_analysis?.ohlc;
  if (Array.isArray(ohlc) && ohlc.length >= 15) {
    const t = [], v = [];
    for (const b of ohlc) if (isDay(b?.date) && num(b.c) > 0) { t.push(b.date.slice(0, 10)); v.push(+b.c); }
    if (t.length >= 15) return { src: 'Kerzen', t, c: v };
  }
  const eb = c?.eur_basis;
  if (Array.isArray(eb?.t) && Array.isArray(eb?.c) && eb.t.length >= 15) {
    const t = [], v = [];
    eb.t.forEach((d, k) => { if (isDay(d) && num(eb.c[k]) > 0) { t.push(d.slice(0, 10)); v.push(+eb.c[k]); } });
    if (t.length >= 15) return { src: 'EUR-Basis', t, c: v };
  }
  return null;
}

/** Ist die Reihe aktuell genug (letzter Tag höchstens `days` Kalendertage alt)? */
export function seriesFresh(s, now = Date.now(), days = 7) {
  if (!s?.t?.length) return false;
  const last = Date.parse(`${s.t[s.t.length - 1]}T00:00:00Z`);
  return Number.isFinite(last) && now - last <= days * 86400000;
}

/** Beste Reihe: frisch gespeichert > nachgeladen > alt gespeichert. */
export function pickSeries(c, hist, now = Date.now()) {
  const st = storedSeries(c);
  if (st && seriesFresh(st, now)) return st;
  if (hist?.t?.length >= 15) return { src: 'LS-Historie', t: hist.t, c: hist.c };
  return st ? { ...st, stale: true } : null;
}

export const RANGES = [
  { key: '1M', months: 1 },
  { key: '3M', months: 3 },
  { key: '6M', months: 6 },
];

/** Startdatum des Zeitraums, gerechnet vom jüngsten Tag aller Reihen. */
export function rangeStart(seriesList, months) {
  const last = seriesList.reduce((m, s) => (s?.t?.length && s.t[s.t.length - 1] > m ? s.t[s.t.length - 1] : m), '');
  if (!last) return null;
  const d = new Date(`${last}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

/**
 * Reihe ab `start` auf 100 indexiert → [{t, v}] (t = YYYY-MM-DD). Basis = erster Tag ≥ start;
 * fehlt der Anfang (Reihe beginnt später), startet sie am eigenen ersten Tag bei 100.
 */
export function rebase(s, start) {
  if (!s?.t?.length) return [];
  let k = s.t.findIndex((d) => d >= start);
  if (k < 0) return [];
  const base = s.c[k];
  const out = [];
  for (; k < s.t.length; k++) out.push({ t: s.t[k], v: (s.c[k] / base) * 100 });
  return out.length >= 2 ? out : [];
}

/** RSI-Band: unter 30 überverkauft, über 70 überkauft. */
export function rsiBand(rsi) {
  if (rsi == null) return null;
  if (rsi < 30) return 'low';
  if (rsi > 70) return 'high';
  return 'mid';
}

/** KGV nur positiv und endlich, sonst null („n. a.“). */
export function peOf(c) {
  const pe = num(c?.tv_data?.pe_ttm);
  return pe != null && pe > 0 && Number.isFinite(pe) ? pe : null;
}

/** Achsenbereich der Hantel in %: umfasst alle Werte, mindestens −20…+40, gekappt bei −60…+100 (Ausreisser am Rand). */
export function dumbbellDomain(values) {
  const v = values.filter((x) => x != null && Number.isFinite(x));
  let lo = Math.min(-20, ...v), hi = Math.max(40, ...v);
  lo = Math.max(-60, Math.floor(lo / 10) * 10);
  hi = Math.min(100, Math.ceil(hi / 10) * 10);
  return [lo, hi];
}

// Abkürzungen, nach denen ein Punkt keinen Satz beendet.
const ABBR = /(?:^|\s)(?:Inc|Corp|Co|Ltd|Ltda|Plc|PLC|LLC|Mr|Mrs|Ms|Dr|St|No|Nos|vs|approx|incl|e\.g|i\.e|U\.S|U\.K|S\.A|N\.V|A\.G|z\.B|bzw|ca|Nr|[A-Z])\.$/;

/**
 * Erster Satz eines Firmenprofils (`company_profile.description`), höchstens `max` Zeichen.
 * Ein Punkt beendet den Satz nur vor Leerzeichen + Grossbuchstabe/Ziffer und nicht nach einer Abkürzung.
 */
export function firstSentence(text, max = 280) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const re = /[.!?](?=\s+["'“(]?[A-ZÄÖÜ0-9])/g;
  let m, end = -1;
  while ((m = re.exec(t))) {
    if (!ABBR.test(t.slice(Math.max(0, m.index - 12), m.index + 1))) { end = m.index + 1; break; }
  }
  let s = end > 0 ? t.slice(0, end) : t.replace(/\s*…$/, '');
  if (s.length > max) s = s.slice(0, max).replace(/\s+\S*$/, '') + ' …';
  return s;
}
