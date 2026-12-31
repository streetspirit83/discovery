/**
 * Chartformation als Chart (seit 30.12.2026, Vorgabe David): Schlusskurse, die erkannten Linien und das rechnerische Kursziel. Reine Darstellung, Rechnung in lib/chart-patterns.js.
 * `closes` und alle Preise der Formation in Kerzen-Währung, `f` rechnet in die Anzeige um.
 */
import { zonePrice } from './entry-chart.js?v=20261231zc';

const W = 360, H = 176, L = 4, R = 74, T = 10, B = 10;
export function patternChartSVG(x, closes, f = 1) {
  const n = closes.length - 1, s = Math.max(0, x.from - 18), lines = [x.pole, x.poly, x.curve, x.handle, x.upper, x.lower].filter(Boolean);
  const rim = x.rim ? [[x.from, x.rim], [n, x.rim]] : null, shown = closes.slice(s), pts = [...shown, ...lines.flat().filter(([i]) => i >= s).map((q) => q[1]), ...(x.rim ? [x.rim] : [])];
  let lo = Math.min(...pts), hi = Math.max(...pts); const span = hi - lo, g = x.goal, inG = g && g > lo - 0.6 * span && g < hi + 0.6 * span;
  if (inG) { lo = Math.min(lo, g); hi = Math.max(hi, g); }
  const X = (i) => L + ((i - s) / (n - s)) * (W - L - R), Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B), p = (a) => a.map(([i, v]) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const labels = [[closes[n], 'Kurs', 'now']];
  if (x.rim) labels.push([x.rim, x.kind === 'vshape' ? 'Hoch' : 'Rand', 'muted']); else { labels.push([x.hi, 'oben', 'muted'], [x.lo, 'unten', 'muted']); }
  if (g) labels.push([inG ? g : g > hi ? hi : lo, `Ziel${inG ? '' : g > hi ? ' ↑' : ' ↓'}`, x.tone, g]);
  const ls = labels.map(([v, name, tone, val]) => ({ y: Math.max(T, Math.min(H - B, Y(v))), name, tone, val: val ?? v })).sort((a, b) => a.y - b.y);
  ls.forEach((l, i) => { l.t = Math.max(l.y, i ? ls[i - 1].t + 27 : 12); }); for (let i = ls.length - 1, m = H - 14; i >= 0; i--) { ls[i].t = Math.min(ls[i].t, m); m = ls[i].t - 27; }
  const xr = W - R, txt = ls.map((l) => `<path d="M${xr + 1} ${l.y.toFixed(1)}L${xr + 8} ${l.t.toFixed(1)}" class="ez-lead"/><text x="${xr + 11}" y="${(l.t - 1).toFixed(1)}" class="ez-name ez-t--${l.tone}">${l.name}</text><text x="${xr + 11}" y="${(l.t + 11.5).toFixed(1)}" class="ez-val">${zonePrice(l.val * f)}</text>`).join('');
  const clip = `cp-${x.key}`;
  return `<svg class="ez cp" viewBox="0 0 ${W} ${H}" role="img" aria-label="${x.name}: ${x.head}"><defs><clipPath id="${clip}"><rect x="0" y="0" width="${xr}" height="${H}"/></clipPath></defs><g clip-path="url(#${clip})">
    <polyline points="${p(shown.map((v, i) => [s + i, v]))}" class="ez-price"/>
    ${rim ? `<polyline points="${p(rim)}" class="cp-line cp-line--rim"/>` : ''}${lines.map((l) => `<polyline points="${p(l)}" class="cp-line cp-line--${x.tone}"/>`).join('')}
    ${inG ? `<line x1="${X(x.i ?? n).toFixed(1)}" x2="${xr}" y1="${Y(g).toFixed(1)}" y2="${Y(g).toFixed(1)}" class="cp-line cp-line--goal"/>` : ''}
    ${x.i != null ? `<circle cx="${X(x.i).toFixed(1)}" cy="${Y(closes[x.i]).toFixed(1)}" r="4" class="cp-brk cp-line--${x.tone}"/>` : ''}</g>
    <circle cx="${X(n).toFixed(1)}" cy="${Y(closes[n]).toFixed(1)}" r="4" class="ez-now"/>${txt}</svg>`;
}
