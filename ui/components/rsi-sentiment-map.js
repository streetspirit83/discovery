/**
 * RSI · Sentiment Matrix (seit 01.12.2026), Monitor › Dynamik ganz oben.
 *
 * Dieselbe Logik wie die „RSI · Sentiment Matrix“ im Portfolio der Merkliste (pfScatterMatrix), hier für alle Titel
 * des Ausschnitts (gefiltert oder ganzer Bucket): x = Sentiment −1…+1 (Bearish … Bullish), y = RSI 0–100, Linien
 * bei RSI 30/70 und Sentiment 0, Bereiche Überkauft (RSI ≥ 70, Sentiment < 0) · Stark & Heiß (≥ 70, ≥ 0) ·
 * Schwach (≤ 30, < 0) · Kaufzone (≤ 30, ≥ 0).
 *
 * Sentiment = Formel der Merkliste (`Calc.sentiment`), aus den TV-Daten gerechnet: Mittel aus sechs Teilwerten je
 * −1…+1 – Tagesveränderung / 5 % (LS, sonst TV) · Abstand zur SMA20 / 10 % · SMA50 / 15 % · SMA200 / 25 % ·
 * MACD-Histogramm / 1,0 · Volumen gegen Ø 10 Tage − 1. Fehlende Teilwerte zählen wie dort als 0.
 * Farbe wie dort nach der Performance: Merkliste = P/L der Position, hier 1M-Performance (★-Titel mit P/L zum
 * Einstand); die Legende filtert. Zoom/Tippen/Legende aus components/zoom-scatter.js, Zustand hält der Aufrufer.
 */

import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261126a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sp = (v, d = 2) => (v == null || Number.isNaN(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')}`);
const clamp = (v) => Math.max(-1, Math.min(1, v));
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const GROUPS = [
  { key: 'up', label: 'Perf. positiv', tone: '--pos' },
  { key: 'down', label: 'Perf. negativ', tone: '--neg' },
  { key: 'none', label: 'ohne Perf.', tone: '--muted' },
];
const FULL = { x0: -1, x1: 1, y0: 0, y1: 100 };

export function defaultRsmState() { return { zs: { zoom: [], off: new Set() } }; }

/** Sentiment −1…+1 nach der Formel der Merkliste, aus `tv_data` (und dem LS-Tagesstand). */
export function sentimentScore(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const close = num(tv.close);
  const delta = (ma) => (close != null && num(ma) ? (close / Number(ma) - 1) * 100 : null);
  const day = num(c.ls_quote?.change_pct) ?? num(tv.change_1d);
  const d20 = delta(tv.sma20), d50 = delta(tv.sma50), d200 = delta(tv.sma200);
  const hist = num(tv.macd) != null && num(tv.macd_signal) != null ? Number(tv.macd) - Number(tv.macd_signal) : null;
  const vol = num(tv.volume) != null && num(tv.avg_vol_10d) ? Number(tv.volume) / Number(tv.avg_vol_10d) - 1 : null;
  const parts = [day == null ? null : day / 5, d20 == null ? null : d20 / 10, d50 == null ? null : d50 / 15,
    d200 == null ? null : d200 / 25, hist, vol];
  if (parts.filter((v) => v != null).length < 3) return null;      // zu wenig Daten → kein Punkt
  return +clamp(parts.reduce((s, v) => s + clamp(v ?? 0), 0) / 6).toFixed(2);
}

const perfOf = (c) => {
  const px = num(c.ls_quote?.price);
  if (c.mk_entry != null && px != null && c.mk_entry > 0) return { v: (px / c.mk_entry - 1) * 100, lbl: 'P/L' };
  const p = num(c.tv_data?.perf_1m);
  return p == null ? null : { v: p, lbl: '1M' };
};
const zoneOf = (s, r) => (r >= 70 ? (s >= 0 ? 'Stark & Heiß' : 'Überkauft') : r <= 30 ? (s >= 0 ? 'Kaufzone' : 'Schwach') : '');

export function rsmPoints(cands) {
  const pts = [];
  for (const c of cands) {
    const rsi = num(c.tv_data?.rsi), s = sentimentScore(c);
    if (rsi == null || s == null) continue;
    const pf = perfOf(c);
    pts.push({ id: c.id, c, s, rsi, pf, x: s, y: Math.max(0, Math.min(100, rsi)), sym: c.symbol,
      group: pf == null ? 'none' : pf.v >= 0 ? 'up' : 'down',
      tip: `${c.symbol} · Sentiment ${sp(s)} · RSI ${rsi.toFixed(0)}${pf ? ` · ${pf.lbl} ${sp(pf.v, 1)} %` : ''}${zoneOf(s, rsi) ? ` · ${zoneOf(s, rsi)}` : ''}` });
  }
  return pts;
}
export function rsmVisibleIds(cands, st) {
  return [...new Set(zsVisible(rsmPoints(cands), FULL, st.zs).map((p) => p.id))];
}

function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => b.rsi - a.rsi).slice(0, 60);
  return `<div class="tm-scan">
    <div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">Sent.</span><span class="tm-th">RSI</span><span class="tm-th">Perf.</span></div>
    <div class="dash-group" data-group="rsm.map">${rows.map((p) => `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(zoneOf(p.s, p.rsi) || (p.c.name ?? p.c.exchange ?? ''))}</span></span>
        <span class="tm-cell ${p.s > 0 ? 'pos' : p.s < 0 ? 'neg' : ''}">${sp(p.s)}</span>
        <span class="tm-cell ${p.rsi >= 70 ? 'neg' : p.rsi <= 30 ? 'pos' : ''}">${p.rsi.toFixed(0)}</span>
        <span class="tm-cell ${p.pf?.v > 0 ? 'pos' : p.pf?.v < 0 ? 'neg' : ''}">${p.pf ? `${sp(p.pf.v, 1)}%` : '—'}</span></button>`).join('')}</div></div>`;
}

