/**
 * „Markt trägt“ je Titel (seit 25.12.2026, Vorgabe David): Regel 1 der Handelsregeln bewertet Branche und Thema des Titels statt nur USA/Europa.
 * Reine Logik, dieselben Einträge wie in Monitor › Sektor-Map (Sub-Sektor → Sektor, Themen-Radar, Investmenthypothese).
 *
 *   1 Branche  Anteil der Aktien über ihrer SMA200 im Sub-Sektor der Region (`market-regime.js`), unter `minRows` Titeln im Sektor, sonst Gesamtmarkt:
 *              unter 40 % bremst · 40 bis 50 % gemischt · ab 50 % trägt
 *   2 Thema    Business Focus des Titels gegen den Themen-Radar: Rückenwind +1 · Gegenwind −1 (Prüfliste zählt nicht)
 *   3 These    geltende Hypothese des Sub-Sektors, sonst des Sektors: positiv +1 · negativ −1; widerlegt oder Trend widerspricht → zählt nicht
 *
 * Die Branche entscheidet, Thema und These verschieben zusammen höchstens um eine Stufe. Ein schwacher Gesamtmarkt macht aus „trägt“ höchstens „gemischt“.
 * Schwellen gesetzt, nicht im Rückblick geprüft.
 */
import { REGIME, GROUP_SEP } from './market-regime.js?v=20261225i';
import { businessFocus } from './business-focus.js?v=20261222c';

export const FIT = { weak: REGIME.breadth, ok: 50, themeMaxDays: 21 };
const WORD = { [-1]: 'bremst', 0: 'gemischt', 1: 'trägt' };

function branchOf(c, m) {
  if (!m) return null;
  const sub = m.subs?.[`${c.sector}${GROUP_SEP}${c.sub_sector}`], sec = m.sectors?.[c.sector];
  const [kind, name, g] = sub ? ['Sub-Sektor', c.sub_sector, sub] : sec ? ['Sektor', c.sector, sec] : [];
  if (g) return { kind, name, n: g[0], breadth: g[1], vote: g[1] < FIT.weak ? -1 : g[1] < FIT.ok ? 0 : 1 };
  return { kind: 'Gesamtmarkt', name: m.label, n: null, breadth: m.breadth, vote: m.weak ? -1 : 1 };
}

function themesOf(c, themes, now) {
  if (!themes?.lists || !(now - Date.parse(themes.day) <= FIT.themeMaxDays * 864e5)) return { vote: 0, hits: [], known: false };
  const keys = new Map(businessFocus(c).map((f) => [f.key, f.label])), hits = [];
  for (const [list, v] of [['up', 1], ['down', -1], ['check', 0]]) for (const x of themes.lists[list] ?? []) if (keys.has(x.key)) hits.push({ label: keys.get(x.key), list, v });
  return { vote: Math.sign(hits.reduce((s, h) => s + h.v, 0)), hits, known: keys.size > 0 };
}

function thesisOf(c, desk) {
  for (const [level, key] of [['Sub-Sektor', `${c.sector}\u0001${c.sub_sector}`], ['Sektor', c.sector]]) {
    const h = desk?.hypo?.[key]?.[0];
    if (!h || h.status === 'verworfen') continue;
    const off = desk.health?.[key]?.health === 'widerlegt' ? 'widerlegt' : desk.trend?.[key]?.[0]?.vs_hypo === 'widerspricht' ? 'Trend widerspricht' : null;
    return { level, stance: h.stance, off, vote: off ? 0 : { positiv: 1, negativ: -1 }[h.stance] ?? 0 };
  }
  return null;
}

/**
 * @param m Marktlage der Region (`marketRegime`) oder null · @param {{desk?:object, themes?:object}} ctx Sektor-Desk, Block `theme_signal`
 * @returns { state: ok|warn|stop|na, lines: string[], head, capped } — `lines` und `head` sind reiner Text (beim Einsetzen maskieren).
 */
export function marketFit(c, m, { desk = null, themes = null } = {}, now = Date.now()) {
  const b = branchOf(c, m), t = themesOf(c, themes, now), h = thesisOf(c, desk);
  const lines = [], share = (x) => `${Math.round(x)} %`;
  let head = '';
  if (b?.kind === 'Gesamtmarkt') head = `${m.label}: ${b.vote < 0 ? 'Gesamtmarkt schwach' : 'Gesamtmarkt stabil'}`;
  else if (b) head = `${b.name} (${m.label}): ${share(b.breadth)} der ${b.n} Aktien über SMA200`;
  lines.push(!b ? 'Branche: noch nicht geladen' : b.kind === 'Gesamtmarkt' ? 'Branche: zu wenige Vergleichstitel, es zählt der Gesamtmarkt' : `${b.kind} ${WORD[b.vote]}: ${head}`);
  const W = { up: 'Rückenwind', down: 'Gegenwind', check: 'Kurs schwach, Geschäft stark' };
  lines.push(t.hits.length ? `Thema: ${t.hits.map((x) => `${x.label} ${W[x.list]}`).join(', ')}` : t.known ? 'Thema: kein klares Signal' : 'Thema: keine Daten');
  lines.push(h ? `These (${h.level}): ${h.stance}${h.off ? `, zählt nicht (${h.off})` : ''}` : 'These: keine');
  if (!b) return { state: 'na', lines, head, capped: false };
  const why = [t.vote > 0 ? 'Thema mit Rückenwind' : t.vote < 0 ? 'Thema mit Gegenwind' : null, h?.vote > 0 ? 'These positiv' : h?.vote < 0 ? 'These negativ' : null].filter(Boolean);
  if (why.length) head += `, ${why.join(', ')}`;
  const shift = Math.sign(t.vote + (h?.vote ?? 0)), level = Math.max(-1, Math.min(1, b.vote + shift));
  const capped = level > 0 && !!m.weak;
  return { state: level < 0 ? 'stop' : level === 0 || capped ? 'warn' : 'ok', lines, head, capped };
}
