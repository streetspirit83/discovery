/**
 * KI-Kennzeichnung (seit 27.12.2026, Vorgabe David): Inhalte der KI-Rollen (Greta, Viktor, Jonas, Mira) tragen das Label „KI“,
 * und Reiter mit einem neuen, noch nicht geöffneten KI-Eintrag einen Punkt. „Gesehen“ merkt sich jedes Gerät (localStorage),
 * je Fach (`slot`) der Stempel des zuletzt geöffneten Eintrags (Art · Tag · Speicherzeit, ein neuer Lauf am selben Tag zählt neu).
 * Regelbasierte Inhalte (Ampel, Analysten-Scout, Themen-Signal, Live-Daten) tragen kein Label.
 */
import { icons } from './icons.js?v=20261123a';

const LS = 'discovery_ai_seen';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Label „KI“ (Lucide sparkles, Farbe --ai); `who` = Rolle für den Tooltip. */
export const aiFlag = (who = '') => `<span class="ai-flag" title="${esc(`KI-generiert${who ? ` · ${who}` : ''}`)}">${icons.sparkles}KI</span>`;

/** Fächer → welche Einträge des market-Blobs hineinfallen. daily = nur Gretas Tageseinträge, nicht die Ampel. */
export const AI_SLOTS = {
  daily:   (b) => (b?.kind ?? 'daily') === 'daily',
  preview: (b) => b?.kind === 'preview',
  watch:   (b) => b?.kind === 'watch',
  scout:   (b) => b?.kind === 'scout',
  team:    (b) => b?.kind === 'team',
  smap:    (b) => b?.kind === 'hypo' || b?.kind === 'trend',
};
export const BRIEFING_SLOTS = ['daily', 'preview', 'watch', 'team']   /* scout → Monitor, smap → Märkte */;

const stamp = (b) => (b ? `${b.kind ?? 'daily'}:${b.day}:${b.saved_at ?? ''}` : null);
const newer = (a, b) => (String(b.day) > String(a.day) || (b.day === a.day && String(b.saved_at ?? '') > String(a.saved_at ?? '')) ? b : a);

/** Neuester Eintrag je Fach → { slot: stamp } */
export function aiStamps(briefings) {
  const out = {};
  for (const [slot, test] of Object.entries(AI_SLOTS)) {
    const list = (briefings ?? []).filter((b) => b?.day && test(b));
    if (list.length) out[slot] = stamp(list.reduce(newer));
  }
  return out;
}

const read = () => { try { return JSON.parse(localStorage.getItem(LS) ?? '{}') ?? {}; } catch { return {}; } };

/** Ist der neueste KI-Eintrag des Fachs noch nicht geöffnet? */
export const aiIsNew = (stamps, slot) => !!stamps?.[slot] && read()[slot] !== stamps[slot];

/** Fach als gesehen merken; meldet `discovery:ai-seen`, damit die Punkte an den Knöpfen der unteren Leiste nachziehen. */
export function aiMarkSeen(stamps, slot) {
  if (!stamps?.[slot] || read()[slot] === stamps[slot]) return;
  const s = read();
  s[slot] = stamps[slot];
  try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* voll oder privat: Punkt bleibt */ }
  window.dispatchEvent(new CustomEvent('discovery:ai-seen', { detail: { slot } }));
}

/** Punkt für Reiter/Knöpfe. */
export const aiDot = () => '<i class="ai-dot" aria-label="neu"></i>';
