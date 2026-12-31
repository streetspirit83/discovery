/**
 * Karte „Trenddauer“ (seit 29.12.2026, Vorgabe David) im Umschalter oben in Monitor › Monitor, Rechnung `lib/trend-span.js`.
 * x = Handelstage seit der letzten Kreuzung von SMA20 und SMA50, y = Kursentwicklung seit diesem Tag. Farbe = Trend-Ampel: zeigt, welche reifen
 * Trends zu kippen drohen. Umriss = Trend begann vor den Kerzen (Mindestdauer). Zoom/Tippen/Legende aus zoom-scatter.js (Schlüssel `dur`).
 */
import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261228f';
import { trendSpan, SPAN } from '../lib/trend-span.js?v=20261231w';
import { trendLight } from '../lib/trend-light.js?v=20261229c';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sp = (v, d = 0) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')}%`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const Y = [-60, 150], RIPE = 3 * SPAN.month;
const GROUPS = [
  { key: 'up', label: 'aufwärts', tone: '--pos' }, { key: 'up_risk', label: 'droht zu kippen', tone: '--warn' }, { key: 'side', label: 'seitwärts', tone: '--muted' },
  { key: 'down_turn', label: 'könnte drehen', tone: '--accent' }, { key: 'down', label: 'abwärts', tone: '--neg' },
];
const TONE = Object.fromEntries(GROUPS.map((g) => [g.key, g]));
const DIRS = [['all', 'Alle'], ['up', 'Aufwärts'], ['down', 'Abwärts']];

export function defaultSpanState() { return { zs: { zoom: [], off: new Set() }, dir: 'all' }; }

export function spanPoints(cands, st) {
  const pts = [];
  let miss = 0;
  for (const c of cands) {
    const s = trendSpan(c);
    if (!s) { miss++; continue; }
    if (st.dir !== 'all' && (s.dir > 0) !== (st.dir === 'up')) continue;
    const g = trendLight(c)?.key ?? 'side';
    pts.push({ id: c.id, c, s, x: s.days, y: Math.max(Y[0], Math.min(Y[1], s.perf)), group: g, sym: c.symbol, hollow: s.min,
      tip: `${c.symbol} · ${s.dir > 0 ? 'aufwärts' : 'abwärts'} seit ${s.min ? 'mindestens ' : ''}${s.days} Handelstagen · ${sp(s.perf, 1)}${s.pace == null ? '' : ` · ${sp(s.pace, 1)} je Monat`} · Ampel: ${TONE[g].label}` });
  }
  pts.miss = miss;
  return pts;
}
function domain(pts) {
  let x1 = 80, y0 = -15, y1 = 25;
  for (const p of pts) { if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return { x0: -2, x1: Math.ceil(x1 + 4), y0: Math.floor(y0 - 4), y1: Math.ceil(y1 + 4) };
}
export function spanVisibleIds(cands, st) {
  const pts = spanPoints(cands, st);
  return [...new Set(zsVisible(pts, domain(pts), st.zs).map((p) => p.id))];
}
function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => b.s.perf - a.s.perf).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">Tage</span><span class="tm-th">seitdem</span><span class="tm-th" title="Entwicklung je Monat (21 Handelstage), ab 10 Tagen">je M.</span></div>
    <div class="dash-group" data-group="dur.map">${rows.map((p) => `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
        <span class="tm-cell tm-score" style="--tm-c:var(${TONE[p.group].tone})">${p.s.min ? '≥' : ''}${p.s.days}</span>
        <span class="tm-cell ${tone(p.s.perf)}">${sp(p.s.perf)}</span>
        <span class="tm-cell ${tone(p.s.pace)}">${sp(p.s.pace)}</span></button>`).join('')}</div></div>`;
}
export function spanMapHtml(cands, st) {
  const pts = spanPoints(cands, st);
  const ctl = `<div class="md-ctl tm-ctl"><div class="dash-seg" role="group" aria-label="Trendrichtung">${DIRS.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === st.dir ? ' is-active' : ''}" data-dur-dir="${k}" aria-pressed="${k === st.dir}">${l}</button>`).join('')}</div></div>`;
  if (!pts.length) return `<div class="tm-wrap">${ctl}<p class="dash-empty">Keine Titel mit genug Kurshistorie. Einen Titel öffnen lädt seine Tageskerzen.</p></div>`;
  return `<div class="tm-wrap">${ctl}${zoomScatterHtml({
    key: 'dur', points: pts, full: domain(pts), st: st.zs, groups: GROUPS,
    zones: [{ x0: -10, x1: RIPE, y0: 0, y1: 1e4, tone: '--pos' }, { x0: RIPE, x1: 1e4, y0: 0, y1: 1e4, tone: '--accent' }, { x0: -10, x1: 1e4, y0: -1e4, y1: 0, tone: '--neg' }],
    title: 'Trenddauer', xLabel: 'Trenddauer in Handelstagen', yLabel: 'Kurs seit Trendbeginn %', xShort: 'Tage', yShort: 'seitdem',
    refs: [{ axis: 'x', v: RIPE, label: '3 Monate' }, { axis: 'y', v: 0 }],
    quads: [{ x: 'l', y: 't', text: 'junger Trend im Plus', cls: 'sm-quad tm-quad--pos' }, { x: 'r', y: 't', text: 'reifer Trend im Plus', cls: 'sm-quad tm-quad--pos' }, { x: 'l', y: 'b', text: 'jung im Minus', cls: 'sm-quad tm-quad--mute' }, { x: 'r', y: 'b', text: 'lange im Minus', cls: 'sm-quad tm-quad--neg' }],
    tableHtml,
    note: `Beginn = letzte Kreuzung von SMA20 und SMA50 · Farbe = Trend-Ampel · Umriss = Trend begann vor der Kurshistorie · Entwicklung am Rand gekappt (${Y[0]}…+${Y[1]} %)${pts.miss ? ` · ${pts.miss} Titel ohne genug Kurshistorie fehlen` : ''}`,
  })}</div>`;
}
export function spanMapClick(e, st) {
  const b = e.target.closest('[data-dur-dir]');
  if (!b) return false;
  st.dir = b.dataset.durDir; st.zs.zoom = [];
  return true;
}
