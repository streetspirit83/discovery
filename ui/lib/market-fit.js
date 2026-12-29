/**
 * Rückenwind oder Gegenwind der Branche (seit 25.12.2026, Vorgabe David). Seit 29.12.2026 an zwei Stellen mit derselben Rechnung: je Titel als Hinweis in der
 * Risikosteuerung der Handelsregel (`marketFit`, sperrt nichts mehr) und je Sektor und Sub-Sektor in Märkte › Sektoren (`nodeFit`). Reine Logik.
 *
 *   1 Branche  Anteil der Aktien über ihrer SMA200 im Sub-Sektor der Region (`market-regime.js`), unter `minRows` Titeln im Sektor, sonst Gesamtmarkt:
 *              unter 40 % bremst · 40 bis 50 % gemischt · ab 50 % trägt
 *   2 Thema    Business Focus des Titels gegen den Themen-Radar: Rückenwind +1 · Gegenwind −1 (Prüfliste zählt nicht)
 *   3 These    geltende Hypothese des Sub-Sektors, sonst des Sektors: positiv +1 · negativ −1; widerlegt oder Trend widerspricht → zählt nicht
 *
 * Die Branche entscheidet, Thema und These verschieben zusammen höchstens um eine Stufe. Ein schwacher Gesamtmarkt macht aus „trägt“ höchstens „gemischt“.
 * `parts` weist jede Ebene einzeln aus (Vorgabe David, 26.12.2026): Sektor · Sub-Sektor · jedes Thema · These · Gesamtmarkt; `lead` = diese Breite entscheidet.
 * Schwellen gesetzt, nicht im Rückblick geprüft.
 */
import { REGIME, GROUP_SEP } from './market-regime.js?v=20261226h';
import { businessFocus } from './business-focus.js?v=20261229f';

export const FIT = { weak: REGIME.breadth, ok: 50, themeMaxDays: 21 };
export const FIT_WORD = { [-1]: 'Gegenwind', 0: 'gemischt', 1: 'Rückenwind' };
export const FIT_STATE = { ok: 'Rückenwind', warn: 'gemischt', stop: 'Gegenwind', na: 'keine Daten' };
const voteOf = (breadth) => (breadth < FIT.weak ? -1 : breadth < FIT.ok ? 0 : 1);

function branchOf(c, m) {
  if (!m) return null;
  const sub = m.subs?.[`${c.sector}${GROUP_SEP}${c.sub_sector}`], sec = m.sectors?.[c.sector];
  const [kind, name, g] = sub ? ['Sub-Sektor', c.sub_sector, sub] : sec ? ['Sektor', c.sector, sec] : [];
  if (g) return { kind, name, n: g[0], breadth: g[1], vote: voteOf(g[1]) };
  return { kind: 'Gesamtmarkt', name: m.label, n: null, breadth: m.breadth, vote: m.weak ? -1 : 1 };
}

