/**
 * Sektor-Korrelations-Matrix (seit 05.12.2026), Karte im Umschalter ganz oben in Monitor › Dynamik.
 *
 *   x = Korrelation der Tagesrenditen gegen den Branchen-ETF, 60 Handelstage (lib/sector-corr.js, wie Spalte „Sek-r“)
 *   y = relative Stärke gegen denselben ETF (Titel − ETF in %-Punkten), Horizont 1M / 3M / 6M umschaltbar
 * Farbe = Mega-Cluster (Legende filtert), Punktgröße = Börsenwert. Bänder lose < 0,3 · mittel · eng ≥ 0,6.
 * Vier Bereiche: eng & stärker (läuft mit der Branche vorn) · eng & schwächer (hängt am Sektor, hinkt) ·
 * lose & stärker (eigene Stärke) · lose & schwächer (eigene Schwäche). Titel ohne Tageskerzen oder ohne ETF fehlen,
 * die Fußnote zählt sie. Zoom/Tippen/Legende aus components/zoom-scatter.js (Schlüssel `scr`).
 */

import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261126a';
import { sectorCorr, corrTie } from '../lib/sector-corr.js?v=20261205t';
import { dimsOf } from '../lib/market-scope.js?v=20261116d';
import { USD_PER } from '../lib/rankings-filter.js?v=20261126a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sp = (v) => (v == null || Number.isNaN(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}%`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const fr = (v) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`);
const Y_CLAMP = [-60, 80];
const HZ = [['perf_1m', '1M'], ['perf_3m', '3M'], ['perf_6m', '6M']];
const GROUPS = [
  { key: 'tech', label: 'Tech', tone: '--series-1' },
  { key: 'health', label: 'Health', tone: '--series-3' },
  { key: 'consumer', label: 'Konsum', tone: '--series-2' },
  { key: 'industry', label: 'Industrie', tone: '--series-7' },
  { key: 'finance', label: 'Finanzen', tone: '--series-4' },
  { key: 'none', label: 'Sonstige', tone: '--muted' },
];
const TIE_TONE = { eng: '--series-1', mittel: '--text', lose: '--muted' };

export function defaultScrState() { return { zs: { zoom: [], off: new Set() }, size: true, hz: 'perf_3m' }; }

const sizeOf = (c) => {
  const v = Number(c.tv_data?.market_cap) * (USD_PER[String(c.currency ?? 'USD').toUpperCase()] ?? 1);
  return v > 0 ? 0.7 + 1.3 * Math.max(0, Math.min(1, (Math.log10(v) - 8.5) / 4)) : 0.7;
};

export function scrPoints(cands, st) {
  const pts = [];
  let miss = 0;
  for (const c of cands) {
    if (!c?.tv_data) continue;
    const v = sectorCorr(c);
    const rs = v?.rel?.[st.hz];
    if (!v || rs == null) { miss++; continue; }
    const g = dimsOf(c).megaKey;
    pts.push({ id: c.id, c, v, rs, x: Math.max(-0.4, Math.min(1, v.r)), y: Math.max(Y_CLAMP[0], Math.min(Y_CLAMP[1], rs)),
      group: GROUPS.some((x) => x.key === g) ? g : 'none', sym: c.symbol, r: st.size ? sizeOf(c) : null,
      tip: `${c.symbol} · ${v.etf.sym} · r ${fr(v.r)} (${corrTie(v.r)})${v.beta != null ? ` · Beta ${fr(v.beta)}` : ''} · rel. ${sp(rs)}` });
  }
  pts.miss = miss;
  return st.size ? pts.sort((a, b) => (b.r ?? 0) - (a.r ?? 0)) : pts;
}
function domain(pts) {
  let y0 = -20, y1 = 20, x0 = -0.1;
  for (const p of pts) { if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; if (p.x < x0) x0 = p.x; }
  return { x0: Math.floor((x0 - 0.05) * 10) / 10, x1: 1, y0: Math.floor(y0 - 5), y1: Math.ceil(y1 + 5) };
}
export function scrVisibleIds(cands, st) {
  const pts = scrPoints(cands, st);
  return [...new Set(zsVisible(pts, domain(pts), st.zs).map((p) => p.id))];
}