export function rsmMapHtml(cands, st) {
  const pts = rsmPoints(cands);
  if (!pts.length) return '';
  const map = zoomScatterHtml({
    key: 'rsm', points: pts, full: FULL, st: st.zs, groups: GROUPS,
    zones: [
      { x0: -1, x1: 0, y0: 70, y1: 100, tone: '--neg' },
      { x0: 0, x1: 1, y0: 70, y1: 100, tone: '--pos' },
      { x0: -1, x1: 0, y0: 0, y1: 30, tone: '--muted' },
      { x0: 0, x1: 1, y0: 0, y1: 30, tone: '--accent' },
    ],
    title: 'RSI · Sentiment Matrix', xLabel: 'Sentiment (Bearish … Bullish)', yLabel: 'RSI (14, Tag)', xShort: 'Sent.', yShort: 'RSI',
    refs: [{ axis: 'x', v: 0 }, { axis: 'y', v: 70, cls: 'zs-grid', label: '70' }, { axis: 'y', v: 30, cls: 'zs-grid', label: '30' }],
    quads: [
      { x: 'l', y: 't', text: 'Überkauft', cls: 'sm-quad' },
      { x: 'r', y: 't', text: 'Stark & Heiß', cls: 'sm-quad tm-quad--pos' },
      { x: 'l', y: 'b', text: 'Schwach', cls: 'sm-quad tm-quad--neg' },
      { x: 'r', y: 'b', text: 'Kaufzone', cls: 'sm-quad' },
    ],
    tableHtml,
    note: 'Wie im Merkliste-Portfolio: Sentiment = Ø aus Tagesveränderung, Abstand zu SMA20/50/200, MACD-Histogramm und Volumen gegen Ø 10 Tage (je −1…+1) · Linien bei RSI 30/70 · Farbe = 1M-Performance (★-Titel: P/L zum Einstand), Legende filtert · Ausschnitt filtert alle Grafiken darunter',
  });
  return `<div class="tm-wrap">${map}</div>`;
}
