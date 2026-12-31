/**
 * Markets › „Markt“, Quelle „Markt“ (seit 21.12.2026): Treemap über den ganzen Markt aus denselben Daten wie
 * „Markets (TV)“ (`lib/tv-market-data.js`, 14 Märkte, Hauptlistings). Die Quelle „Bestand“ bleibt market-dashboard.js.
 *
 * Drill-down: Sektoren → Industrie → Unternehmen; Länder → Sektor → Industrie → Unternehmen. Markt-Filter wie im TV-Reiter
 * (nur in der Sektor-Sicht). Kachelfläche = Börsenwert in USD gestaucht (√), Farbe = börsenwertgewichtete Performance im
 * Horizont 1T/1W/1M/3M (je Gruppe auf das 10.–90. Perzentil gekappt, wie im TV-Reiter). Unten die grössten Unternehmen des
 * Ausschnitts: im Bestand → Detail-Sheet, sonst ankreuzen und über das Prüffenster in die Inbox.
 */
import { icons } from '../lib/icons.js?v=20261103f';
import { loadD3 } from '../lib/d3-loader.js?v=20261116a';
import { TVM } from '../lib/tv-market-data.js?v=20261221g';
import { USD_PER } from '../lib/rankings-filter.js?v=20261231w';
import { MARKETS } from '../lib/tv-fields.js?v=20261123a';
import { normalizeExchange } from '../lib/exchange-map.js?v=20260701b';

