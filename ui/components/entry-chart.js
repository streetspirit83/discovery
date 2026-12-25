/**
 * Schematischer Chart zu den Kauf- und Verkaufszonen (Detail-Sheet › Entry, seit 25.12.2026). Reine Darstellung, Rechnung in lib/entry-zones.js.
 * Links die letzten Schlusskurse, waagerecht die Zonen, gestrichelt der gedachte Weg Kaufzone → Verkaufszone, rechts Name · Preis · Abstand.
 * `off` = Handelsregel sagt „kein Einstieg“: Kaufzonen nur als Umriss, ohne Weg.
 */
const W = 360, H = 292, X0 = 4, XC = 140, XR = 206, XL = 222, T = 14, B = H - 14, GAP = 29;
const nf = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const zonePrice = (v) => nf(v, v >= 1000 ? 0 : v >= 1 ? 2 : 4);
export const zoneRange = (z) => `${zonePrice(z.lo)}–${zonePrice(z.hi)}`;
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(Math.abs(v), Math.abs(v) >= 10 ? 0 : 1)} %`;

export function entryChartSVG(z, { closes = [], entry = null, off = false } = {}) {
  const key = [z.kurs, z.stop, ...z.buys.flatMap((b) => [b.lo, b.hi]), ...z.sells.flatMap((s) => [s.lo, s.hi]), z.breakout].filter((v) => v > 0);
  let lo = Math.min(...key), hi = Math.max(...key);
  const span = hi - lo || z.kurs * 0.05, cs = closes.filter((v) => v > 0);
  // Kursverlauf darf die Achse nur begrenzt dehnen, sonst werden die Zonen zu schmal; darüber hinaus wird er abgeschnitten.
  if (cs.length) { lo = Math.min(lo, Math.max(Math.min(...cs), lo - span * 0.3)); hi = Math.max(hi, Math.min(Math.max(...cs), hi + span * 0.3)); }
  const inside = (v) => v != null && v >= lo - span * 0.12 && v <= hi + span * 0.12;
  for (const v of [entry, z.stopRule]) if (inside(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T), f = (v) => v.toFixed(1);
  const parts = [], labels = [];
  const band = (s, cls, name, tone) => {
    const y = Y(s.hi), h = Math.max(4, Y(s.lo) - y);
    parts.push(`<rect x="${X0}" y="${f(y)}" width="${XR - X0}" height="${f(h)}" class="ez-band ez-band--${cls}"/>`);
    labels.push({ y: y + h / 2, name, val: `${zoneRange(s)} · ${pct(z.pct(s.mid))}`, tone });
  };
  const line = (v, cls, name, tone, val = null) => {
    parts.push(`<line x1="${X0}" x2="${XR}" y1="${f(Y(v))}" y2="${f(Y(v))}" class="ez-line ez-line--${cls}"/>`);
    labels.push({ y: Y(v), name, val: val ?? `${zonePrice(v)} · ${pct(z.pct(v))}`, tone });
  };
  z.sells.forEach((s, i) => band(s, `sell${i ? ' is-2' : ''}`, `Verkauf ${i + 1}`, 'neg'));
  z.buys.forEach((b, i) => band(b, `buy${i ? ' is-2' : ''}${off ? ' is-off' : ''}`, `Kauf ${i + 1}${off ? ' (gesperrt)' : ''}`, off ? 'muted' : 'pos'));
  if (z.breakout && !off) line(z.breakout, 'brk', 'Ausbruch', 'accent');
  if (z.stop) line(z.stop, 'stop', 'Stopp unter Zone', 'warn');
  if (inside(z.stopRule)) line(z.stopRule, 'stop', `−15 % ab ${z.state === 'buy' || !z.buys.length ? 'Kurs' : 'Kauf 1'}`, 'warn');
  if (inside(entry)) line(entry, 'own', '★ Einstand', 'own', `${zonePrice(entry)} · P/L ${pct((z.kurs / entry - 1) * 100)}`);
  if (cs.length > 1) {
    const step = (XC - X0) / (cs.length - 1);
    parts.push(`<polyline points="${cs.map((v, i) => `${f(X0 + i * step)},${f(Math.max(2, Math.min(H - 2, Y(v))))}`).join(' ')}" class="ez-price"/>`);
  }
  const x = cs.length > 1 ? XC : 60, yk = Y(z.kurs), s1 = z.sells[0], b1 = z.buys[0];
  if (!off && b1 && z.state !== 'sell') {
    const way = z.state === 'buy' ? [[x, yk], [XR - 10, Y(s1.lo)]] : [[x, yk], [x + 26, Y(b1.mid)], [XR - 10, Y(s1.lo)]];
    parts.push(`<polyline points="${way.map(([a, b]) => `${f(a)},${f(b)}`).join(' ')}" class="ez-way" marker-end="url(#ez-arr)"/>`);
  }
  parts.push(`<line x1="${X0}" x2="${XR}" y1="${f(yk)}" y2="${f(yk)}" class="ez-line ez-line--now"/><circle cx="${x}" cy="${f(yk)}" r="4.5" class="ez-now"/>`);
  labels.push({ y: yk, name: 'Kurs', val: zonePrice(z.kurs), tone: 'now' });
  // Beschriftungen entzerren: von oben nach unten Mindestabstand, dann von unten zurückschieben.
  labels.sort((a, b) => a.y - b.y);
  const gap = Math.min(GAP, (H - 26) / Math.max(1, labels.length - 1));
  labels.forEach((l, i) => { l.t = Math.max(l.y, i ? labels[i - 1].t + gap : 12); });
  for (let i = labels.length - 1, max = H - 14; i >= 0; i--) { labels[i].t = Math.min(labels[i].t, max); max = labels[i].t - gap; }
  const txt = labels.map((l) => `<path d="M${XR} ${f(l.y)}L${XL - 4} ${f(l.t)}" class="ez-lead"/><text x="${XL}" y="${f(l.t - 1)}" class="ez-name ez-t--${l.tone}">${l.name}</text><text x="${XL}" y="${f(l.t + 11.5)}" class="ez-val">${l.val}</text>`).join('');
  const aria = labels.map((l) => `${l.name} ${l.val}`).join(', ');
  return `<svg class="ez" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kauf- und Verkaufszonen: ${aria}"><defs><marker id="ez-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="ez-arr"/></marker></defs>${parts.join('')}${txt}</svg>`;
}
