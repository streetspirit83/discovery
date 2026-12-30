/**
 * Zeichnung der Kursgrafik in der aufgeklappten Karte (Rechnung lib/card-chart.js). Kräftig = nächster Support/Resistance, gestrichelt = Alarm,
 * fein gepunktet = weitere Zonen, grau = Allzeithoch. Linien ausserhalb des Bilds stehen mit Pfeil am Rand.
 */
import { icons } from '../lib/icons.js?v=20261107a';

const PH = 172, T = 10, B = 162, GAP = 14, SH = 30, SW = 280;
const nf = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const ccPrice = (v) => nf(v, v >= 100 ? 0 : v >= 1 ? 2 : 4);
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(Math.abs(v), Math.abs(v) >= 9.95 ? 0 : 1)} %`;
const f = (v) => v.toFixed(1);
const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
const my = (d) => `${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** `m` aus cardChart, `k` Umrechnung in die Anzeigewährung, `cur` Zeichen, `width` Platz in px, `alarms` {sup, res} = Zustand. */
export function cardChartHTML(m, { k = 1, cur = '', width = 340, alarms = {}, today = null, canFull = true, sym = '' } = {}) {
  const texts = m.levels.map((l) => ({ l, t: `${l.out > 0 ? '↑ ' : l.out < 0 ? '↓ ' : ''}${l.kind === 'ath' || l.ath ? 'ATH ' : ''}${ccPrice(l.v * k)} · ${pct(l.pct)}` }));
  // Platz rechts nach der längsten Beschriftung
  const W = Math.max(260, Math.round(width)), X = W - 14 - Math.ceil(Math.max(12, ...texts.map((x) => x.t.length)) * 6), Y = (v) => B - ((v - m.lo) / (m.hi - m.lo || 1)) * (B - T);
  const parts = [], lab = [];
  if (m.split != null) parts.push(`<line x1="${f(m.split * X - 3)}" x2="${f(m.split * X - 3)}" y1="${T}" y2="${B}" class="cc-split"/>`);
  for (const { l, t } of texts) {
    const al = l.kind === 'main' ? alarms[l.side] : null, cls = `cc-${l.side} cc-${l.kind}${al === 'armed' || al === 'fired' ? ' is-alarm' : ''}`;
    if (!l.out) parts.push(`<line x1="0" x2="${X}" y1="${f(Y(l.v))}" y2="${f(Y(l.v))}" class="cc-line ${cls}"/>`);
    lab.push({ y: l.out > 0 ? T : l.out < 0 ? B : Y(l.v), o: l.out, v: l.v, cls, t });
  }
  lab.push({ y: Y(m.kurs), o: 0, v: m.kurs, cls: 'cc-now', t: `${ccPrice(m.kurs * k)} Kurs` });
  // Beschriftungen nach Preis ordnen und auf Mindestabstand bringen
  lab.sort((a, b) => b.v - a.v);
  lab.forEach((l, i) => { l.t0 = Math.max(l.y, i ? lab[i - 1].t0 + GAP : T); });
  for (let i = lab.length - 1, max = B + 4; i >= 0; i--) { lab[i].t0 = Math.min(lab[i].t0, max); max = lab[i].t0 - GAP; }
  parts.push(`<polyline points="${m.main.map(([x, v]) => `${f(x * X)},${f(Y(v))}`).join(' ')}" class="cc-price"/><circle cx="${X}" cy="${f(Y(m.kurs))}" r="4" class="cc-dot"/>`);
  parts.push(...lab.map((l) => `<text x="${X + 9}" y="${f(l.t0 + 4)}" class="cc-t ${l.cls}">${l.t}</text>`));
  const live = m.mode === 'live', isToday = m.day === today;
  const months = Math.max(1, Math.round((Date.parse(m.end) - Date.parse(m.from)) / 2629800000));
  const title = live ? `Seit ${dm(m.from)}, rechts ${isToday ? 'heute' : dm(m.day)}` : months >= 12 ? 'Letzte 12 Monate' : `Letzte ${months === 1 ? '4 Wochen' : `${months} Monate`}`;
  const athPct = m.ath > 0 ? (m.kurs / m.ath - 1) * 100 : null;
  const ath = athPct == null ? '' : athPct > 0.5 ? 'über dem alten Allzeithoch' : athPct > -0.5 ? 'am Allzeithoch' : `${nf(-athPct, -athPct >= 9.95 ? 0 : 1)} % unter Allzeithoch`;
  let strip = '';
  if (m.strip) {
    const ls = m.strip.map(([, v]) => Math.log(v)), a = Math.min(...ls), b = Math.max(...ls), w = Math.max(5, Math.min(1, m.win) * SW);
    strip = `<div class="cc-strip"><svg viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none" aria-hidden="true"><rect x="${f(SW - w)}" y="0" width="${f(w)}" height="${SH}"/><polyline points="${ls.map((v, i) => `${f((i * SW) / (ls.length - 1))},${f(SH - 3 - ((v - a) / (b - a || 1)) * (SH - 6))}`).join(' ')}"/></svg><small><span>seit ${my(m.stripFrom)}</span><span>${isToday || m.end === today ? 'heute' : dm(m.end)}</span></small></div>`;
  }
  const AL = { armed: 'Alarm scharf', fired: 'Alarm ausgelöst', moved: 'Alarm steht noch auf dem alten Level', dead: 'Alarm ruht im Archiv' };
  const al = ['sup', 'res'].filter((s) => alarms[s]).map((s) => `${s === 'sup' ? 'Support' : 'Resistance'}: ${AL[alarms[s]] ?? 'Alarm'}`).join(' · ');
  const alt = `Kursverlauf ${sym}, ${title}. Kurs ${ccPrice(m.kurs * k)} ${cur}. ${m.levels.map((l) => `${l.kind === 'ath' ? 'Allzeithoch' : l.side === 'sup' ? 'Support' : 'Resistance'} ${ccPrice(l.v * k)}, ${pct(l.pct)}`).join('. ')}`;
  return `<div class="cc"><div class="cc-head"><span>${title}</span><span>${ath}</span></div>
    <svg class="cc-main" viewBox="0 0 ${W} ${PH}" role="img" aria-label="${alt}">${parts.join('')}</svg>
    <div class="cc-foot">${strip || '<span></span>'}${canFull ? `<button type="button" class="act-btn cc-full" title="Großer Chart: Support, Resistance und Alarme einstellen" aria-label="Großen Chart zu ${sym} öffnen">${icons.maximize}</button>` : ''}</div>${al ? `<p class="cc-al">${icons.bell}<span>${al}</span></p>` : ''}</div>`;
}
