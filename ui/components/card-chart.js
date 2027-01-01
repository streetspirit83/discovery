/**
 * Zeichnung der Kursgrafik in der aufgeklappten Karte (Rechnung lib/card-chart.js). Kräftig = nächster Support/Resistance, gestrichelt = Alarm scharf,
 * gepunktet = weitere Zonen, gold = Einstand, grau = Allzeithoch. Linien ausserhalb des Bilds stehen mit Pfeil am Rand.
 * Dünn in Akzentfarbe (`form`, seit 31.12.2026): die erkannte Chartformation mit Namen, sie dehnt die Preisachse nicht.
 * Dünne Kurve in der Farbe der SMA200 des grossen Charts: SMA200 (seit 31.12.2026, `m.sma`).
 * Rechts stehen nur Preise oder, per Umschalter im Kopf (`o.unit`), Abstände zum Kurs in der Farbe der Linie (seit 01.01.2027, David); Namen im Text für Screenreader und im großen Chart.
 * Grünes Band = Kaufzone aus dem Reiter Entry (`m.buy`), Nebel = Kurswolke: je kräftiger, desto mehr Tage lag der Kurs dort (`m.cloud`, beides seit 01.01.2027).
 * `o.scen` { name, key, list, cone }: `cone` = Kegel aus allen Ansätzen über 3 Monate, auch ohne Formation (name null).
 * `o.scen` { name, key, list } (seit 31.12.2026, David: Tipp auf die Signal-Kachel): Szenarien der Formation gestrichelt im rechten Drittel, nur wenn der Ausschnitt bis heute reicht. Nur dann dehnt sich die Preisachse bis zu den Zielen.
 * Antippen der Grafik öffnet das Vollbild (`.cc-open`); in der Zeitleiste ziehen zwei Griffe Anfang und Ende, die Fläche dazwischen verschiebt (`bindCardChart`).
 */
import { icons } from '../lib/icons.js?v=20261107a';
import { labelSpot } from '../lib/pattern-overlay.js?v=20261231zc';
import { scenarioSVG, scenarioRows } from '../lib/formation-scenarios.js?v=20261231zc';
import { coneSVG, leanText } from '../lib/forecast-cone.js?v=20261231zc';
import { clampWin, stripX, stripBack, stripLine, CC } from '../lib/card-chart.js?v=20270101g';

/* Höhe der Kursgrafik: `o.h` legt `fitCard` in candidate-list.js so fest, dass die aufgeklappte Karte samt Knöpfen auf den Schirm passt. */
export const PLOT_H = { min: 119, max: 224 };
const T = 10, FOOT = 20, GAP = 15, SH = 28, PAD = 18, MINW = 26;
let PH = PLOT_H.max, B = PH - FOOT;
const nf = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const ccPrice = (v) => nf(v, v >= 100 ? 0 : v >= 1 ? 2 : 4);
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(Math.abs(v), Math.abs(v) >= 9.95 ? 0 : 1)} %`;
const f = (v) => v.toFixed(1);
const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`, dmy = (d) => `${dm(d)}${d.slice(2, 4)}`, my = (d) => `${d.slice(5, 7)}/${d.slice(2, 4)}`;
const arrow = (o) => (o > 0 ? '↑ ' : o < 0 ? '↓ ' : '');
const wide = (width) => Math.max(260, Math.round(width));
const LONG = { sup: 'Support', res: 'Resistance', ath: 'Allzeithoch', entry: 'Einstand', sma: 'SMA200', buy: 'Kaufzone' };