export const TVM_HORIZONS = [
  { key: 'pd', label: '1T', cap: 4 },
  { key: 'pw', label: '1W', cap: 8 },
  { key: 'pm', label: '1M', cap: 15 },
  { key: 'pq', label: '3M', cap: 25 },
];
const VIEWS = {
  sector:  { label: 'Sektoren', levels: ['sector', 'industry', 'company'] },
  country: { label: 'Länder',   levels: ['country', 'sector', 'industry', 'company'] },
};
const TOP_COMPANIES = 40;
const LIST_N = 15;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const fmtPct = (v) => {
  if (v == null || Number.isNaN(Number(v))) return '–';
  const r = Math.round(Number(v) * 10) / 10;
  return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r).toFixed(1)}%`;
};
const tone = (v) => (v == null ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const fmtCap = (v) => (!v ? '' : v >= 1e12 ? `${(v / 1e12).toFixed(1)} Bio.` : v >= 1e9 ? `${(v / 1e9).toFixed(0)} Mrd.` : `${(v / 1e6).toFixed(0)} Mio.`);
function tileStyle(v, cap) {
  if (v == null) return 'background:var(--surface-3)';
  const pct = Math.round(Math.min(Math.abs(v) / cap, 1) * 50 + 6);
  return `background:color-mix(in srgb, var(${v >= 0 ? '--pos' : '--neg'}) ${pct}%, var(--surface-2))`;
}

/** Scanner-Zeilen aller Märkte → Titel mit Dimensionen und Börsenwert in USD. */
export function itemsOf(data) {
  const out = [];
  for (const m of MARKETS) {
    for (const r of data?.markets?.[m.slug]?.rows ?? []) {
      const d = r.d ?? [];
      const rate = USD_PER[String(d[TVM.ccy] ?? 'USD').toUpperCase()] ?? null;
      const usd = rate && d[TVM.mcap] > 0 ? d[TVM.mcap] * rate : 0;
      const colon = r.s.indexOf(':');
      out.push({ s: r.s, symbol: r.s.slice(colon + 1), exchange: normalizeExchange(r.s.slice(0, colon)),
        name: d[TVM.name] || r.s, sector: d[TVM.sector] || 'Ohne Sektor', industry: d[TVM.industry] || 'Ohne Industrie',
        country: m.label, slug: m.slug, usd, d });
    }
  }
  return out;
}

/** Börsenwertgewichteter Mittelwert, ab 5 Werten auf das 10.–90. Perzentil gekappt. */
export function capWeighted(items, idx) {
  const vals = items.map((x) => x.d[idx]).filter((v) => v != null).sort((a, b) => a - b);
  const q = (p) => vals[Math.min(vals.length - 1, Math.max(0, Math.round(p * (vals.length - 1))))];
  const lo = vals.length >= 5 ? q(0.1) : -Infinity, hi = vals.length >= 5 ? q(0.9) : Infinity;
  let sw = 0, sp = 0;
  for (const x of items) {
    const v = x.d[idx];
    if (v == null || !(x.usd > 0)) continue;
    sw += x.usd; sp += Math.min(hi, Math.max(lo, v)) * x.usd;
  }
  return sw > 0 ? sp / sw : null;
}

export function createTvMarketMap({ loadData, getCached, findCandidate } = {}) {
  const st = { open: false, view: 'sector', path: [], h: 'pd', filter: '', sel: new Set(), state: 'idle', err: null, items: null };
  const horizon = () => TVM_HORIZONS.find((h) => h.key === st.h) ?? TVM_HORIZONS[0];
  const levels = () => VIEWS[st.view].levels;
  const ensureItems = () => { if (!st.items && getCached?.()) st.items = itemsOf(getCached()); return st.items; };

  function scoped() {
    let list = ensureItems() ?? [];
    if (st.view === 'sector' && st.filter) list = list.filter((x) => x.slug === st.filter);
    const lv = levels();
    return list.filter((x) => st.path.every((v, i) => x[lv[i]] === v));
  }
  const atCompany = () => levels()[st.path.length] === 'company';

  function tiles() {
    const sc = scoped();
    const idx = TVM[st.h];
    if (atCompany()) {
      return sc.filter((x) => x.usd > 0).sort((a, b) => b.usd - a.usd).slice(0, TOP_COMPANIES)
        .map((x) => ({ key: x.s, name: x.symbol, tag: x.name, n: 1, usd: x.usd, v: x.d[idx], x }));
    }
    const dim = levels()[st.path.length];
    const groups = new Map();
    for (const x of sc) (groups.get(x[dim]) ?? groups.set(x[dim], []).get(x[dim])).push(x);
    return [...groups].map(([name, list]) => ({ key: name, name, n: list.length, usd: list.reduce((s, x) => s + x.usd, 0), v: capWeighted(list, idx) }))
      .filter((t) => t.usd > 0).sort((a, b) => b.usd - a.usd);
  }

  async function ensure(onDone) {
    if (ensureItems() || st.state === 'loading' || st.state === 'error') return;
    if (!loadData) { st.state = 'error'; st.err = 'Keine Backend-Verbindung'; onDone?.(); return; }
    st.state = 'loading';
    onDone?.();
    try { st.items = itemsOf(await loadData()); st.state = 'done'; }
    catch (e) { st.state = 'error'; st.err = e.message; }
    onDone?.();
  }

  const seg = (attr, items, cur) => `<div class="dash-seg">${items
    .map(([k, l]) => `<button type="button" class="dash-seg__btn${k === cur ? ' is-active' : ''}" data-tm-${attr}="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
  const crumbs = () => `<div class="md-bcrow"><nav class="md-bc" aria-label="Ausschnitt">${['Alle', ...st.path]
    .map((n, i) => `${i ? `<span class="md-bc__sep">${icons.chevronRight}</span>` : ''}<button type="button" class="md-bc__btn${i === st.path.length ? ' is-current' : ''}" data-tm-bc="${i}">${esc(n)}</button>`).join('')}</nav></div>`;

  function listHtml(sc) {
    const idx = TVM[st.h];
    const rows = sc.filter((x) => x.usd > 0).sort((a, b) => b.usd - a.usd).slice(0, LIST_N);
    if (!rows.length) return '';
    const row = (x) => {
      const c = findCandidate?.(x.symbol, x.exchange);
      const lead = c ? `<span class="tm-own" title="Im Bestand">${icons.eye ?? '●'}</span>`
        : `<input type="checkbox" class="tm-chk" data-tm-sel="${esc(x.s)}"${st.sel.has(x.s) ? ' checked' : ''} aria-label="${esc(x.name)} auswählen">`;
      return `<div class="tm-row">${lead}
        <button type="button" class="tm-row__main" ${c ? `data-id="${esc(c.id)}"` : `data-tm-sel="${esc(x.s)}"`}>
          <span class="dash-sym">${esc(x.symbol)}</span><span class="tm-row__name">${esc(x.name)}</span></button>
        <span class="tm-row__meta">${esc(x.country)} · ${esc(fmtCap(x.usd))} $</span>
        <span class="dash-num ${tone(x.d[idx])}">${fmtPct(x.d[idx])}</span></div>`;
    };
    const bar = st.sel.size ? `<div class="tm-selbar"><span>${st.sel.size} ausgewählt</span>
      <button type="button" class="btn btn-sm btn-secondary" data-tm-clear>Aufheben</button>
      <button type="button" class="btn btn-sm btn-primary" data-tm-import>Prüfen &amp; in die Inbox</button></div>` : '';
    // Zugeklappt (27.12.2026, David); die Leiste mit der Auswahl bleibt sichtbar, weil auch Kacheln auswählen.
    return `<details class="dash-card mk-fold" data-mk-fold="tm"${st.open ? ' open' : ''}><summary class="dash-card__head"><span class="dash-card__icon">${icons.search}</span>
      <h3>Größte Unternehmen · ${esc(st.path.at(-1) ?? 'Alle')}</h3>${icons.chevronDown}</summary>
      <div class="dash-card__body">${rows.map(row).join('')}</div></details>${bar}`;
  }

  function topHtml() {
    if (!ensureItems()) {
      if (st.state === 'error') return `<p class="md-note">Marktdaten nicht abrufbar: ${esc(st.err)}</p>`;
      return '<p class="md-note"><span class="ls-loading"></span> Lade Marktdaten (14 Märkte) …</p>';
    }
    const sc = scoped();
    const filterSel = st.view === 'sector' ? `<label class="md-ctl__label tm-filter">Markt
      <select data-tm-filter>${[['', 'Alle Märkte'], ...MARKETS.map((m) => [m.slug, m.label])].map(([k, l]) => `<option value="${esc(k)}"${k === st.filter ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : '';
    const all = capWeighted(sc, TVM[st.h]);
    return `
      <div class="md-ctl">${seg('view', Object.entries(VIEWS).map(([k, v]) => [k, v.label]), st.view)}${seg('h', TVM_HORIZONS.map((h) => [h.key, h.label]), st.h)}</div>
      <div class="md-kpis"><span><b>${sc.length.toLocaleString('de-DE')}</b> Titel</span>
        <span class="md-kpis__med">${esc(horizon().label)} gewichtet <b class="${tone(all)}">${fmtPct(all)}</b></span>${filterSel}</div>
      <div class="md-tmbox">${crumbs()}<div class="md-tm" id="tm-map" role="group" aria-label="Treemap Markt"></div></div>
      <p class="md-note">Fläche = Börsenwert in USD (gestaucht) · Farbe = börsenwertgewichtete Performance ${esc(horizon().label)}${atCompany() ? ` · die ${TOP_COMPANIES} grössten Unternehmen` : ''} · TradingView-Scanner, 14 Märkte, Hauptlistings</p>
      ${listHtml(sc)}`;
  }

  function tileHtml(t, box) {
    const w = box ? box.x1 - box.x0 : 0, h = box ? box.y1 - box.y0 : 0;
    const pos = box ? `left:${box.x0}px;top:${box.y0}px;width:${w}px;height:${h}px;` : '';
    const showName = !box || (w > 40 && h > 20), showVal = !box || (w > 44 && h > 40), showTag = t.tag && (!box || (w > 80 && h > 62));
    const own = t.x ? findCandidate?.(t.x.symbol, t.x.exchange) : null;
    const target = t.x ? (own ? `data-id="${esc(own.id)}"` : `data-tm-sel="${esc(t.x.s)}"`) : `data-tm-tile="${esc(t.name)}"`;
    const tip = `${t.tag ?? t.name}${t.x ? ` (${t.x.country})` : ` · ${t.n} Titel`} · ${horizon().label} ${fmtPct(t.v)} · ${fmtCap(t.usd)} $${t.x && !own ? ' · antippen = auswählen' : ''}`;
    const sel = t.x && st.sel.has(t.x.s) ? ' is-sel' : '';
    return `<button type="button" class="md-tile${sel}" ${target} style="${pos}${tileStyle(t.v, horizon().cap)}" title="${esc(tip)}" aria-label="${esc(tip)}">
      ${showName ? `<span class="md-tile__name">${esc(t.name)}</span>` : ''}
      ${showVal ? `<span class="md-tile__val">${fmtPct(t.v)}${t.x ? '' : `<span class="md-tile__n">${t.n}</span>`}</span>` : ''}
      ${showTag ? `<span class="md-tile__tag">${esc(t.tag)}</span>` : ''}</button>`;
  }

  async function draw(root) {
    const el = root.querySelector('#tm-map');
    if (!el) return;
    const ts = tiles();
    if (!ts.length) { el.innerHTML = '<p class="dash-empty">Keine Titel im Ausschnitt.</p>'; el.classList.add('md-tm--grid'); return; }
    const d3 = await loadD3();
    if (!el.isConnected) return;
    const W = el.clientWidth;
    if (!d3 || !W) { el.classList.add('md-tm--grid'); el.innerHTML = ts.map((t) => tileHtml(t, null)).join(''); return; }
    el.classList.remove('md-tm--grid');
    const fs = el.closest('.is-fs');
    const H = fs ? Math.max(320, Math.round(window.innerHeight - el.getBoundingClientRect().top + fs.getBoundingClientRect().top - fs.scrollTop - 24)) : W < 420 ? 300 : 380;
    el.style.height = `${H}px`;
    const hh = d3.hierarchy({ children: ts.map((t) => ({ t })) }).sum((d) => (d.t ? Math.sqrt(d.t.usd) : 0)).sort((a, b) => b.value - a.value);
    d3.treemap().size([W, H]).paddingInner(2).round(true)(hh);
    el.innerHTML = hh.leaves().map((n) => tileHtml(n.data.t, n)).join('');
  }

  /** @returns {null | {changed:true} | {import: Array<{symbol, exchange, name}>}} */
  function handleClick(e) {
    const t = e.target.closest('[data-tm-view],[data-tm-h],[data-tm-bc],[data-tm-tile],[data-tm-sel],[data-tm-clear],[data-tm-import]');
    if (!t) return null;
    const d = t.dataset;
    if (d.tmImport != null) {
      const items = ensureItems().filter((x) => st.sel.has(x.s)).map((x) => ({ symbol: x.symbol, exchange: x.exchange, name: x.name }));
      return items.length ? { import: items } : null;
    }
    if (d.tmClear != null) { st.sel.clear(); return { changed: true }; }
    if (d.tmSel != null) { if (st.sel.has(d.tmSel)) st.sel.delete(d.tmSel); else st.sel.add(d.tmSel); return { changed: true }; }
    if (d.tmView) { if (d.tmView === st.view) return null; st.view = d.tmView; st.path = []; }
    else if (d.tmH) { if (d.tmH === st.h) return null; st.h = d.tmH; }
    else if (d.tmBc != null) st.path = st.path.slice(0, Number(d.tmBc));
    else if (d.tmTile != null && !atCompany()) st.path = [...st.path, d.tmTile];
    return { changed: true };
  }
  function handleChange(e) {
    const s = e.target.closest('[data-tm-filter]');
    if (!s) return false;
    st.filter = s.value; st.path = [];
    return true;
  }
  const clearSel = () => st.sel.clear();

  return { st, ensure, topHtml, draw, handleClick, handleChange, clearSel };
}
