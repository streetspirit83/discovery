/**
 * Schematischer Chart im Detail-Sheet › Prog. (seit 31.12.2026, Vorgabe David; ersetzt den Kerzenchart mit Fächer). Reine Darstellung.
 * Links rund 3 Monate Schlusskurse, danach drei Abschnitte: Formation (bis 3 Monate, Verlauf schematisch), 6 Monate (Modell, lib/tv-forecast.js), 12 Monate (Analysten).
 * Zeitachse in Stücken: 3 Monate (Formation) · 6 · 12. Kräftig ist nur der Kegel (lib/forecast-cone.js) aus allen Ansätzen, die einzelnen Wege treten dahinter zurück.
 * Analysten nennen ihr Ziel auf 12 Monate, deshalb endet ihr Weg dort und nicht bei 6. Allzeithoch und fairer Kurs sind Marken ohne Datum.
 * Jeder Weg trägt `data-path`; das Panel hebt per Zeile (`data-fsel`) einen hervor. Alle Preise in Anzeigewährung.
 */
import { scenarioSVG } from '../lib/formation-scenarios.js?v=20261231zc';
import { coneSVG } from '../lib/forecast-cone.js?v=20261231zc';
import { zonePrice } from './entry-chart.js?v=20261231zc';

const W = 360, H = 256, L = 4, X0 = 92, XF = 148, X6 = 212, X12 = 268, XL = 276, T = 12, B = H - 24, GAP = 27;
export function forecastSchemaSVG({ closes = [], fc, analyst = null, ath = null, fair = null, scen = [], cone = null }) {
  const XT = (t) => (t <= 63 ? X0 + (t / 63) * (XF - X0) : t <= 126 ? XF + ((t - 63) / 63) * (X6 - XF) : X6 + ((t - 126) / 126) * (X12 - X6)), end = cone?.at(252);
  const cs = [...closes.filter((v) => v > 0), fc.p0], ends = fc.scenarios.map((s) => s.target), mean = analyst?.mean > 0 ? analyst.mean : null;
  const key = [...cs, ...ends, ...scen.flatMap((s) => s.pts.map((p) => p[1])), ...(mean ? [mean] : []), ...(end ? [end.lo80 * fc.p0, end.hi80 * fc.p0] : [])];
  let lo = Math.min(...key), hi = Math.max(...key); const span = hi - lo || hi * 0.1;
  for (const v of [ath, fair]) if (v > 0 && v > lo - 0.25 * span && v < hi + 0.25 * span) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const f = (v) => v.toFixed(1), Y = (v) => B - ((v - lo) / (hi - lo || 1)) * (B - T), labels = [], parts = [], put = (v, name, tone, path) => labels.push({ y: Math.max(T, Math.min(B, Y(v))), v, tone, path, name: v > hi ? `${name} ↑` : v < lo ? `${name} ↓` : name });
  const kg = cone ? coneSVG(cone, fc.p0, 252, XT, Y) : null;
  if (kg) parts.push(`<g data-path="cone" class="fs-g">${kg.bands}</g>`);
  for (const x of [X0, XF, X6, X12]) parts.push(`<path d="M${x} ${T - 6}V${B}" class="${x === X0 ? 'fs-now' : 'fx-sep'}"/>`);
  for (const [v, name, k] of [[ath, 'Allzeithoch', 'ath'], [fair, 'Fairer Kurs', 'fair']]) if (v > 0) {
    if (v >= lo && v <= hi) parts.push(`<g data-path="${k}" class="fs-g"><path d="M${L} ${f(Y(v))}H${X12}" class="fx-mark fx-mark--${k}"/></g>`);
    put(v, name, k, k);
  }
  if (mean) {
    parts.push(`<g data-path="analyst" class="fs-g"><path d="M${X0} ${f(Y(fc.p0))}L${X12} ${f(Y(mean))}" class="fs-p fx-an"/></g>`); put(mean, 'Analysten Ø', 'accent', 'analyst');
  }
  for (const s of fc.scenarios) {
    const q = s.points.filter((_, i) => i % 6 === 0 || i === s.points.length - 1);
    parts.push(`<g data-path="${s.key}" class="fs-g"><polyline points="${q.map((p) => `${f(XT(p.t))},${f(Y(p.value))}`).join(' ')}" class="fx-model"/><circle cx="${X6}" cy="${f(Y(s.target))}" r="2.5" class="fs-e"/></g>`); put(s.target, s.label, 'muted', s.key);
  }
  if (scen.length) parts.push(scenarioSVG(scen, (x) => X0 + x * (XF - X0), Y, { label: () => '' }));
  if (kg) { parts.push(`<g data-path="cone" class="fs-g">${kg.mid}</g>`); put(end.mid * fc.p0, 'Mitte', 'cone', 'cone'); }
  const step = (X0 - L) / Math.max(1, cs.length - 1);
  parts.push(`<polyline points="${cs.map((v, i) => `${f(L + i * step)},${f(Y(v))}`).join(' ')}" class="cc-price"/><circle cx="${X0}" cy="${f(Y(fc.p0))}" r="4" class="cc-dot"/>`);
  labels.sort((a, b) => a.y - b.y || b.v - a.v); const gap = Math.min(GAP, (H - 48) / Math.max(1, labels.length - 1));
  labels.forEach((l, i) => { l.t = Math.max(l.y, i ? labels[i - 1].t + gap : 12); }); for (let i = labels.length - 1, m = H - 34; i >= 0; i--) { labels[i].t = Math.min(labels[i].t, m); m = labels[i].t - gap; }
  const from = (l) => (l.tone === 'muted' ? X6 : X12);
  const txt = labels.map((l) => `<g data-path="${l.path}" class="fs-g"><path d="M${from(l)} ${f(l.y)}L${XL - 2} ${f(l.t)}" class="ez-lead"/><text x="${XL}" y="${f(l.t - 1)}" class="ez-name fx-t--${l.tone}">${l.name}</text><text x="${XL}" y="${f(l.t + 11)}">${zonePrice(l.v)}</text></g>`).join('');
  const foot = [[(L + X0) / 2, 'letzte 3 M'], [XF, '3 M'], [X6, '6 M'], [X12 - 12, '12 M']].map(([x, t]) => `<text x="${x}" y="${H - 6}" text-anchor="middle" class="fx-foot">${t}</text>`).join('');
  return `<svg class="ez fx" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schematisch: Kurs ${zonePrice(fc.p0)}. ${labels.map((l) => `${l.name} ${zonePrice(l.v)}`).join('. ')}. ${scen.map((s) => s.name).join(', ')}"><defs><clipPath id="fx-c"><rect x="0" y="0" width="${X12 + 2}" height="${B + 4}"/></clipPath></defs><g clip-path="url(#fx-c)">${parts.join('')}</g>${txt}${foot}</svg>`;
}
/** Zeile antippen hebt ihren Weg hervor, die übrigen treten zurück. */
export function bindSchema(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fsel]'); if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    root.querySelectorAll('[data-fsel]').forEach((x) => x.setAttribute('aria-pressed', String(on && x === b)));
    root.querySelectorAll('.fx [data-path]').forEach((g) => g.classList.toggle('is-off', on && g.dataset.path !== b.dataset.fsel && g.dataset.path !== 'cone'));
  });
}