const titleOf = (m, today) => `${dmy(m.from)} bis ${m.to === today ? 'heute' : dmy(m.to)}`;
/* Kopf: links zweizeilig Zeitraum und Entwicklung, rechts Nebel an/aus (nur wenn es eine Kurswolke gibt) und Kurs | %. */
const FOG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7"/><path d="M17 21H9"/></svg>';
function headHTML(m, { today = null, unit = 'price', fog = true } = {}) {
  const a = (m.kurs / m.ath - 1) * 100;
  return `<span class="cc-span">${titleOf(m, today)}<br><b class="${m.chg > 0 ? 'pos' : m.chg < 0 ? 'neg' : ''}">${pct(m.chg)}</b> · ${a > -0.5 ? 'am ATH' : `ATH −${nf(-a, -a >= 9.95 ? 0 : 1)} %`}</span>${m.cloud ? `<button type="button" class="cc-fog" data-fog aria-pressed="${!!fog}" title="Nebel: wo der Kurs in 12 Monaten am häufigsten lag" aria-label="Nebel (häufigste Kurse) ${fog ? 'ausblenden' : 'zeigen'}">${FOG}</button>` : ''}<span class="cc-unit" role="group" aria-label="Beschriftung rechts">${[['price', 'Kurs', 'Preise zeigen'], ['pct', '%', 'Abstand zum Kurs zeigen']].map(([u, t, l]) => `<button type="button" data-unit="${u}" aria-pressed="${u === unit}" aria-label="${l}">${t}</button>`).join('')}</span>`;
}
/* Formation im Ausschnitt: Linien am gezeigten Tag, Fläche zwischen oberer und unterer Linie, Name in der freiesten Ecke. */
function formSVG(form, m, X, Y) {
  const main = m.main.map(([x, v]) => [x * X, Y(v)]), days = m.ticks;
  const lines = form.lines.map((l) => ({ role: l.role, pts: days.filter(([, d]) => l.by.has(d)).map(([x, d]) => [x * X, Y(l.by.get(d))]) })).filter((l) => l.pts.length > 1);
  if (!lines.some((l) => l.pts.some(([, y]) => y >= T && y <= B))) return '';
  const p = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(' '), of = (r) => lines.find((l) => l.role === r)?.pts, u = of('upper'), lo = of('lower');
  const levels = m.levels.filter((l) => !l.out && l.kind !== 'sma').map((l) => Array.from({ length: 20 }, (_, i) => [(i * X) / 19, Y(l.v)]));
  if (m.sma.length) levels.push(m.sma.map(([x, v]) => [x * X, Y(v)]));
  const spot = (t) => labelSpot([main, ...lines.map((l) => l.pts), ...levels], { x0: 2, x1: X - 8, y0: T - 8, y1: B + 2, w: Math.min(X - 12, t.length * 6.6), near: u && lo ? [u, lo] : lines.filter((l) => l.role !== 'rim').map((l) => l.pts) });
  // Ist für Name samt Stand kein Platz, steht nur der Name.
  let name = `${form.name} · ${form.state}`, s = spot(name);
  if (s.gap < 3) { const t = spot(form.name); if (t.gap > s.gap) { s = t; name = form.name; } }
  return `<clipPath id="cc-clip"><rect x="0" y="${T - 6}" width="${X}" height="${B - T + 12}"/></clipPath><g clip-path="url(#cc-clip)">${u && lo ? `<polygon points="${p([...u, ...[...lo].reverse()])}" class="cc-fa"/>` : ''}${lines.map((l) => `<polyline points="${p(l.pts)}" class="cc-fl${l.role === 'rim' ? ' is-rim' : ''}"/>`).join('')}</g>|<text x="${f(s.x)}" y="${f(s.y)}" class="cc-t cc-ft">${name}</text>`;
}
/* Kurswolke: ein Rechteck mit senkrechtem Verlauf, dazu „95–103 · 45 % der Tage“ an der freiesten Stelle der stärksten Zone. */
let cloudNr = 0;
function cloudSVG(m, X, Y, k, curves) {
  const id = `cc-cl${++cloudNr}`;
  const c = m.cloud, y1 = Y(c.hi), y0 = Y(c.lo), n = c.d.length;
  const g = `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">${[...c.d].reverse().map((d, i) => `<stop class="cc-cls" offset="${((i + 0.5) / n).toFixed(3)}" stop-opacity="${(d ** 1.4).toFixed(3)}"/>`).join('')}</linearGradient><clipPath id="${id}c"><rect x="0" y="${T - 6}" width="${X}" height="${B - T + 12}"/></clipPath><rect clip-path="url(#${id}c)" x="0" y="${f(y1)}" width="${X}" height="${f(y0 - y1)}" fill="url(#${id})" class="cc-cloud"/>`;
  for (const z of c.zones) for (const n of [`${cloudSpan(z, k)} · ${z.share} % der Tage`, `${z.share} % der Tage`]) {
    const o = Y(z.hi) > B ? -1 : Y(z.lo) < T ? 1 : 0, t = arrow(o) + n;   // stärkste Zone außerhalb des Bilds: mit Pfeil am Rand
    const a = o < 0 ? B - 16 : o > 0 ? T - 8 : Math.max(T - 8, Y(z.hi) - 15), b = o < 0 ? B + 2 : o > 0 ? T + 12 : Math.min(B + 2, Y(z.lo) + 15), w = t.length * 6.2;   // auch knapp neben der Zone, schmale Zonen sind niedriger als die Schrift
    if (b - a < 15 || w > X - 12) continue;
    const s = labelSpot(curves, { x0: 2, x1: X - 8, y0: a, y1: b, w });
    if (s?.gap >= 3) return { g, t: `<text x="${f(s.x)}" y="${f(s.y)}" class="cc-t cc-clt">${t}</text>` };
  }
  return { g, t: '' };
}
const cloudSpan = (z, k) => { const d = z.hi * k >= 100 ? 0 : z.hi * k >= 10 ? 1 : 2; return `${nf(z.lo * k, d)}–${nf(z.hi * k, d)}`; };
function plotSVG(m, { k = 1, width = 340, alarms = {}, today = null, form = null, h = PLOT_H.max, scen = null, unit = 'price', fog = true }) {
  if (!fog) m = { ...m, cloud: null };
  PH = h; B = h - FOOT;
  const way = scen && !m.b && (scen.list.length || scen.cone) ? scen.list : null, cone = way && scen.cone, far = cone?.at(63);
  if (way) { const v = [...way.flatMap((s) => s.pts.map((p) => p[1])), ...(far ? [far.lo80 * m.last, far.hi80 * m.last] : [])]; m = { ...m, lo: Math.min(m.lo, ...v), hi: Math.max(m.hi, ...v) }; m.levels = m.levels.map((l) => ({ ...l, out: l.v > m.hi ? 1 : l.v < m.lo ? -1 : 0 })); m.kursOut = 0; }
  const texts = m.levels.map((l) => ({ l, t: arrow(l.out) + (unit === 'pct' ? pct(l.pct) : l.kind === 'buy' ? cloudSpan({ lo: l.lo, hi: l.v }, k) : ccPrice(l.v * k)) }));
  const kt = `${arrow(m.kursOut)}${ccPrice(m.kurs * k)}`;   // bleibt auch bei % der Preis: Bezug der Abstände
  // Platz rechts nach der längsten Beschriftung
  const W = wide(width), X = W - 8 - Math.ceil(Math.max(5, kt.length, ...texts.map((x) => x.t.length)) * 6.9), Y = (v) => B - ((v - m.lo) / (m.hi - m.lo || 1)) * (B - T), XT = way ? Math.round(X * 0.64) : X;   // XT = heute
  const parts = [], lab = [], put = (v, o, cls, t) => lab.push({ y: o > 0 ? T : o < 0 ? B : Y(v), v, cls, t });
  const long = m.a - m.b > 130, count = m.ticks.length <= 5 ? m.ticks.length : 4;
  for (let i = count - 1, free = Infinity; i >= 0; i--) {
    const [x, d] = m.ticks[Math.round(((i + 0.5) / count) * m.ticks.length - 0.5)], tx = Math.max(16, Math.min(XT - 16, x * XT));
    if (free - tx < 36) continue;
    free = tx; parts.push(`<text x="${f(tx)}" y="${PH - 6}" text-anchor="middle" class="cc-t">${long ? my(d) : dm(d)}</text>`);
  }
  for (const { l, t } of texts) {
    const al = l.kind === 'main' ? alarms[l.side] : null, cls = `cc-${l.side} cc-${l.kind}${al === 'armed' || al === 'fired' ? ' is-alarm' : ''}`;
    if (!l.out && l.kind !== 'sma' && l.kind !== 'buy') parts.push(`<line x1="0" x2="${X}" y1="${f(Y(l.v))}" y2="${f(Y(l.v))}" class="cc-line ${cls}"/>`);
    put(l.v, l.out, cls, t);
  }
  put(m.kurs, m.kursOut, 'cc-now', kt);
  if (m.b && !m.kursOut) parts.push(`<line x1="0" x2="${X}" y1="${f(Y(m.kurs))}" y2="${f(Y(m.kurs))}" class="cc-line cc-zone cc-kurs"/>`);
  // Beschriftungen nach Preis ordnen und auf Mindestabstand bringen
  // Reicht die Höhe nicht für alle, entfallen zuerst die Namen der entferntesten gepunkteten Zonen, die Linie bleibt.
  for (let over = lab.length - Math.floor((B - T) / GAP) - 1; over > 0; over--) { const z = lab.filter((l) => l.cls.includes('cc-zone')).sort((a, b) => Math.abs(b.v - m.kurs) - Math.abs(a.v - m.kurs))[0]; if (!z) break; lab.splice(lab.indexOf(z), 1); }
  lab.sort((a, b) => b.v - a.v);
  lab.forEach((l, i) => { l.t0 = Math.max(l.y, i ? lab[i - 1].t0 + GAP : T); });
  for (let i = lab.length - 1, max = B; i >= 0; i--) { lab[i].t0 = Math.min(lab[i].t0, max); max = lab[i].t0 - GAP; }
  if (m.sma.length) parts.unshift(`<clipPath id="cc-smaclip"><rect x="0" y="${T - 6}" width="${X}" height="${B - T + 12}"/></clipPath><polyline clip-path="url(#cc-smaclip)" points="${m.sma.map(([x, v]) => `${f(x * XT)},${f(Y(v))}`).join(' ')}" class="cc-sma200"/>`);
  const [formG, formT] = form ? formSVG(form, m, XT, Y).split('|') : [];
  if (formG) parts.unshift(formG);
  if (m.buy && !m.levels.find((l) => l.kind === 'buy')?.out) { const y = Math.max(T - 6, Y(m.buy.hi)), h = Math.max(3, Math.min(B + 6, Y(m.buy.lo)) - y); parts.unshift(`<rect x="0" y="${f(y)}" width="${X}" height="${f(h)}" class="cc-buy"/>`); }
  const cloud = m.cloud ? cloudSVG(m, XT, Y, k, [m.main.map(([x, v]) => [x * XT, Y(v)]), ...(m.sma.length ? [m.sma.map(([x, v]) => [x * XT, Y(v)])] : []), ...(form?.lines ?? []).map((l) => m.ticks.filter(([, d]) => l.by.has(d)).map(([x, d]) => [x * XT, Y(l.by.get(d))])).filter((p) => p.length > 1),
    ...m.levels.filter((l) => !l.out && l.kind !== 'sma').map((l) => Array.from({ length: 20 }, (_, i) => [(i * XT) / 19, Y(l.v)]))]) : null;
  if (cloud) parts.unshift(cloud.g);
  parts.push(`<polyline points="${m.main.map(([x, v]) => `${f(x * XT)},${f(Y(v))}`).join(' ')}" class="cc-price"/><circle cx="${XT}" cy="${f(Y(m.last))}" r="4" class="cc-dot${m.b ? ' is-then' : ''}"/>`);
  if (cloud && !way) parts.push(cloud.t);
  if (formT && !way) parts.push(formT);   // mit Szenarien steht der Name unter der Grafik
  const kg = cone ? coneSVG(cone, m.last, 63, (t) => XT + (t / 63) * (X - XT - 3), Y) : null;
  if (kg) parts.unshift(kg.bands);
  if (way) parts.push(`<path d="M${XT} ${T - 6}V${B}" class="fs-now"/>${kg?.mid ?? ''}${scenarioSVG(way, (x) => XT + x * (X - XT - 3), Y, { xText: X - 2, top: T + 4, bottom: B })}<text x="${f((XT + X) / 2)}" y="${PH - 6}" text-anchor="middle" class="cc-t">3 Monate</text>`);
  parts.push(...lab.map((l) => `<text x="${X + 8}" y="${f(l.t0 + 4)}" class="cc-t ${l.cls}">${l.t}</text>`));
  const alt = `${titleOf(m, today)}. ${formT ? `${form.name}, ${form.state}. ` : ''}Kurs ${ccPrice(m.kurs * k)}. ${m.levels.map((l) => `${LONG[l.side]} ${ccPrice(l.v * k)}${l.kind === 'sma' ? '' : `, ${pct(l.pct)}`}`).join('. ')}${m.cloud?.zones.length ? `. Häufigste Kurse in 12 Monaten: ${m.cloud.zones.map((z) => `${cloudSpan(z, k)} an ${z.share} % der Tage`).join(', ')}` : ''}`;
  return `<svg class="cc-plot" viewBox="0 0 ${W} ${PH}" role="img" aria-label="${alt}">${parts.join('')}</svg>`;
}

