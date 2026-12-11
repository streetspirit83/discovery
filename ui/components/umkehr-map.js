/**
 * Umkehr-Map (seit 02.12.2026), Karte im Umschalter ganz oben in Monitor › Dynamik.
 *
 * x = vor wie vielen Handelstagen der SMA-Trend gedreht hat (jüngstes Ereignis aus `smaReversal`: Kreuzung SMA20/50,
 * Golden/Death Cross, Richtungswechsel der SMA20; 0 = heute, rechts), y = SMA-Trendumkehr −100…+100 (gerichtet).
 * Farbe = Signal: Aufwärts bestätigt (≥ +50) · Aufwärts früh (+25…49) · kein Signal · Abwärts früh · Abwärts bestätigt.
 * Bänder bei ±25/±50 wie die Stufen in lib/sma-trend-score.js (`REV`). Zeitraum 5/10/20 Tage.
 * Anders als die Umkehr-Zeitleiste der Setup-Matrix (y = Trend Score, nur eine Richtung) zeigt diese Karte beide
 * Richtungen mit dem Umkehr-Wert selbst. Zoom/Tippen/Legende aus components/zoom-scatter.js (Schlüssel `umk`);
 * Zustand `{zs, win}` hält der Aufrufer (`defaultUmkState`), Klicks über `umkMapClick`.
 */

import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261126a';
import { smaReversal, smaTrendScore, REV } from '../lib/sma-trend-score.js?v=20261127b';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sg = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
export const UMK_WINDOWS = [5, 10, 20];

const GROUPS = [
  { key: 'up2', label: `Aufwärts bestätigt (≥ +${REV.CONFIRMED})`, tone: '--pos' },
  { key: 'up1', label: `Aufwärts früh (+${REV.EARLY}…${REV.CONFIRMED - 1})`, tone: '--series-3' },
  { key: 'none', label: 'kein Signal', tone: '--muted' },
  { key: 'dn1', label: `Abwärts früh`, tone: '--warn' },
  { key: 'dn2', label: `Abwärts bestätigt (≤ −${REV.CONFIRMED})`, tone: '--neg' },
];
const groupOf = (v) => (v.level === 'none' ? 'none' : `${v.r > 0 ? 'up' : 'dn'}${v.level === 'confirmed' ? 2 : 1}`);

export function defaultUmkState() { return { zs: { zoom: [], off: new Set() }, win: 20 }; }

const jitter = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((h % 1000) / 1000) * 0.5 - 0.25; };
const full = (st) => ({ x0: -st.win - 0.5, x1: 0.5, y0: -100, y1: 100 });

export function umkPoints(cands, st) {
  const pts = [];
  for (const c of cands) {
    const v = smaReversal(c);
    if (!v || v.age == null || v.age > st.win) continue;
    const score = smaTrendScore(c)?.score ?? null;
    pts.push({ id: c.id, c, v, score, x: -v.age + (v.age ? jitter(c.id) : -Math.abs(jitter(c.id)) * 0.4 - 0.05), y: v.r,
      group: groupOf(v), sym: c.symbol,
      tip: `${c.symbol} · ${v.event ?? v.label} vor ${v.age} T · Umkehr ${sg(v.r)} · ${v.label}${score != null ? ` · Trend Score ${score}` : ''}` });
  }
  return pts;
}
export function umkVisibleIds(cands, st) {
  return [...new Set(zsVisible(umkPoints(cands, st), full(st), st.zs).map((p) => p.id))];
}

function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => a.v.age - b.v.age || Math.abs(b.v.r) - Math.abs(a.v.r)).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head sr-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">vor</span><span class="tm-th" style="text-align:left">Ereignis</span><span class="tm-th">Umk.</span><span class="tm-th">Score</span></div>
    <div class="dash-group" data-group="umk.map">${rows.map((p) => `<button class="dash-row tm-row sr-row" data-id="${esc(p.c.id)}">
      <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
      <span class="tm-cell">${p.v.age} T</span><span class="tm-cell sr-ev">${esc(p.v.event ?? '')}</span>
      <span class="tm-cell ${p.v.level === 'none' ? '' : p.v.r > 0 ? 'pos' : 'neg'}">${sg(p.v.r)}</span>
      <span class="tm-cell tm-score">${p.score ?? '—'}</span></button>`).join('')}</div></div>`;
}

export function umkMapHtml(cands, st) {
  const pts = umkPoints(cands, st);
  const win = `<div class="md-ctl tm-ctl"><span class="md-ctl__label">Zeitraum</span><div class="dash-seg">${UMK_WINDOWS.map((w) => `<button type="button" class="dash-seg__btn${w === st.win ? ' is-active' : ''}" data-umk-win="${w}">${w} T</button>`).join('')}</div></div>`;
  if (!pts.length) return `<div class="tm-wrap">${win}<p class="dash-empty">Keine Trendumkehr-Ereignisse in den letzten ${st.win} Tagen (braucht ≥ ${REV.MIN} Tage SMA-Historie).</p></div>`;
  const E = REV.EARLY, C = REV.CONFIRMED;
  const map = zoomScatterHtml({
    key: 'umk', points: pts, full: full(st), st: st.zs, groups: GROUPS,
    zones: [
      { x0: -1e3, x1: 1e3, y0: C, y1: 101, tone: '--pos' },
      { x0: -1e3, x1: 1e3, y0: E, y1: C, tone: '--series-3' },
      { x0: -1e3, x1: 1e3, y0: -C, y1: -E, tone: '--warn' },
      { x0: -1e3, x1: 1e3, y0: -101, y1: -C, tone: '--neg' },
    ],
    title: 'Umkehr-Map', xLabel: 'vor X Handelstagen gedreht (0 = heute)', yLabel: 'SMA-Trendumkehr −100…+100',
    xShort: 'Tage', yShort: 'Umk.',
    refs: [{ axis: 'y', v: 0 }, { axis: 'y', v: C, cls: 'zs-grid', label: `+${C}` }, { axis: 'y', v: -C, cls: 'zs-grid', label: `−${C}` },
      { axis: 'x', v: -5, cls: 'zs-grid' }],
    quads: [{ x: 'r', y: 't', text: 'frisch aufwärts', cls: 'sm-quad tm-quad--pos' }, { x: 'r', y: 'b', text: 'frisch abwärts', cls: 'sm-quad tm-quad--neg' }],
    tableHtml,
    note: `Ereignis = jüngstes aus Kreuzung SMA20/50, Golden/Death Cross oder Richtungswechsel der SMA20 · Umkehr-Wert wie Spalte „Umkehr“ der Score-Ansicht · Bänder ab ±${E} früh, ab ±${C} bestätigt · Legende filtert`,
  });
  return `<div class="tm-wrap">${win}${map}</div>`;
}

export function umkMapClick(e, st) {
  const w = e.target.closest('[data-umk-win]');
  if (w) { st.win = Number(w.dataset.umkWin); st.zs.zoom = []; return true; }
  return false;
}
