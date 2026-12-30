/**
 * Bausteine einer Titelzeile, gemeinsam für Monitor › Umbrüche und die Kartenansicht der Liste (seit 30.12.2026): Kurslinie, was die Firma macht, Börsenwert.
 */
import { pathOf } from '../lib/upheaval.js?v=20261230a';
import { groupName } from '../lib/dyn-groups.js?v=20261229f';
import { businessFocus } from '../lib/business-focus.js?v=20261229f';
import { mcapUsd } from '../lib/compare-data.js?v=20261213d';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Kurslinie der letzten 3 Monate aus fünf Punkten, die letzte Woche kräftig; `dir` = Richtung der Farbe. */
export function spark(tv, dir) {
  const v = pathOf(tv ?? {}), X = [1, 24, 46, 60, 67], pts = v.map((y, i) => [X[i], y]).filter((p) => p[1] != null);
  if (pts.length < 3) return '<span></span>';
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), P = (l) => l.map(([x, y]) => `${x},${(20 - ((y - lo) / (hi - lo || 1)) * 17).toFixed(1)}`).join(' ');
  return `<svg class="um-spark" viewBox="0 0 68 22" width="68" height="22" aria-hidden="true"><polyline points="${P(pts.filter((p) => p[0] <= 46))}"/><polyline class="${dir > 0 ? 'pos' : 'neg'}" points="${P(pts.filter((p) => p[0] >= 46))}"/></svg>`;
}
/** Was die Firma macht: Firmentext, sonst Schlagwörter, sonst Branche. */
export const about = (c) => c.biz?.de ?? (businessFocus(c).map((f) => f.label).join(', ') || (c.sub_sector ? groupName(c.sub_sector) : ''));
export const capText = (c) => { const v = mcapUsd(c); return v == null ? null : v >= 1e9 ? `${(v / 1e9).toFixed(v < 1e10 ? 1 : 0).replace('.', ',')} Mrd. $` : `${Math.round(v / 1e6)} Mio. $`; };
/** Branche und Schlagwörter ohne Dopplung. */
export const tagsOf = (c) => [...new Set([c.sub_sector && groupName(c.sub_sector), ...businessFocus(c).map((f) => f.label)].filter(Boolean))];
