/**
 * Zeichnung der Kursgrafik in der aufgeklappten Karte (Rechnung lib/card-chart.js). Kräftig = nächster Support/Resistance, gestrichelt = Alarm,
 * fein gepunktet = weitere Zonen, grau = Allzeithoch. Linien ausserhalb des Bilds stehen mit Pfeil am Rand.
 * Antippen der Grafik öffnet das Vollbild (`.cc-open`), das Fenster in der grauen Linie wählt die 10 Tage (`bindCardChart`).
 */
import { icons } from '../lib/icons.js?v=20261107a';

const PH = 172, T = 10, B = 162, GAP = 14, SH = 44, WIN = 56;
const nf = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const ccPrice = (v) => nf(v, v >= 100 ? 0 : v >= 1 ? 2 : 4);
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(Math.abs(v), Math.abs(v) >= 9.95 ? 0 : 1)} %`;
const f = (v) => v.toFixed(1);
const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`, dmy = (d) => `${dm(d)}${d.slice(0, 4)}`, my = (d) => `${d.slice(5, 7)}/${d.slice(0, 4)}`;
const arrow = (o) => (o > 0 ? '↑ ' : o < 0 ? '↓ ' : '');
const wide = (width) => Math.max(260, Math.round(width));

const titleOf = (m, today) => (m.off === 0 ? `${dm(m.from)} bis ${m.to === today ? 'heute' : dm(m.to)}` : `${dm(m.from)} bis ${dmy(m.to)}`);
function headHTML(m, today) {
  const a = (m.kurs / m.ath - 1) * 100;
  return `<span>${titleOf(m, today)} · <b class="${m.chg > 0 ? 'pos' : m.chg < 0 ? 'neg' : ''}">${pct(m.chg)}</b></span><span>${m.off ? (a > -0.5 ? 'heute am ATH' : `heute ${pct(a)} zum ATH`) : a > -0.5 ? 'am Allzeithoch' : `${nf(-a, -a >= 9.95 ? 0 : 1)} % unter Allzeithoch`}</span>`;
}
function plotSVG(m, { k = 1, width = 340, alarms = {}, today = null }) {
  const texts = m.levels.map((l) => ({ l, t: `${arrow(l.out)}${l.kind === 'ath' || l.ath ? 'ATH ' : ''}${ccPrice(l.v * k)} · ${pct(l.pct)}` }));
  const kt = `${arrow(m.kursOut)}${ccPrice(m.kurs * k)} Kurs${m.off ? ' heute' : ''}`;
  // Platz rechts nach der längsten Beschriftung
  const W = wide(width), X = W - 14 - Math.ceil(Math.max(12, kt.length, ...texts.map((x) => x.t.length)) * 6), Y = (v) => B - ((v - m.lo) / (m.hi - m.lo || 1)) * (B - T);
  const parts = m.ticks.map((x) => `<line x1="${f(x * X)}" x2="${f(x * X)}" y1="${B - 4}" y2="${B + 2}" class="cc-tick"/>`), lab = [];
  const put = (v, o, cls, t) => lab.push({ y: o > 0 ? T : o < 0 ? B : Y(v), v, cls, t });
  for (const { l, t } of texts) {
    const al = l.kind === 'main' ? alarms[l.side] : null, cls = `cc-${l.side} cc-${l.kind}${al === 'armed' || al === 'fired' ? ' is-alarm' : ''}`;
    if (!l.out) parts.push(`<line x1="0" x2="${X}" y1="${f(Y(l.v))}" y2="${f(Y(l.v))}" class="cc-line ${cls}"/>`);
    put(l.v, l.out, cls, t);
  }
  put(m.kurs, m.kursOut, 'cc-now', kt);
  if (m.off) put(m.last, 0, 'cc-then', ccPrice(m.last * k));
  // Beschriftungen nach Preis ordnen und auf Mindestabstand bringen
  lab.sort((a, b) => b.v - a.v);
  lab.forEach((l, i) => { l.t0 = Math.max(l.y, i ? lab[i - 1].t0 + GAP : T); });
  for (let i = lab.length - 1, max = B + 4; i >= 0; i--) { lab[i].t0 = Math.min(lab[i].t0, max); max = lab[i].t0 - GAP; }
  parts.push(`<polyline points="${m.main.map(([x, v]) => `${f(x * X)},${f(Y(v))}`).join(' ')}" class="cc-price"/><circle cx="${X}" cy="${f(Y(m.last))}" r="4" class="cc-dot${m.off ? ' is-then' : ''}"/>`);
  parts.push(...lab.map((l) => `<text x="${X + 9}" y="${f(l.t0 + 4)}" class="cc-t ${l.cls}">${l.t}</text>`));
  const alt = `${titleOf(m, today)}. Kurs ${ccPrice(m.kurs * k)}. ${m.levels.map((l) => `${l.kind === 'ath' ? 'Allzeithoch' : l.side === 'sup' ? 'Support' : 'Resistance'} ${ccPrice(l.v * k)}, ${pct(l.pct)}`).join('. ')}`;
  return `<svg class="cc-plot" viewBox="0 0 ${W} ${PH}" role="img" aria-label="${alt}">${parts.join('')}</svg>`;
}
/** Lage des Fensters: breiter gezeichnet als 10 Tage, damit man es greifen kann; der Strich darin zeigt die wahre Stelle. */
const winAt = (m, off, W) => { const g = m.maxOff ? 1 - off / m.maxOff : 1; return { x: g * (W - WIN), tick: Math.min(W - 1.5, Math.max(1.5, g * W)) }; };

