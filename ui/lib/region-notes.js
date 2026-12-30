/**
 * Gretas Texte je Region (seit 30.12.2026, Vorgabe David) — reine Logik, ohne Netz.
 *
 * Feld `regions` im Eintrag `kind: daily`: [{ key: 'us'|'eu'|'asia', lage, trend?, folge?, neu?: [{ term, since }] }], je Zeile höchstens `RN.len` Zeichen.
 *   lage   was den Markt bewegt und wie breit · trend  Trendthema: läuft weiter, dreht oder verliert Kraft · folge  betroffene Sektoren, Bezug zu den Thesen
 *   neu    Begriffe aus diesen Zeilen, die die App fettet; `since` = Tag der ersten Meldung.
 * Neu heißt: Das Thema kam in den fünf Handelstagen vor `since` nicht vor, und `since` ist der Tag des Eintrags oder der Handelstag davor.
 * Prüft `push.mjs` beim Speichern: `validateRegions` lehnt falsche Einträge ab, `pruneNew` nimmt die Fettung weg, wenn frühere Einträge den Begriff schon nennen.
 */
import { isNyseTradingDay } from './market-calendar.js?v=20261230a';

export const RN = { len: 220, neu: 3, lines: ['lage', 'trend', 'folge'], back: 5 };
export const RN_LABEL = { lage: 'Lage', trend: 'Trendthema', folge: 'Folge' };
const KEYS = ['us', 'eu', 'asia'], DAY = /^\d{4}-\d{2}-\d{2}$/;

/** n Handelstage (NYSE) vor `day`. */
export function tradingDaysBack(day, n) {
  let d = day;
  while (n > 0) { d = new Date(Date.parse(`${d}T12:00:00Z`) - 864e5).toISOString().slice(0, 10); if (isNyseTradingDay(d)) n--; }
  return d;
}
const textOf = (r) => RN.lines.map((k) => r?.[k]).filter(Boolean).join(' ');
const has = (text, term) => text.toLowerCase().includes(term.toLowerCase());

export function validateRegions(list, day) {
  if (list == null) return [];
  if (!Array.isArray(list)) return ['regions ist keine Liste'];
  const errs = [], seen = new Set(), oldest = DAY.test(day ?? '') ? tradingDaysBack(day, 1) : null;
  list.forEach((r, i) => {
    const at = `regions[${i}]`;
    if (!KEYS.includes(r?.key)) errs.push(`${at}: key muss ${KEYS.join('|')} sein`);
    else if (seen.has(r.key)) errs.push(`${at}: ${r.key} steht doppelt`); else seen.add(r.key);
    if (!r?.lage) errs.push(`${at}: lage fehlt`);
    for (const k of RN.lines) if (r?.[k] != null && (typeof r[k] !== 'string' || r[k].length > RN.len)) errs.push(`${at}: ${k} braucht Text bis ${RN.len} Zeichen`);
    if (r?.neu == null) return;
    if (!Array.isArray(r.neu) || r.neu.length > RN.neu) { errs.push(`${at}: neu ist eine Liste mit höchstens ${RN.neu} Begriffen`); return; }
    for (const n of r.neu) {
      if (typeof n?.term !== 'string' || n.term.trim().length < 3) { errs.push(`${at}: neu braucht term ab 3 Zeichen`); continue; }
      if (!has(textOf(r), n.term)) errs.push(`${at}: „${n.term}“ steht in keiner Zeile`);
      if (!DAY.test(n.since ?? '')) errs.push(`${at}: since von „${n.term}“ ist kein JJJJ-MM-TT`);
      else if (oldest && (n.since < oldest || n.since > day)) errs.push(`${at}: „${n.term}“ ist nicht neu (since ab ${oldest})`);
    }
  });
  return errs;
}

/** Nimmt Begriffe aus `neu`, die in den fünf Handelstagen vor `since` schon in einem Eintrag standen → entfernte Begriffe. */
export function pruneNew(entry, briefings) {
  const gone = [];
  for (const r of entry?.regions ?? []) if (r.neu) r.neu = r.neu.filter((n) => {
    const from = tradingDaysBack(n.since, RN.back);
    const old = (briefings ?? []).some((b) => (b?.kind ?? 'daily') === 'daily' && b.day >= from && b.day < n.since && (b.regions ?? []).some((x) => has(textOf(x), n.term)));
    if (old) gone.push(n.term);
    return !old;
  });
  return gone;
}

/** Texte je Region, nur am Tag des Eintrags; ältere gelten als veraltet → { us: { lines: [[Label, Text]], bold: [Begriff] }, … } */
export function regionNotes(note, today) {
  if (!note || note.day !== today || !Array.isArray(note.regions) || validateRegions(note.regions, note.day).length) return {};
  return Object.fromEntries(note.regions.map((r) => [r.key, { lines: RN.lines.filter((k) => r[k]).map((k) => [RN_LABEL[k], r[k]]), bold: (r.neu ?? []).map((n) => n.term), text: textOf(r) }]));
}

/** Text in Stücke [{ t, b }] zerlegen; `b` = fett. Jeder Begriff nur an der ersten Stelle. */
export function boldParts(text, terms) {
  const hits = terms.map((x) => [text.toLowerCase().indexOf(x.toLowerCase()), x.length]).filter((h) => h[0] >= 0).sort((a, b) => a[0] - b[0]), out = [];
  let pos = 0;
  for (const [i, n] of hits) { if (i < pos) continue; if (i > pos) out.push({ t: text.slice(pos, i), b: false }); out.push({ t: text.slice(i, i + n), b: true }); pos = i + n; }
  if (pos < text.length) out.push({ t: text.slice(pos), b: false });
  return out;
}