/** Lage des Zeitraums in der Zeitleiste; sehr kurze Zeiträume bekommen eine Mindestbreite, damit man sie greifen kann. */
function winPx(m, W) {
  const px = (back) => PAD + stripX(back, m.n) * (W - 2 * PAD);
  let l = px(m.a), r = px(m.b);
  if (r - l < MINW) { const c = Math.max(PAD + MINW / 2, Math.min(W - PAD - MINW / 2, (l + r) / 2)); l = c - MINW / 2; r = c + MINW / 2; }
  return { l, r };
}
const grip = (cls, name) => `<g class="cc-grip ${cls}" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="0"><rect y="3" width="12" height="${SH - 6}" rx="4"/><path d="M4.5 ${SH / 2 - 5}v10M7.5 ${SH / 2 - 5}v10"/></g>`;
function place(svg, m, W, today) {
  const { l, r } = winPx(m, W), w = svg.querySelector('.cc-win');
  w.setAttribute('x', f(l)); w.setAttribute('width', f(r - l));
  for (const [c, x, back, day] of [['a', l - 12, m.a, m.from], ['b', r, m.b, m.to]]) {
    const g = svg.querySelector(`.cc-grip--${c}`);
    g.setAttribute('transform', `translate(${f(x)} 0)`); g.setAttribute('aria-valuemax', m.n - 1); g.setAttribute('aria-valuenow', m.n - 1 - back); g.setAttribute('aria-valuetext', day === today ? 'heute' : dmy(day));
  }
}