/** `k` Umrechnung in die Anzeigewährung, `width` Platz in px, `alarms` {sup, res} = Zustand, `today` JJJJ-MM-TT. */
export function cardChartHTML(m, o = {}) {
  const { width = 340, alarms = {}, today = null, sym = '' } = o, W = wide(width);
  let strip = '';
  if (m.strip) {
    const ls = m.strip.map(([, v]) => Math.log(v)), a = Math.min(...ls), b = Math.max(...ls), p = winAt(m, m.off, W);
    strip = `<div class="cc-strip" role="slider" tabindex="0" aria-label="Zeitfenster von 10 Handelstagen verschieben" aria-valuemin="0" aria-valuemax="${m.maxOff}" aria-valuenow="${m.maxOff - m.off}" aria-valuetext="${titleOf(m, today)}">
      <svg viewBox="0 0 ${W} ${SH}" aria-hidden="true"><rect class="cc-win" x="${f(p.x)}" y="1" width="${WIN}" height="${SH - 2}" rx="4"/><line class="cc-at" x1="${f(p.tick)}" x2="${f(p.tick)}" y1="1" y2="${SH - 1}"/><polyline points="${ls.map((v, i) => `${f((i * W) / (ls.length - 1))},${f(SH - 5 - ((v - a) / (b - a || 1)) * (SH - 10))}`).join(' ')}"/></svg>
      <small><span>seit ${my(m.stripFrom)}</span><span>heute</span></small></div>`;
  }
  const AL = { armed: 'Alarm scharf', fired: 'Alarm ausgelöst', moved: 'Alarm steht noch auf dem alten Level', dead: 'Alarm ruht im Archiv' };
  const al = ['sup', 'res'].filter((s) => alarms[s]).map((s) => `${s === 'sup' ? 'Support' : 'Resistance'}: ${AL[alarms[s]] ?? 'Alarm'}`).join(' · ');
  return `<div class="cc"><div class="cc-head">${headHTML(m, today)}</div>
    <button type="button" class="cc-open" title="Großer Chart: Support, Resistance und Alarme einstellen" aria-label="Großen Chart zu ${sym} öffnen">${plotSVG(m, o)}</button>
    ${strip}${al ? `<p class="cc-al">${icons.bell}<span>${al}</span></p>` : ''}</div>`;
}

/** Fenster ziehen, Leiste antippen oder Pfeiltasten. `model(off)` rechnet den Ausschnitt, `onOff` merkt ihn. */
export function bindCardChart(root, { model, opts, onOff }) {
  const strip = root?.querySelector('.cc-strip');
  if (!strip) return;
  const svg = strip.querySelector('svg'), W = wide(opts.width);
  let cur = model(null), drag = null, raf = 0, want = null;
  const show = (off) => {
    want = Math.max(0, Math.min(cur.maxOff, Math.round(off)));
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      if (want === cur.off) return;
      cur = model(want); onOff(cur.off);
      root.querySelector('.cc-head').innerHTML = headHTML(cur, opts.today);
      root.querySelector('.cc-open').innerHTML = plotSVG(cur, opts);
      const p = winAt(cur, cur.off, W);
      svg.querySelector('.cc-win').setAttribute('x', f(p.x));
      for (const a of ['x1', 'x2']) svg.querySelector('.cc-at').setAttribute(a, f(p.tick));
      strip.setAttribute('aria-valuenow', cur.maxOff - cur.off); strip.setAttribute('aria-valuetext', titleOf(cur, opts.today));
    });
  };
  const px = (e) => { const r = svg.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
  const toOff = (x) => cur.maxOff * (1 - Math.max(0, Math.min(1, x / (W - WIN))));
  strip.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const x = px(e), w = winAt(cur, cur.off, W).x, inside = x >= w - 8 && x <= w + WIN + 8;
    drag = { x0: e.clientX, grab: inside ? x - w : WIN / 2, inside, moved: false };
    strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', (e) => {
    if (!drag || (!drag.moved && Math.abs(e.clientX - drag.x0) < 4)) return;
    drag.moved = true; strip.classList.add('is-drag');
    show(toOff(px(e) - drag.grab));
  });
  const stop = (e) => { if (drag && !drag.moved && !drag.inside && e.type === 'pointerup') show(toOff(px(e) - WIN / 2)); drag = null; strip.classList.remove('is-drag'); };
  strip.addEventListener('pointerup', stop);
  strip.addEventListener('pointercancel', stop);
  strip.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: 10, ArrowDown: 10, ArrowRight: -10, ArrowUp: -10, PageDown: 250, PageUp: -250 }[e.key];
    const to = e.key === 'Home' ? cur.maxOff : e.key === 'End' ? 0 : d ? (want ?? cur.off) + d : null;
    if (to == null) return;
    e.preventDefault(); e.stopPropagation(); show(to);
  });
}
