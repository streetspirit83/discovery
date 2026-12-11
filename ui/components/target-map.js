/**
 * Kursziel-Map (seit 02.12.2026), Karte im Umschalter ganz oben in Monitor › Dynamik.
 *
 * Zwei „wohin könnte es gehen“-Werte gegen den aktuellen Kurs, als Potenzial in % (einheitenlos, jede Währung):
 *   x = Analysten-Konsensziel Ø (`tv_data.pt_average`, sonst Yahoo `yh_targets.mean` in Instrumentwährung)
 *   y = fairer Kurs (Reverse-DCF, `fairValue` wie Spalte „Fair“ der Trade-Ansicht)
 * Kurs = TV-Schluss (wie bei den übrigen Karten). Vier Bereiche um 0 / 0: beide Ziele drüber · nur Analysten ·
 * nur Fair · beide drunter. Farbe = Trendstatus aus dem SMA Trend Score (Legende filtert), Punktgröße = Börsenwert.
 * Achsen gekappt (x −50…+150 %, y −80…+200 %), Ausreisser am Rand. Titel ohne fairen Kurs (negativer FCF, ETFs)
 * fehlen, die Fußnote zählt sie. Zoom/Tippen/Legende aus components/zoom-scatter.js (Schlüssel `pt`).
 */

import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261126a';
import { smaTrendScore, TREND_STATUS } from '../lib/sma-trend-score.js?v=20261127b';
import { fairValue } from '../lib/tv-reverse-dcf.js?v=20260814o';
import { USD_PER } from '../lib/rankings-filter.js?v=20261126a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sp = (v) => (v == null || Number.isNaN(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}%`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const X_CLAMP = [-50, 150], Y_CLAMP = [-80, 200];
const GROUPS = [...Object.entries(TREND_STATUS).map(([k, g]) => ({ key: k, label: g.label, tone: g.tone })), { key: 'none', label: 'ohne Trend Score', tone: '--muted' }];
const num = (v) => (v != null && Number.isFinite(+v) && +v > 0 ? +v : null);

export function defaultPtState() { return { zs: { zoom: [], off: new Set() }, size: true }; }

const sizeOf = (c) => {
  const v = Number(c.tv_data?.market_cap) * (USD_PER[String(c.currency ?? 'USD').toUpperCase()] ?? 1);
  return v > 0 ? 0.7 + 1.3 * Math.max(0, Math.min(1, (Math.log10(v) - 8.5) / 4)) : 0.7;
};

/** Potenziale eines Titels in % zum TV-Schluss: { ana, fair, close, src } (Teile null, wenn nicht vorhanden). */
export function targetUpsides(c) {
  const tv = c?.tv_data;
  const close = num(tv?.close_1m ?? tv?.close);
  if (!close) return null;
  let pt = num(tv.pt_average), src = 'TV';
  if (!pt && num(c.yh_targets?.mean) && String(c.yh_targets.currency ?? '').toUpperCase() === String(c.currency ?? '').toUpperCase()) {
    pt = num(c.yh_targets.mean); src = 'Yahoo';
  }
  const f = fairValue(tv, { price: close });
  const fair = !f?.error && num(f?.fair_price) ? (f.fair_price / close - 1) * 100 : null;
  return { ana: pt ? (pt / close - 1) * 100 : null, fair, close, pt, fairPx: fair != null ? f.fair_price : null, src };
}

export function ptPoints(cands, st) {
  const pts = [];
  let miss = 0;
  for (const c of cands) {
    const u = targetUpsides(c);
    if (!u || u.ana == null || u.fair == null) { if (u && (u.ana != null || u.fair != null)) miss++; continue; }
    const s = smaTrendScore(c);
    pts.push({ id: c.id, c, u, x: Math.max(X_CLAMP[0], Math.min(X_CLAMP[1], u.ana)), y: Math.max(Y_CLAMP[0], Math.min(Y_CLAMP[1], u.fair)),
      group: s?.status ?? 'none', sym: c.symbol, r: st.size ? sizeOf(c) : null, score: s?.score ?? null,
      tip: `${c.symbol} · Analysten Ø ${sp(u.ana)} (${u.src}) · Fair ${sp(u.fair)} · Trend Score ${s ? s.score : '—'}` });
  }
  pts.miss = miss;
  return st.size ? pts.sort((a, b) => (b.r ?? 0) - (a.r ?? 0)) : pts;
}
function domain(pts) {
  let x0 = -10, x1 = 30, y0 = -20, y1 = 40;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return { x0: Math.floor(x0 - 3), x1: Math.ceil(x1 + 3), y0: Math.floor(y0 - 5), y1: Math.ceil(y1 + 5) };
}
export function ptVisibleIds(cands, st) {
  const pts = ptPoints(cands, st);
  return [...new Set(zsVisible(pts, domain(pts), st.zs).map((p) => p.id))];
}