function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => b.v.r - a.v.r).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">ETF</span><span class="tm-th">r 60T</span><span class="tm-th">rel.</span></div>
    <div class="dash-group" data-group="scr.map">${rows.map((p) => `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
        <span class="tm-cell">${esc(p.v.etf.sym)}</span>
        <span class="tm-cell tm-score" style="--tm-c:var(${TIE_TONE[corrTie(p.v.r)]})">${fr(p.v.r)}</span>
        <span class="tm-cell ${tone(p.rs)}">${sp(p.rs)}</span></button>`).join('')}</div></div>`;
}

export function scrMapHtml(cands, st) {
  const pts = scrPoints(cands, st);
  const hzl = HZ.find(([k]) => k === st.hz)?.[1] ?? '3M';
  const ctl = `<div class="md-ctl tm-ctl"><span class="dash-seg">${HZ.map(([k, l]) =>
    `<button type="button" class="dash-seg__btn${k === st.hz ? ' is-active' : ''}" data-scr-hz="${k}" aria-pressed="${k === st.hz}">${l}</button>`).join('')}</span>
    <button type="button" class="dash-seg__btn tm-tog${st.size ? ' is-active' : ''}" data-scr-size aria-pressed="${st.size}">Größe = Börsenwert</button></div>`;
  if (!pts.length) return `<div class="tm-wrap">${ctl}<p class="dash-empty">Noch keine Titel mit Tageskerzen und geladenem Branchen-ETF${pts.miss ? ` (${pts.miss} Titel ohne Kerzen oder ETF)` : ''}. Die ETF-Kurse laden beim Öffnen des Buckets im Hintergrund, Kerzen beim Öffnen eines Titels oder in Watch Ranges.</p></div>`;
  const map = zoomScatterHtml({
    key: 'scr', points: pts, full: domain(pts), st: st.zs, groups: GROUPS,
    zones: [
      { x0: 0.6, x1: 2, y0: 0, y1: 1e4, tone: '--pos' },
      { x0: 0.6, x1: 2, y0: -1e4, y1: 0, tone: '--neg' },
      { x0: -2, x1: 0.3, y0: 0, y1: 1e4, tone: '--accent' },
      { x0: -2, x1: 0.3, y0: -1e4, y1: 0, tone: '--warn' },
    ],
    title: 'Sektor-Korrelation', xLabel: 'Korrelation zum Branchen-ETF (60 T)', yLabel: `Relative Stärke ${hzl} vs. ETF (%-Pkt.)`, xShort: 'r', yShort: `rel ${hzl}`,
    refs: [{ axis: 'x', v: 0.3 }, { axis: 'x', v: 0.6 }, { axis: 'y', v: 0 }],
    quads: [
      { x: 'r', y: 't', text: 'eng · vorn', cls: 'sm-quad tm-quad--pos' },
      { x: 'l', y: 't', text: 'eigene Stärke', cls: 'sm-quad' },
      { x: 'r', y: 'b', text: 'eng · hinkt', cls: 'sm-quad tm-quad--neg' },
      { x: 'l', y: 'b', text: 'eigene Schwäche', cls: 'sm-quad' },
    ],
    tableHtml,
    note: `r = Korrelation der Tagesrenditen gegen den Branchen-ETF (wie Spalte „Sek-r“ und Trend-Tab) · lose < 0,3 · eng ≥ 0,6 · rel. = Titel − ETF über ${hzl} · Nicht-US-Titel gegen US-ETF nur Näherung · Ausreisser am Rand (y ${Y_CLAMP[0]}…+${Y_CLAMP[1]}) · Farbe = Mega-Cluster, Legende filtert${pts.miss ? ` · ${pts.miss} Titel ohne Tageskerzen oder ETF fehlen` : ''}`,
  });
  return `<div class="tm-wrap">${ctl}${map}</div>`;
}

export function scrMapClick(e, st) {
  if (e.target.closest('[data-scr-size]')) { st.size = !st.size; return true; }
  const hz = e.target.closest('[data-scr-hz]')?.dataset.scrHz;
  if (hz) { st.hz = hz; st.zs.zoom = []; return true; }
  return false;
}