function scenHTML({ name, key, list, cone }, price, fmt) {
  const q = cone?.at(63), p = cone && Math.round(cone.above(1, 63)), info = (id, l) => `<button type="button" class="fs-info" data-gl="${id}" aria-label="${l} im Glossar">${icons.info}</button>`;
  return `${cone ? `<div class="fs-head"><span><b>Wahrscheinlich in 3 Monaten: ${leanText(p)}</b><br>${fmt(q.lo50 * price)} bis ${fmt(q.hi50 * price)}, Mitte ${fmt(q.mid * price)} · ${p} % über heute</span>${info('kegel', 'Kegel')}</div>` : ''}${!name ? '' : `<div class="fs-head"><span><b>${name}</b>: was passieren kann</span>${info(`form_${key}`, name)}</div>${list.length ? scenarioRows(list, fmt, 'div', (s) => (cone && s.goal ? `Ziel in 3 Monaten ${Math.round(cone.touch(s.goal / price, 63))} %` : null)) : '<p class="cd-none">Die Kursreihen passen nicht zusammen, deshalb keine Wege.</p>'}`}`;
}

/** `k` Umrechnung in die Anzeigewährung, `width` Platz in px, `alarms` {sup, res} = Zustand, `today` JJJJ-MM-TT. */
export function cardChartHTML(m, o = {}) {
  const { width = 340, today = null, sym = '' } = o, W = wide(width);
  let strip = '';
  if (m.n > 2 * CC.min) {
    const v = stripLine(m.all, Math.round((W - 2 * PAD) / 3)).map(Math.log), a = Math.min(...v), b = Math.max(...v);
    strip = `<div class="cc-strip"><svg viewBox="0 0 ${W} ${SH}" role="group" aria-label="Zeitraum wählen"><rect class="cc-win" y="1" height="${SH - 2}"/>
      <polyline points="${v.map((x, i) => `${f(PAD + (i * (W - 2 * PAD)) / (v.length - 1))},${f(SH - 6 - ((x - a) / (b - a || 1)) * (SH - 12))}`).join(' ')}"/>${grip('cc-grip--a', 'Anfang')}${grip('cc-grip--b', 'Ende')}</svg>
      <small>seit ${my(m.all[0][0])}</small></div>`;
  }
  return `<div class="cc"><div class="cc-head">${headHTML(m, o)}</div>
    <button type="button" class="cc-open" title="Großer Chart: Support, Resistance und Alarme einstellen" aria-label="Großen Chart zu ${sym} öffnen">${plotSVG(m, o)}</button>
    ${o.scen ? scenHTML(o.scen, m.last, (v) => ccPrice(v * (o.k ?? 1))) : ''}${strip}</div>`;
}