function themesOf(c, themes, now) {
  if (!themes?.lists || !(now - Date.parse(themes.day) <= FIT.themeMaxDays * 864e5)) return { vote: 0, hits: [], known: false };
  const keys = new Map(businessFocus(c).map((f) => [f.key, f.label])), hits = [];
  for (const [list, v] of [['up', 1], ['down', -1], ['check', 0]]) for (const x of themes.lists[list] ?? []) if (keys.has(x.key)) hits.push({ key: x.key, label: keys.get(x.key), list, v });
  return { vote: Math.sign(hits.reduce((s, h) => s + h.v, 0)), hits, known: true };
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

/** Jede Ebene als eigene Zeile: { kind, name, vote (−1|0|1|null), text, breadth, lead }. `vote` null = ohne Wertung. */
function partsOf(c, m, b, t, h) {
  const out = [], none = m ? `unter ${REGIME.minGroup} Titel` : 'noch nicht geladen';
  for (const [kind, name, g] of [['Sektor', c.sector, m?.sectors?.[c.sector]], ['Sub-Sektor', c.sub_sector, m?.subs?.[`${c.sector}${GROUP_SEP}${c.sub_sector}`]]]) {
    if (!name) continue;
    out.push(g ? { kind, name, vote: voteOf(g[1]), breadth: g[1], n: g[0], text: null, lead: b?.kind === kind } : { kind, name, vote: null, breadth: null, text: none, lead: false });
  }
  const SIG = { up: [1, null], down: [-1, null], check: [0, 'Kurs schwach, Geschäft stark'] };
  const focus = businessFocus(c);
  for (const f of focus) {
    const x = t.hits.find((y) => y.key === f.key), [vote, text] = x ? SIG[x.list] : [null, t.known ? 'kein klares Signal' : 'keine Daten'];
    out.push({ kind: 'Thema', name: f.label, vote, breadth: null, text, lead: false });
  }
  if (!focus.length) out.push({ kind: 'Thema', name: 'nicht erkannt', vote: null, breadth: null, text: 'Firmenprofil fehlt', lead: false });
  out.push(h ? { kind: 'These', name: h.level === 'Sektor' ? c.sector : c.sub_sector, vote: h.off ? null : h.vote, breadth: null, text: h.off ? `zählt nicht, ${h.off}` : h.stance, lead: false }
    : { kind: 'These', name: 'keine', vote: null, breadth: null, text: null, lead: false });
  if (m) out.push({ kind: 'Gesamtmarkt', name: m.label, vote: m.weak ? -1 : 1, breadth: m.breadth, index: m.name, dist: m.dist, text: null, lead: b?.kind === 'Gesamtmarkt' });
  return out;
}

/**
 * @param m Marktlage der Region (`marketRegime`) oder null · @param {{desk?:object, themes?:object}} ctx Sektor-Desk, Block `theme_signal`
 * @returns { state: ok|warn|stop|na, head, parts, capped } — Namen und `head` sind reiner Text (beim Einsetzen maskieren).
 */
export function marketFit(c, m, { desk = null, themes = null } = {}, now = Date.now()) {
  const b = branchOf(c, m), t = themesOf(c, themes, now), h = thesisOf(c, desk), parts = partsOf(c, m, b, t, h);
  return { ...verdictOf(b, t, h, m), parts };
}

/** Breite entscheidet, Thema und These verschieben zusammen um höchstens eine Stufe, ein schwacher Gesamtmarkt deckelt auf „gemischt“. */
function verdictOf(b, t, h, m) {
  if (!b) return { state: 'na', head: '', why: [], capped: false };
  const why = [t.vote > 0 ? 'Thema mit Rückenwind' : t.vote < 0 ? 'Thema mit Gegenwind' : null, h?.vote > 0 ? 'These positiv' : h?.vote < 0 ? 'These negativ' : null].filter(Boolean);
  const head = [b.kind === 'Gesamtmarkt' ? `Gesamtmarkt ${m.label} ${b.vote < 0 ? 'schwach' : 'stabil'}` : `${b.name}: ${Math.round(b.breadth)} % der Aktien über SMA200`, ...why].join(', ');
  const shift = Math.sign(t.vote + (h?.vote ?? 0)), level = Math.max(-1, Math.min(1, b.vote + shift));
  const capped = level > 0 && !!m.weak;
  return { state: level < 0 ? 'stop' : level === 0 || capped ? 'warn' : 'ok', head, why, capped };
}

/**
 * Dieselbe Rechnung für einen Knoten der Sektor-Map. Themen zählen beim Sub-Sektor, dem der Themen-Radar sie zuordnet, nicht beim ganzen Sektor.
 * @param node { level: 'sector'|'sub', name, sector } · @param m Marktlage der Region oder null
 * @returns null (Region hat hier zu wenige Titel) oder { state, why, capped, breadth, n }.
 */
export function nodeFit(node, m, { desk = null, themes = null } = {}, now = Date.now()) {
  const sub = node.level === 'sub', c = sub ? { sector: node.sector, sub_sector: node.name } : { sector: node.name };
  const b = branchOf(c, m);
  if (!b || b.kind !== (sub ? 'Sub-Sektor' : 'Sektor')) return null;
  const fresh = sub && themes?.lists && now - Date.parse(themes.day) <= FIT.themeMaxDays * 864e5;
  const count = (list) => (fresh ? (themes.lists[list] ?? []).filter((x) => x.sector === c.sector && x.sub_sector === c.sub_sector).length : 0);
  const v = verdictOf(b, { vote: Math.sign(count('up') - count('down')) }, thesisOf(c, desk), m);
  return { state: v.state, why: v.why, capped: v.capped, breadth: b.breadth, n: b.n };
}
