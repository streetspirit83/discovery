/** Schema einer Chartformation mit ihren gestrichelten Szenarien für das Glossar (seit 31.12.2026). Erfundene Form, Wege aus lib/formation-scenarios.js. */
import { scenariosOf, scenarioSVG } from '../lib/formation-scenarios.js?v=20261231zc';
import { CP_NAME } from '../lib/chart-patterns.js?v=20261231zc';

/* p = Kurs [x 0…100, Wert], l = Linien, hi/lo = Grenzen heute, up/down = rechnerische Ziele, trend = Trend davor. */
const S = {
  channel_up:   { p: [[0, 22], [14, 44], [28, 32], [44, 58], [60, 46], [76, 72], [90, 60], [100, 68]], l: [[[0, 38], [100, 82]], [[0, 18], [100, 62]]], hi: 82, lo: 62, up: 104, down: 40, trend: 'up' },
  channel_down: { p: [[0, 88], [14, 66], [28, 78], [44, 52], [60, 64], [76, 38], [90, 50], [100, 42]], l: [[[0, 92], [100, 48]], [[0, 72], [100, 28]]], hi: 48, lo: 28, up: 70, down: 6, trend: 'down' },
  channel_side: { p: [[0, 45], [14, 64], [30, 42], [46, 64], [62, 42], [80, 64], [100, 52]], l: [[[0, 65], [100, 65]], [[0, 41], [100, 41]]], hi: 65, lo: 41, up: 89, down: 17, trend: 'up' },
  triangle_asc: { p: [[0, 24], [16, 68], [32, 36], [50, 68], [66, 48], [82, 68], [92, 59], [100, 64]], l: [[[4, 69], [100, 69]], [[0, 22], [100, 62]]], hi: 69, lo: 62, up: 104, down: 22, trend: 'up' },
  triangle_desc: { p: [[0, 88], [16, 42], [32, 74], [50, 42], [66, 62], [82, 42], [92, 51], [100, 46]], l: [[[0, 88], [100, 49]], [[4, 41], [100, 41]]], hi: 49, lo: 41, up: 92, down: 6, trend: 'down' },
  triangle_sym: { p: [[0, 28], [12, 82], [30, 36], [48, 72], [66, 46], [82, 62], [100, 55]], l: [[[8, 84], [100, 60]], [[0, 27], [100, 51]]], hi: 60, lo: 51, up: 100, down: 11, trend: null },
  wedge_up:     { p: [[0, 20], [14, 48], [28, 34], [44, 60], [60, 50], [76, 70], [88, 65], [100, 74]], l: [[[0, 44], [100, 78]], [[0, 16], [100, 70]]], hi: 78, lo: 70, up: 104, down: 20, trend: 'up' },
  wedge_down:   { p: [[0, 90], [14, 62], [28, 76], [44, 50], [60, 60], [76, 40], [88, 45], [100, 36]], l: [[[0, 94], [100, 40]], [[0, 66], [100, 32]]], hi: 40, lo: 32, up: 90, down: 6, trend: 'down' },
  flag_up:      { p: [[0, 14], [38, 74], [50, 60], [60, 69], [74, 54], [86, 62], [100, 55]], l: [[[0, 14], [38, 74]], [[38, 75], [100, 61]], [[42, 61], [100, 47]]], hi: 61, lo: 47, up: 118, trend: 'up' },
  flag_down:    { p: [[0, 96], [38, 36], [50, 50], [60, 41], [74, 56], [86, 48], [100, 55]], l: [[[0, 96], [38, 36]], [[38, 49], [100, 63]], [[42, 35], [100, 49]]], hi: 63, lo: 49, down: -6, trend: 'down' },
  pennant_up:   { p: [[0, 14], [38, 76], [50, 52], [62, 70], [74, 56], [86, 65], [100, 61]], l: [[[0, 14], [38, 76]], [[38, 77], [100, 65]], [[46, 50], [100, 58]]], hi: 65, lo: 58, up: 122, trend: 'up' },
  pennant_down: { p: [[0, 96], [38, 34], [50, 58], [62, 40], [74, 54], [86, 45], [100, 49]], l: [[[0, 96], [38, 34]], [[46, 60], [100, 52]], [[38, 33], [100, 45]]], hi: 52, lo: 45, down: -10, trend: 'down' },
  vshape:       { p: [[0, 80], [8, 84], [48, 18], [92, 74], [100, 72]], l: [[[8, 84], [100, 84]]], rim: true, hi: 84, lo: 18, trend: 'down' },
  cup:          { p: [[0, 74], [6, 78], [20, 48], [38, 32], [56, 32], [76, 50], [90, 73], [100, 75]], l: [[[6, 78], [100, 78]]], rim: true, hi: 78, lo: 30, up: 126, trend: 'up' },
  cup_handle:   { p: [[0, 74], [6, 78], [18, 46], [34, 31], [48, 33], [64, 54], [76, 77], [88, 65], [100, 73]], l: [[[6, 78], [100, 78]]], rim: true, hi: 78, lo: 30, up: 126, trend: 'up' },
  rounding:     { p: [[0, 80], [6, 82], [22, 48], [42, 30], [62, 30], [82, 42], [100, 58]], l: [[[6, 82], [100, 82]]], rim: true, hi: 82, lo: 28, up: 136, trend: 'down' },
};
const W = 340, H = 168, X1 = 190, X2 = 334;
export function formationFigure(key) {
  const s = S[key]; if (!s) return '';
  // Werte um 100 angehoben, damit Ziele nie unter null liegen.
  const Z = 100, list = scenariosOf({ key, kind: key.split('_')[0], state: 'forming', dir: 0, trend: s.trend, hi: s.hi + Z, lo: s.lo + Z, atr: 8, up: s.up == null ? null : s.up + Z, down: s.down == null ? null : s.down + Z, close: s.p.at(-1)[1] + Z });
  const all = [...s.p.map((q) => q[1] + Z), ...s.l.flat().map((q) => q[1] + Z), ...list.flatMap((q) => q.pts.map((r) => r[1]))], lo = Math.min(...all), hi = Math.max(...all);
  const X = (x) => 4 + (x / 100) * (X1 - 4), Y = (v) => H - 24 - ((v - lo) / (hi - lo)) * (H - 42), P = (a) => a.map(([x, v]) => `${X(x).toFixed(1)},${Y(v + Z).toFixed(1)}`).join(' ');
  return `<svg class="fs-fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schema ${CP_NAME[key]}, danach gestrichelt: Ausbruch nach oben, Ausbruch nach unten, Fehlausbruch">
    <path d="M${X1} 8V${H - 20}" class="fs-now"/>${s.l.map((l) => `<polyline points="${P(l)}" class="cc-fl${s.rim ? ' is-rim' : ''}"/>`).join('')}<polyline points="${P(s.p)}" class="cc-price"/>
    ${scenarioSVG(list, (x) => X1 + x * (X2 - X1 - 4), Y, { xText: X2, top: 12, bottom: H - 24 })}<circle cx="${X1}" cy="${Y(s.p.at(-1)[1] + Z).toFixed(1)}" r="4" class="cc-dot"/>
    <text x="${X1}" y="${H - 6}" text-anchor="middle" class="cc-t">heute</text></svg>`;
}