/** Griffe und Fläche ziehen, daneben tippen oder Pfeiltasten. `model(win)` rechnet den Ausschnitt, `onWin` merkt ihn. */
export function bindCardChart(root, { model, opts, onWin }) {
  const strip = root?.querySelector('.cc-strip');
  if (!strip) return;
  const svg = strip.querySelector('svg'), W = wide(opts.width), IN = W - 2 * PAD;
  let cur = model(null), drag = null, raf = 0, want = { a: cur.a, b: cur.b };
  place(svg, cur, W, opts.today);
  const show = (win) => {
    want = clampWin(win, cur.n);
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      if (want.a === cur.a && want.b === cur.b) return;
      cur = model(want); onWin({ a: cur.a, b: cur.b });
      root.querySelector('.cc-head').innerHTML = headHTML(cur, opts);
      root.querySelector('.cc-open').innerHTML = plotSVG(cur, opts);
      place(svg, cur, W, opts.today);
    });
  };
  const px = (e) => { const r = svg.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
  /** Rand `back` um dx Pixel verschoben → Handelstage vor heute. */
  const moved = (back, dx) => stripBack(stripX(back, cur.n) + dx / IN, cur.n);
  const slide = (w, b) => { const s = w.a - w.b; b = Math.max(0, Math.min(cur.n - 1 - s, b)); show({ a: b + s, b }); };
  strip.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    const x = px(e), { l, r } = winPx(cur, W), edge = r - l > 60 ? 12 : 0;
    const mode = x < l - 30 || x > r + 30 ? 'tap' : x < l + edge ? 'a' : x > r - edge ? 'b' : 'move';
    drag = { id: e.pointerId, x, mode, w: { ...want } };
    strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = px(e) - drag.x, { mode, w } = drag;
    if (!drag.on && Math.abs(dx) < 3) return;
    drag.on = true;
    if (mode === 'a') show({ a: Math.max(w.b + CC.min - 1, moved(w.a, dx)), b: w.b });
    else if (mode === 'b') show({ a: w.a, b: Math.min(w.a - CC.min + 1, moved(w.b, dx)) });
    else if (mode === 'move') slide(w, moved(w.b, dx));
  });
  const stop = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.mode === 'tap' && !drag.on && e.type === 'pointerup') slide(want, stripBack((drag.x - PAD) / IN, cur.n) - (want.a - want.b) / 2);
    drag = null;
  };
  strip.addEventListener('pointerup', stop);
  strip.addEventListener('pointercancel', stop);
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('.cc-grip'), dir = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
    if (!g || !dir) return;
    e.preventDefault(); e.stopPropagation();
    const d = dir * Math.max(1, Math.round((want.a - want.b) / 20));
    show(g.classList.contains('cc-grip--a') ? { a: Math.max(want.b + CC.min - 1, want.a + d), b: want.b } : { a: want.a, b: Math.min(want.a - CC.min + 1, want.b + d) });
  });
}
