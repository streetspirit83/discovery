/**
 * Karte „Wachstum · 6M“ (seit 29.12.2026, Vorgabe David) im Umschalter oben in Monitor › Monitor: Wachstum gegen Vorjahr (x) gegen die
 * Kursentwicklung über 6 Monate (y). Schalter Umsatz | Gewinn und 12 Monate | Quartal, alles aus dem TV-Scanner:
 *   Umsatz  12M `total_revenue_yoy_growth_ttm` (sonst Geschäftsjahr) · Quartal `total_revenue_yoy_growth_fq`
 *   Gewinn  12M verwässerter Gewinn je Aktie TTM (sonst Geschäftsjahr) · Quartal `net_income_yoy_growth_fq`
 * Linien = Median der gezeigten Titel, die vier Felder sind also relativ. Farbe = Trendstatus, Größe = Börsenwert. Reine Anzeige.
 */
import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261228f';
import { smaTrendScore, TREND_STATUS } from '../lib/sma-trend-score.js?v=20261225o';
import { epsGrowthPct } from '../lib/setup-metrics.js?v=20261225o';
import { mcapUsd } from '../lib/compare-data.js?v=20261230s';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const sp = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}%`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const median = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const Y = [-60, 150], X = { rev: [-40, 100], profit: [-100, 200] };
const WHAT = [['rev', 'Umsatz'], ['profit', 'Gewinn']], PER = [['ttm', '12 Monate'], ['fq', 'Quartal']];
const GROUPS = [...Object.entries(TREND_STATUS).map(([k, g]) => ({ key: k, label: g.label, tone: g.tone })), { key: 'none', label: 'ohne Trend Score', tone: '--muted' }];

export function defaultGrowthState() { return { zs: { zoom: [], off: new Set() }, what: 'rev', per: 'ttm' }; }

/** Wachstum gegen Vorjahr in % oder null. */
export function growthOf(tv, what, per) {
  if (!tv) return null;
  if (what === 'rev') return per === 'fq' ? num(tv.total_revenue_yoy_growth_fq) : num(tv.total_revenue_yoy_growth_ttm) ?? num(tv.total_revenue_yoy_growth_fy);
  return per === 'fq' ? num(tv.net_income_yoy_growth_fq) : epsGrowthPct(tv);
}
const sizeOf = (c) => { const v = mcapUsd(c); return v > 0 ? 0.7 + 1.3 * Math.max(0, Math.min(1, (Math.log10(v) - 8.5) / 4)) : 0.7; };

export function growthPoints(cands, st) {
  const pts = [], [lo, hi] = X[st.what];
  let miss = 0;
  for (const c of cands) {
    const g = growthOf(c.tv_data, st.what, st.per), p = num(c.tv_data?.perf_6m);
    if (g == null || p == null) { miss++; continue; }
    const s = smaTrendScore(c), pe = num(c.tv_data.pe_ttm);
    pts.push({ id: c.id, c, g, p, pe: pe > 0 ? pe : null, x: Math.max(lo, Math.min(hi, g)), y: Math.max(Y[0], Math.min(Y[1], p)), group: s?.status ?? 'none', sym: c.symbol, r: sizeOf(c),
      tip: `${c.symbol} · ${st.what === 'rev' ? 'Umsatz' : 'Gewinn'} ${sp(g)} gegen Vorjahr · Kurs 6M ${sp(p)}${pe > 0 ? ` · KGV ${pe.toFixed(0)}` : ''}` });
  }
  pts.miss = miss; pts.mx = median(pts.map((q) => q.x)); pts.my = median(pts.map((q) => q.y));
  return pts.sort((a, b) => b.r - a.r);
}
function domain(pts) {
  let x0 = -10, x1 = 30, y0 = -20, y1 = 30;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return { x0: Math.floor(x0 - 3), x1: Math.ceil(x1 + 3), y0: Math.floor(y0 - 4), y1: Math.ceil(y1 + 4) };
}
export function growthVisibleIds(cands, st) {
  const pts = growthPoints(cands, st);
  return [...new Set(zsVisible(pts, domain(pts), st.zs).map((p) => p.id))];
}
const tableFor = (st) => (prs) => {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => b.g - a.g).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">${st.what === 'rev' ? 'Umsatz' : 'Gewinn'}</span><span class="tm-th">Kurs 6M</span><span class="tm-th">KGV</span></div>
    <div class="dash-group" data-group="gro.map">${rows.map((p) => `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
        <span class="tm-cell ${tone(p.g)}">${sp(p.g)}</span><span class="tm-cell ${tone(p.p)}">${sp(p.p)}</span><span class="tm-cell">${p.pe == null ? '—' : p.pe.toFixed(0)}</span></button>`).join('')}</div></div>`;
};
export function growthMapHtml(cands, st) {
  const pts = growthPoints(cands, st), name = st.what === 'rev' ? 'Umsatz' : 'Gewinn';
  const seg = (attr, list, cur, label) => `<div class="dash-seg" role="group" aria-label="${label}">${list.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === cur ? ' is-active' : ''}" data-gro-${attr}="${k}" aria-pressed="${k === cur}">${l}</button>`).join('')}</div>`;
  const ctl = `<div class="md-ctl tm-ctl">${seg('what', WHAT, st.what, 'Kennzahl')}${seg('per', PER, st.per, 'Zeitraum')}</div>`;
  if (!pts.length) return `<div class="tm-wrap">${ctl}<p class="dash-empty">Keine Titel mit Wachstum und 6-Monats-Entwicklung.</p></div>`;
  const { mx, my } = pts, [lo, hi] = X[st.what];
  return `<div class="tm-wrap">${ctl}${zoomScatterHtml({
    key: 'gro', points: pts, full: domain(pts), st: st.zs, groups: GROUPS,
    zones: [{ x0: mx, x1: 1e4, y0: my, y1: 1e4, tone: '--pos' }, { x0: mx, x1: 1e4, y0: -1e4, y1: my, tone: '--accent' }, { x0: -1e4, x1: mx, y0: my, y1: 1e4, tone: '--warn' }, { x0: -1e4, x1: mx, y0: -1e4, y1: my, tone: '--neg' }],
    title: `${name}wachstum gegen Kurs 6M`, xLabel: `${name} gegen Vorjahr % (${st.per === 'fq' ? 'letztes Quartal' : '12 Monate'})`, yLabel: 'Kurs 6 Monate %', xShort: name, yShort: 'Kurs 6M',
    refs: [{ axis: 'x', v: mx }, { axis: 'y', v: my }],
    quads: [{ x: 'r', y: 't', text: 'Wachstum und Kurs stark', cls: 'sm-quad tm-quad--pos' }, { x: 'r', y: 'b', text: 'Wachstum stark, Kurs hinkt', cls: 'sm-quad tm-quad--mute' }, { x: 'l', y: 't', text: 'Kurs läuft voraus', cls: 'sm-quad tm-quad--mute' }, { x: 'l', y: 'b', text: 'beides schwach', cls: 'sm-quad tm-quad--neg' }],
    tableHtml: tableFor(st),
    note: `Linien = Median der gezeigten Titel (${name} ${sp(mx)}, Kurs ${sp(my)}) · ${st.what === 'profit' ? `${st.per === 'fq' ? 'Nettogewinn' : 'Gewinn je Aktie'}, nach einem Verlustjahr wenig aussagekräftig · ` : ''}Ausreißer am Rand (${lo}…+${hi} %) · Größe = Börsenwert${pts.miss ? ` · ${pts.miss} Titel ohne Daten fehlen` : ''}`,
  })}</div>`;
}
export function growthMapClick(e, st) {
  const w = e.target.closest('[data-gro-what]'), p = e.target.closest('[data-gro-per]');
  if (!w && !p) return false;
  if (w) st.what = w.dataset.groWhat; else st.per = p.dataset.groPer;
  st.zs.zoom = [];
  return true;
}
