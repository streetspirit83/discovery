/**
 * Schematischer Chart im Detail-Sheet › Entry (Fassung 3 seit 30.12.2026, David: schmale Kaufzone aus lib/buy-zone.js). Reine Darstellung.
 * Links die letzten Schlusskurse, grün die Kaufzone (`band` { lo, hi, plan }, `plan` = nur vorgemerkt, grau; null = keine), neutrale Linien für
 * Unterstützung und Widerstand (`levels` aus Watch Ranges, wie Liste und 1J-Chart; scharfer Alarm = kräftig gestrichelt, sonst fein gepunktet), dazu Stopp und Einstand.
 * `form` { name, lines: [{ role, pts: [[Index in closes, Preis]] }] } = erkannte Chartformation, dünn, mit Namen (seit 31.12.2026).
 * Liegt ein Level weit ausserhalb des Ausschnitts, steht es ohne Linie mit Pfeil am Rand.
 */
import { labelSpot } from '../lib/pattern-overlay.js?v=20261231zc';

const W = 360, H0 = 236, X0 = 4, XC = 140, XR = 206, XL = 222, T = 14, GAP = 29, REACH = 0.12;
const nf = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const zonePrice = (v) => nf(v, v >= 1000 ? 0 : v >= 1 ? 2 : 4);
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(Math.abs(v), Math.abs(v) >= 10 ? 0 : 1)} %`;

export function entryChartSVG({ kurs, band = null, stop = null, closes = [], entry = null, levels = [], form = null }) {
  const at = (v) => pct((v / kurs - 1) * 100), cs = closes.filter((v) => v > 0);
  // Eine Unterstützung ohne Alarm innerhalb der Zone steckt schon darin.
  levels = levels.filter((l) => l.price > 0 && !(band && l.side === 'sup' && !l.alarm && !l.alarmAt && l.price >= band.lo && l.price <= band.hi));
  const n = levels.length + 2 + (band ? 1 : 0) + (stop ? 1 : 0) + (entry ? 1 : 0), H = Math.max(H0, n * 32 + 14), B = H - 14;
  const key = [kurs, ...(band ? [band.hi, band.lo] : [])];
  for (const l of levels) if (Math.abs(l.price / kurs - 1) <= REACH) key.push(l.price);
  let lo = Math.min(...key), hi = Math.max(...key);
  if (hi / lo < 1.04) { const m = (hi + lo) / 2; lo = m * 0.98; hi = m * 1.02; }
  const span = hi - lo;
  // Der ganze Kursverlauf bleibt sichtbar, damit die Zone im richtigen Größenverhältnis steht.
  if (cs.length) { lo = Math.min(lo, Math.max(Math.min(...cs), kurs * 0.65)); hi = Math.max(hi, Math.min(Math.max(...cs), kurs * 1.4)); }
  const inside = (v) => v > 0 && v >= lo - span * 0.12 && v <= hi + span * 0.12;
  for (const v of [entry, stop]) if (inside(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T), f = (v) => v.toFixed(1);
  const parts = [], labels = []; let formTxt = '';
  const line = (v, cls, name, tone, val = null) => {
    parts.push(`<line x1="${X0}" x2="${XR}" y1="${f(Y(v))}" y2="${f(Y(v))}" class="ez-line ez-line--${cls}"/>`);
    labels.push({ y: Y(v), name, val: val ?? `${zonePrice(v)} · ${at(v)}`, tone });
  };
  if (band) {
    const y = Y(band.hi), h = Math.max(4, Math.min(H + 4, Y(band.lo)) - y);
    parts.push(`<rect x="${X0}" y="${f(y)}" width="${XR - X0}" height="${f(h)}" class="ez-band${band.plan ? ' is-plan' : ''}"/>`);
    labels.push({ y: y + h / 2, name: band.plan ? 'Vorgemerkte Zone' : 'Kaufzone', val: `${zonePrice(band.lo)}–${zonePrice(band.hi)}`, tone: band.plan ? 'muted' : 'pos' });
  }
  if (inside(stop)) line(stop, 'stop', 'Stopp −15 %', 'warn');
  if (inside(entry)) line(entry, 'own', '★ Einstand', 'own', `${zonePrice(entry)} · P/L ${pct((kurs / entry - 1) * 100)}`);
  for (const l of levels) {
    const name = `${l.side === 'sup' ? 'Unterstützung' : 'Widerstand'}${l.alarm === 'armed' ? ' · Alarm' : l.alarm === 'fired' ? ' · ausgelöst' : l.alarmAt ? ` · Alarm ${zonePrice(l.alarmAt)}` : ''}`;
    if (l.price >= lo && l.price <= hi) line(l.price, `${l.side}${l.alarm ? ' is-armed' : ''}`, name, 'muted');
    else labels.push({ y: l.price > hi ? T : B, name: `${name} ${l.price > hi ? '↑' : '↓'}`, val: `${zonePrice(l.price)} · ${at(l.price)}`, tone: 'muted' });
  }
  if (cs.length > 1) {
    const step = (XC - X0) / (cs.length - 1);
    if (form) {
      const main = cs.map((v, i) => [X0 + i * step, Y(v)]), ls = form.lines.map((l) => ({ role: l.role, pts: l.pts.filter(([i]) => i >= 0).map(([i, v]) => [X0 + i * step, Y(v)]) })).filter((l) => l.pts.length > 1);
      const p = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(' '), of = (r) => ls.find((l) => l.role === r)?.pts, u = of('upper'), d = of('lower');
      if (ls.length) {
        const s = labelSpot([main, ...ls.map((l) => l.pts), ...[kurs, ...levels.map((l) => l.price), ...(band ? [band.lo, band.hi] : [])].map((v) => Array.from({ length: 20 }, (_, i) => [X0 + (i * (XR - X0)) / 19, Y(v)]))], { x0: X0, x1: XR - 4, y0: 2, y1: H - 2, w: Math.min(XR - X0 - 4, form.name.length * 6), near: u && d ? [u, d] : ls.filter((l) => l.role !== 'rim').map((l) => l.pts) });
        parts.push(`<clipPath id="ez-fc"><rect x="${X0}" y="0" width="${XR - X0}" height="${H}"/></clipPath><g clip-path="url(#ez-fc)">${u && d ? `<polygon points="${p([...u, ...[...d].reverse()])}" class="cc-fa"/>` : ''}${ls.map((l) => `<polyline points="${p(l.pts)}" class="cc-fl${l.role === 'rim' ? ' is-rim' : ''}"/>`).join('')}</g>`);
        formTxt = `<text x="${f(s.x)}" y="${f(s.y)}" class="cc-t cc-ft">${form.name}</text>`;
      }
    }
    parts.push(`<polyline points="${cs.map((v, i) => `${f(X0 + i * step)},${f(Math.max(2, Math.min(H - 2, Y(v))))}`).join(' ')}" class="ez-price"/>`);
  }
  const x = cs.length > 1 ? XC : 60, yk = Y(kurs);
  if (band && kurs > band.hi && Y(band.hi) - yk > 14) parts.push(`<path d="M${x} ${f(yk + 7)}L${x} ${f(Y(band.hi) - 1)}" class="ez-way" marker-end="url(#ez-arr)"/>`);
  parts.push(`<line x1="${X0}" x2="${XR}" y1="${f(yk)}" y2="${f(yk)}" class="ez-line ez-line--now"/><circle cx="${x}" cy="${f(yk)}" r="4.5" class="ez-now"/>`);
  labels.push({ y: yk, name: 'Kurs', val: zonePrice(kurs), tone: 'now' });
  // Beschriftungen entzerren: von oben nach unten Mindestabstand, dann von unten zurückschieben.
  labels.sort((a, b) => a.y - b.y);
  const gap = Math.min(GAP, (H - 26) / Math.max(1, labels.length - 1));
  labels.forEach((l, i) => { l.t = Math.max(l.y, i ? labels[i - 1].t + gap : 12); });
  for (let i = labels.length - 1, max = H - 14; i >= 0; i--) { labels[i].t = Math.min(labels[i].t, max); max = labels[i].t - gap; }
  const txt = labels.map((l) => `<path d="M${XR} ${f(l.y)}L${XL - 4} ${f(l.t)}" class="ez-lead"/><text x="${XL}" y="${f(l.t - 1)}" class="ez-name ez-t--${l.tone}">${l.name}</text><text x="${XL}" y="${f(l.t + 11.5)}" class="ez-val">${l.val}</text>`).join('');
  const aria = labels.map((l) => `${l.name} ${l.val}`).join(', ');
  return `<svg class="ez" viewBox="0 0 ${W} ${H}" role="img" aria-label="Einstieg: ${aria}${form ? `, Formation ${form.name}` : ''}"><defs><marker id="ez-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="ez-arr"/></marker></defs>${parts.join('')}${formTxt}${txt}</svg>`;
}