function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => (b.u.ana + b.u.fair) - (a.u.ana + a.u.fair)).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">Ana Ø</span><span class="tm-th">Fair</span><span class="tm-th">Score</span></div>
    <div class="dash-group" data-group="pt.map">${rows.map((p) => {
      const st = TREND_STATUS[p.group];
      return `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
        <span class="tm-cell ${tone(p.u.ana)}">${sp(p.u.ana)}</span>
        <span class="tm-cell ${tone(p.u.fair)}">${sp(p.u.fair)}</span>
        <span class="tm-cell tm-score" style="--tm-c:var(${st?.tone ?? '--muted'})">${p.score ?? '—'}</span></button>`;
    }).join('')}</div></div>`;
}

export function ptMapHtml(cands, st) {
  const pts = ptPoints(cands, st);
  const ctl = `<div class="md-ctl tm-ctl"><button type="button" class="dash-seg__btn tm-tog${st.size ? ' is-active' : ''}" data-pt-size aria-pressed="${st.size}">Größe = Börsenwert</button></div>`;
  if (!pts.length) return `<div class="tm-wrap">${ctl}<p class="dash-empty">Keine Titel mit Analysten-Kursziel und fairem Kurs.</p></div>`;
  const map = zoomScatterHtml({
    key: 'pt', points: pts, full: domain(pts), st: st.zs, groups: GROUPS,
    zones: [
      { x0: 0, x1: 1e3, y0: 0, y1: 1e4, tone: '--pos' },
      { x0: 0, x1: 1e3, y0: -1e4, y1: 0, tone: '--warn' },
      { x0: -1e3, x1: 0, y0: 0, y1: 1e4, tone: '--accent' },
      { x0: -1e3, x1: 0, y0: -1e4, y1: 0, tone: '--neg' },
    ],
    title: 'Kursziel-Map', xLabel: 'Analysten-Kursziel Ø vs. Kurs %', yLabel: 'Fairer Kurs (DCF) vs. Kurs %', xShort: 'Ana', yShort: 'Fair',
    refs: [{ axis: 'x', v: 0 }, { axis: 'y', v: 0 }],
    quads: [
      { x: 'r', y: 't', text: 'beide Ziele drüber', cls: 'sm-quad tm-quad--pos' },
      { x: 'l', y: 't', text: 'nur Fair drüber', cls: 'sm-quad' },
      { x: 'r', y: 'b', text: 'nur Analysten drüber', cls: 'sm-quad' },
      { x: 'l', y: 'b', text: 'beide drunter', cls: 'sm-quad tm-quad--neg' },
    ],
    tableHtml,
    note: `Potenzial = Ziel ÷ TV-Schluss − 1 · Analysten Ø aus TradingView (sonst Yahoo) · Fair = Reverse-DCF wie Spalte „Fair“ · Ausreisser am Rand (x ${X_CLAMP[0]}…+${X_CLAMP[1]} %, y ${Y_CLAMP[0]}…+${Y_CLAMP[1]} %) · Farbe = Trendstatus, Legende filtert${pts.miss ? ` · ${pts.miss} Titel mit nur einem der beiden Ziele fehlen` : ''}`,
  });
  return `<div class="tm-wrap">${ctl}${map}</div>`;
}

export function ptMapClick(e, st) {
  if (e.target.closest('[data-pt-size]')) { st.size = !st.size; return true; }
  return false;
}
