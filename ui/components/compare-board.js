/**
 * Vergleich (seit 13.12.2026) – 2 bis 10 markierte Titel auf einen Blick, geöffnet über die Waage in der Bulk-Leiste.
 *
 * Eine Seite, drei Blöcke untereinander:
 *   1. Treemap  – Sub-Sektor → Titel, Fläche = Börsenwert (gestaucht √ oder linear), Farbe = Titelfarbe.
 *      Darunter aufklappbar „Unternehmen“: voller Name + erster Satz des Firmenprofils, nach Sub-Sektor gruppiert.
 *   2. Kursverlauf – alle Titel auf 100 zum Start, 1M · 3M · 6M, Fadenkreuz mit den Werten je Tag.
 *   3. Bewertung – Hantel Fair% · PTØ% (Kurs = 0), daneben KGV und RSI; sortierbar.
 * Jeder Titel hat in allen drei Blöcken dieselbe Farbe (`--series-1…10`). Die Legende oben blendet Titel aus.
 * Symbole öffnen das Detail-Sheet, das Modal kehrt danach zurück. Logik in `lib/compare-data.js`.
 * Das ältere Vergleichs-Modal (Matrix · Chance/Risiko · Performance · 10T) öffnet der Knopf im Kopf.
 */

import { icons } from '../lib/icons.js?v=20261204b';
import { loadD3 } from '../lib/d3-loader.js?v=20261116a';
import {
  COMPARE_MAX, seriesColor, treemapGroups, pickSeries, RANGES, rangeStart, rebase,
  rsiBand, peOf, dumbbellDomain, storedSeries, seriesFresh, firstSentence,
} from '../lib/compare-data.js?v=20261213d';
import { fetchLsHistory, cachedLsHistory } from '../lib/ls-history.js?v=20261213a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const NF1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const NF0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—'
  : `${v > 0 ? '+' : v < 0 ? '−' : ''}${(d ? NF1 : NF0).format(Math.abs(v))}%`);
const cls = (v) => (v == null ? 'muted' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const capTxt = (v) => (v == null ? '' : v >= 1e12 ? `${NF1.format(v / 1e12)} Bio.` : v >= 1e9 ? `${NF0.format(v / 1e9)} Mrd.` : `${NF0.format(v / 1e6)} Mio.`);
const ddmm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

/**
 * @param {object[]} candidates  2–10 Titel
 * @param {{ pctOf:(c)=>({pt:?number,fair:?number}), auth?:{backendUrl,secret}|null,
 *           onOpenDetail?:(c,ctrl)=>void, onOpenMatrix?:()=>void }} opts
 */
export function openCompareBoard(candidates, { pctOf, auth = null, onOpenDetail, onOpenMatrix } = {}) {
  if (document.getElementById('cb-overlay')) return;
  const items = (candidates ?? []).filter(Boolean).slice(0, COMPARE_MAX).map((c, i) => ({ c, i, ...(pctOf?.(c) ?? {}) }));
  if (items.length < 2) return;

  const S = { off: new Set(), sqrt: true, range: '3M', sort: 'pt', dir: -1, loading: 0, loaded: 0 };
  const vis = () => items.filter((it) => !S.off.has(it.i));

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'cb-overlay';
  overlay.innerHTML = `
    <div class="modal cb-modal" role="dialog" aria-modal="true" aria-label="Titel vergleichen">
      <div class="modal-header">
        <h2>${icons.scale} Vergleich <span class="cmp-count">${items.length}</span></h2>
        <div class="modal-header-actions">
          ${onOpenMatrix ? `<button class="icon-btn" id="cb-matrix" title="Kennzahlen-Matrix (Tabellen-Vergleich)" aria-label="Kennzahlen-Matrix">${icons.barChart2}</button>` : ''}
          <button class="icon-btn" id="cb-close" aria-label="Schließen">${icons.xMark}</button>
        </div>
      </div>
      <div class="modal-body cb-body">
        <div class="cb-legend" id="cb-legend"></div>
        <section class="cb-sec cb-sec--tree">
          <div class="cb-sec-head"><h3>Sub-Sektoren &amp; Größe</h3>
            <div class="cb-seg" role="group" aria-label="Flächen">
              <button data-sqrt="1" title="Börsenwert gestaucht (Wurzel), kleine Titel bleiben sichtbar">gestaucht</button>
              <button data-sqrt="0" title="Börsenwert linear">linear</button>
            </div></div>
          <div class="cb-tree" id="cb-tree"></div>
          <details class="cb-prof" id="cb-prof"><summary>Unternehmen <span class="cb-unit" id="cb-prof-n"></span></summary>
            <div class="cb-prof-list" id="cb-prof-list"></div></details>
        </section>
        <section class="cb-sec">
          <div class="cb-sec-head"><h3>Kursverlauf <span class="cb-unit">Start = 100</span></h3>
            <div class="cb-seg" role="group" aria-label="Zeitraum">
              ${RANGES.map((r) => `<button data-range="${r.key}">${r.key}</button>`).join('')}
            </div></div>
          <div class="cb-readout" id="cb-readout"></div>
          <div class="cb-chart" id="cb-chart"></div>
          <p class="cb-note" id="cb-chart-note"></p>
        </section>
        <section class="cb-sec">
          <div class="cb-sec-head"><h3>Bewertung</h3>
            <span class="cb-key"><i class="cb-mk cb-mk--fair"></i>Fair <i class="cb-mk cb-mk--pt"></i>Analysten Ø · Kurs = 0</span></div>
          <div class="cb-val" id="cb-val"></div>
        </section>
      </div>
    </div>`;

  const $ = (sel) => overlay.querySelector(sel);
  const ctrl = {
    hide: () => { overlay.style.display = 'none'; },
    show: () => { overlay.style.display = ''; drawAll(); },
    close: () => close(),
  };
  const openDetail = (idx) => { const it = items.find((x) => x.i === +idx); if (it && onOpenDetail) onOpenDetail(it.c, ctrl); };

  /* ── Legende ──────────────────────────────────────────────────────────── */
  function drawLegend() {
    $('#cb-legend').innerHTML = items.map((it) => `
      <button class="cb-chip${S.off.has(it.i) ? ' is-off' : ''}" data-tog="${it.i}" style="--cb-c:${seriesColor(it.i)}"
        title="${esc(it.c.name ?? it.c.symbol)} · tippen = ein-/ausblenden">
        <i></i>${esc(it.c.symbol)}</button>`).join('');
    overlay.querySelectorAll('[data-sqrt]').forEach((b) => b.classList.toggle('is-on', (b.dataset.sqrt === '1') === S.sqrt));
    overlay.querySelectorAll('[data-range]').forEach((b) => b.classList.toggle('is-on', b.dataset.range === S.range));
  }

  /* ── 1. Treemap ───────────────────────────────────────────────────────── */
  async function drawTree() {
    const el = $('#cb-tree');
    const list = vis();
    if (!list.length) { el.innerHTML = '<p class="cb-note">Alle Titel ausgeblendet.</p>'; return; }
    const groups = treemapGroups(list, { sqrt: S.sqrt });
    const W = Math.max(260, el.clientWidth || 600);
    const fs = el.closest('.is-fs');      // Vollbild (lib/fullscreen.js): Höhe bis zum Bildschirmrand
    const H = fs ? Math.max(300, Math.round(window.innerHeight - el.getBoundingClientRect().top - 24))
      : Math.round(Math.min(360, Math.max(250, W * 0.55)));
    const d3 = await loadD3();
    if (!d3) {   // Ohne d3: einfache Gruppenliste
      el.style.height = '';
      el.innerHTML = groups.map((g) => `<div class="cb-tg-flat"><b>${esc(g.sub)}</b> ${g.items.map((x) =>
        `<button class="cb-tile-flat" data-open="${x.i}" style="--cb-c:${seriesColor(x.i)}">${esc(x.c.symbol)}</button>`).join('')}</div>`).join('');
      return;
    }
    const root = d3.hierarchy({ children: groups.map((g) => ({ g, children: g.items.map((x) => ({ x })) })) })
      .sum((d) => (d.x ? d.x.size : 0)).sort((a, b) => b.value - a.value);
    d3.treemap().size([W, H]).paddingOuter(2).paddingTop(17).paddingInner(2).round(true)(root);
    el.style.height = `${H}px`;
    const box = (n) => `left:${n.x0}px;top:${n.y0}px;width:${n.x1 - n.x0}px;height:${n.y1 - n.y0}px`;
    const groupsHtml = (root.children ?? []).map((n) => `
      <div class="cb-tg" style="${box(n)}" title="${esc(n.data.g.sub)}${n.data.g.sector ? ` · ${esc(n.data.g.sector)}` : ''}">
        <span class="cb-tg-lbl">${esc(n.data.g.sub)}</span></div>`).join('');
    const tilesHtml = root.leaves().map((n) => {
      const x = n.data.x, w = n.x1 - n.x0, h = n.y1 - n.y0;
      const big = w > 54 && h > 34;
      return `<button class="cb-tile" data-open="${x.i}" style="${box(n)};--cb-c:${seriesColor(x.i)}"
          title="${esc(x.c.name ?? x.c.symbol)} · ${esc(n.parent.data.g.sub)} · Börsenwert ${x.cap ? `≈ ${capTxt(x.cap)} USD` : 'unbekannt'}">
          ${w > 26 && h > 16 ? `<b>${esc(x.c.symbol)}</b>` : ''}${big ? `<small>${x.cap ? capTxt(x.cap) : 'n. a.'}</small>` : ''}</button>`;
    }).join('');
    el.innerHTML = groupsHtml + tilesHtml;
  }

  /* ── 1b. Unternehmen (aufklappbar, nach Sub-Sektor wie die Treemap) ──── */
  function drawProfiles() {
    const list = vis();
    $('#cb-prof-n').textContent = `· ${list.length}`;
    if (!list.length) { $('#cb-prof-list').innerHTML = '<p class="cb-note">Alle Titel ausgeblendet.</p>'; return; }
    const groups = treemapGroups(list, { sqrt: true });
    $('#cb-prof-list').innerHTML = groups.map((g) => `
      <div class="cb-pg"><div class="cb-pg-head">${esc(g.sub)}${g.sector ? ` <span>· ${esc(g.sector)}</span>` : ''}</div>
        ${[...g.items].sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0)).map((x) => {
          const sent = firstSentence(x.c.company_profile?.description);
          return `<div class="cb-pi" style="--cb-c:${seriesColor(x.i)}">
            <button class="cb-vsym" data-open="${x.i}" title="Detail öffnen"><i></i><b>${esc(x.c.symbol)}</b></button>
            <div class="cb-pi-txt"><b>${esc(x.c.name ?? x.c.symbol)}</b>
              <span${sent ? '' : ' class="muted"'}>${sent ? esc(sent) : 'Kein Firmenprofil gespeichert – es wird beim Öffnen des Detail-Sheets geladen.'}</span></div>
          </div>`;
        }).join('')}
      </div>`).join('');
  }

  /* ── 2. Kursverlauf ───────────────────────────────────────────────────── */
  let chartModel = null;
  function drawChart() {
    const el = $('#cb-chart');
    const months = RANGES.find((r) => r.key === S.range)?.months ?? 3;
    const src = vis().map((it) => ({ it, s: pickSeries(it.c, cachedLsHistory(it.c)) }));
    const start = rangeStart(src.map((x) => x.s), months);
    const lines = src.map((x) => ({ ...x, pts: start ? rebase(x.s, start) : [] })).filter((x) => x.pts.length);
    const missing = src.filter((x) => !lines.find((l) => l.it === x.it)).map((x) => x.it.c.symbol);
    const stale = lines.filter((l) => l.s?.stale).map((l) => `${l.it.c.symbol} (Stand ${ddmm(l.s.t[l.s.t.length - 1])})`);
    const srcs = [...new Set(lines.map((l) => l.s.src))];
    $('#cb-chart-note').innerHTML = [
      S.loading ? `<span class="ls-loading"></span> Lade LS-Historie ${S.loaded}/${S.loading} …` : '',
      missing.length ? `Ohne Kursdaten: ${esc(missing.join(', '))}` : '',
      stale.length ? `Ältere Daten: ${esc(stale.join(', '))}` : '',
      srcs.length ? `Quelle: ${esc(srcs.join(', '))} · indexiert, daher währungsneutral` : '',
    ].filter(Boolean).join(' · ');
    if (!lines.length) { el.innerHTML = '<div class="cb-empty">Keine Kursreihen vorhanden.</div>'; $('#cb-readout').innerHTML = ''; chartModel = null; return; }

    const W = Math.max(280, el.clientWidth || 600), H = 230, padL = 34, padR = 78, padT = 8, padB = 20;
    const t0 = Date.parse(`${start}T00:00:00Z`);
    const t1 = Math.max(...lines.map((l) => Date.parse(`${l.pts[l.pts.length - 1].t}T00:00:00Z`)));
    let lo = Math.min(...lines.flatMap((l) => l.pts.map((p) => p.v)));
    let hi = Math.max(...lines.flatMap((l) => l.pts.map((p) => p.v)));
    const pad = Math.max(2, (hi - lo) * 0.06); lo -= pad; hi += pad;
    const X = (t) => padL + ((Date.parse(`${t}T00:00:00Z`) - t0) / Math.max(1, t1 - t0)) * (W - padL - padR);
    const Y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
    const step = [5, 10, 20, 25, 50, 100].find((s) => (hi - lo) / s <= 6) ?? 200;
    const ticks = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    const dates = [...new Set(lines.flatMap((l) => l.pts.map((p) => p.t)))].sort();
    const xTicks = [0, 0.33, 0.66, 1].map((f) => dates[Math.min(dates.length - 1, Math.round(f * (dates.length - 1)))]);

    // Endlabels ohne Überlappung (mind. 13 px Abstand).
    const ends = lines.map((l) => ({ l, y: Y(l.pts[l.pts.length - 1].v), v: l.pts[l.pts.length - 1].v - 100 }))
      .sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 13) ends[k].y = ends[k - 1].y + 13;
    const over = ends.length ? ends[ends.length - 1].y - (H - padB) : 0;
    if (over > 0) ends.forEach((e) => { e.y -= over; });

    el.innerHTML = `<svg class="cb-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kursverlauf, Start = 100">
      ${ticks.map((v) => `<line class="cb-grid${v === 100 ? ' cb-grid--base' : ''}" x1="${padL}" x2="${W - padR}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/>
        <text class="cb-ax" x="${padL - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}
      ${xTicks.map((d, k) => `<text class="cb-ax" x="${X(d).toFixed(1)}" y="${H - 5}" text-anchor="${k === 0 ? 'start' : k === 3 ? 'end' : 'middle'}">${ddmm(d)}</text>`).join('')}
      ${lines.map((l) => `<path class="cb-line" style="stroke:${seriesColor(l.it.i)}" d="${l.pts.map((p, k) => `${k ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('')}"/>`).join('')}
      ${ends.map((e) => `<text class="cb-end" x="${W - padR + 6}" y="${(e.y + 4).toFixed(1)}" style="fill:${seriesColor(e.l.it.i)}">${esc(e.l.it.c.symbol)} <tspan class="${cls(e.v)}">${pct(e.v, 0)}</tspan></text>`).join('')}
      <line class="cb-cross" id="cb-cross" x1="0" x2="0" y1="${padT}" y2="${H - padB}" style="display:none"/>
      <rect class="cb-hit" x="${padL}" y="0" width="${W - padL - padR}" height="${H}"/>
    </svg>`;
    chartModel = { lines, dates, X };
    readout(null);
  }

  function readout(day) {
    if (!chartModel) return;
    const { lines } = chartModel;
    const at = (l) => {
      if (!day) return l.pts[l.pts.length - 1];
      let best = null;
      for (const p of l.pts) { if (p.t <= day) best = p; else break; }
      return best;
    };
    const rows = lines.map((l) => ({ l, p: at(l) })).filter((x) => x.p).sort((a, b) => b.p.v - a.p.v);
    $('#cb-readout').innerHTML = `<span class="cb-ro-day">${day ? ddmm(day) : 'Ende'}</span>` + rows.map(({ l, p }) =>
      `<span class="cb-ro" style="--cb-c:${seriesColor(l.it.i)}"><i></i>${esc(l.it.c.symbol)} <b class="${cls(p.v - 100)}">${pct(p.v - 100)}</b></span>`).join('');
  }

  function onChartPointer(e) {
    if (!chartModel) return;
    const svg = $('#cb-chart svg'); if (!svg) return;
    const r = svg.getBoundingClientRect();
    const x = e.clientX - r.left;
    const { dates, X } = chartModel;
    let best = dates[0], bd = Infinity;
    for (const d of dates) { const dd = Math.abs(X(d) - x); if (dd < bd) { bd = dd; best = d; } }
    const cross = $('#cb-cross');
    cross.setAttribute('x1', X(best)); cross.setAttribute('x2', X(best)); cross.style.display = '';
    readout(best);
  }
  function onChartLeave() { const c = $('#cb-cross'); if (c) c.style.display = 'none'; readout(null); }

  /* ── 3. Bewertung ─────────────────────────────────────────────────────── */
  function drawVal() {
    const list = vis();
    const [lo, hi] = dumbbellDomain(list.flatMap((it) => [it.pt, it.fair]));
    const P = (v) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100;
    const key = { pt: (it) => it.pt, fair: (it) => it.fair, pe: (it) => peOf(it.c), rsi: (it) => it.c.tv_data?.rsi ?? null, sym: (it) => it.c.symbol };
    const get = key[S.sort] ?? key.pt;
    const rows = [...list].sort((a, b) => {
      const va = get(a), vb = get(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * S.dir;
    });
    const hdr = (k, label, extra = '') => `<button class="cb-vh${S.sort === k ? ' is-on' : ''}${extra}" data-sort="${k}">${label}${S.sort === k ? (S.dir < 0 ? ' ↓' : ' ↑') : ''}</button>`;
    const zero = P(0);
    const axis = [lo, 0, hi].filter((v) => v === 0 || Math.abs(P(v) - P(0)) > 14);
    $('#cb-val').innerHTML = `
      <div class="cb-vrow cb-vrow--head">
        ${hdr('sym', 'Titel')}
        <div class="cb-vh cb-vh--split">${hdr('fair', 'Fair')}${hdr('pt', 'Analysten')}</div>
        ${hdr('pe', 'KGV', ' cb-vh--num')}${hdr('rsi', 'RSI', ' cb-vh--num')}
      </div>
      <div class="cb-vrow cb-vrow--axis"><span></span>
        <div class="cb-axis">${axis.map((v) => `<span style="left:${P(v)}%">${v === 0 ? 'Kurs' : pct(v, 0)}</span>`).join('')}</div>
        <span></span><span></span></div>
      ${rows.map((it) => {
        const c = it.c, pe = peOf(c), rsi = c.tv_data?.rsi ?? null, band = rsiBand(rsi);
        const pts = [it.fair, it.pt].filter((v) => v != null);
        const bar = pts.length === 2 ? `<span class="cb-bar" style="left:${Math.min(P(it.fair), P(it.pt))}%;width:${Math.abs(P(it.fair) - P(it.pt))}%"></span>` : '';
        return `<div class="cb-vrow" style="--cb-c:${seriesColor(it.i)}">
          <button class="cb-vsym" data-open="${it.i}" title="Detail öffnen"><i></i><span><b>${esc(c.symbol)}</b><small>${esc(c.name ?? '')}</small></span></button>
          <div class="cb-dumb">
            <div class="cb-track"><span class="cb-zero" style="left:${zero}%"></span>${bar}
              ${it.fair != null ? `<span class="cb-mk cb-mk--fair" style="left:${P(it.fair)}%" title="Fairer Kurs ${pct(it.fair)}"></span>` : ''}
              ${it.pt != null ? `<span class="cb-mk cb-mk--pt" style="left:${P(it.pt)}%" title="Analysten-Konsens ${pct(it.pt)}"></span>` : ''}
            </div>
            <div class="cb-dvals"><span class="${cls(it.fair)}">F ${pct(it.fair, 0)}</span><span class="${cls(it.pt)}">A ${pct(it.pt, 0)}</span></div>
          </div>
          <span class="cb-num${pe == null ? ' muted' : ''}" title="KGV (TTM)">${pe == null ? 'n. a.' : NF1.format(pe)}</span>
          <span class="cb-num cb-rsi cb-rsi--${band ?? 'none'}" title="RSI 14${band === 'low' ? ' · überverkauft' : band === 'high' ? ' · überkauft' : ''}">${rsi == null ? '—' : NF0.format(rsi)}</span>
        </div>`;
      }).join('')}`;
  }

  /* ── Ablauf ───────────────────────────────────────────────────────────── */
  function drawAll() { drawLegend(); drawTree(); drawProfiles(); drawChart(); drawVal(); }

  async function loadMissing() {
    if (!auth?.backendUrl || !auth?.secret) return;
    const need = items.filter((it) => { const s = storedSeries(it.c); return !(s && seriesFresh(s)) && !cachedLsHistory(it.c); });
    if (!need.length) return;
    S.loading = need.length; S.loaded = 0; drawChart();
    for (let k = 0; k < need.length; k += 5) {
      await Promise.all(need.slice(k, k + 5).map((it) => fetchLsHistory(it.c, auth).finally(() => { S.loaded++; })));
      if (document.body.contains(overlay)) drawChart();
    }
    S.loading = 0;
    if (document.body.contains(overlay)) drawChart();
  }

  overlay.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-open]');
    if (e.target === overlay) { close(); return; }
    if (!t) return;
    if (t.id === 'cb-close') close();
    else if (t.id === 'cb-matrix') { close(); onOpenMatrix?.(); }
    else if (t.dataset.tog != null) { const i = +t.dataset.tog; S.off.has(i) ? S.off.delete(i) : S.off.add(i); drawAll(); }
    else if (t.dataset.sqrt != null) { S.sqrt = t.dataset.sqrt === '1'; drawLegend(); drawTree(); }
    else if (t.dataset.range) { S.range = t.dataset.range; drawLegend(); drawChart(); }
    else if (t.dataset.sort) { const k = t.dataset.sort; S.dir = S.sort === k ? -S.dir : (k === 'sym' || k === 'pe' ? 1 : -1); S.sort = k; drawVal(); }
    else if (t.dataset.open != null) openDetail(t.dataset.open);
  });
  const chartEl = $('#cb-chart');
  chartEl.addEventListener('pointermove', onChartPointer);
  chartEl.addEventListener('pointerdown', onChartPointer);
  chartEl.addEventListener('pointerleave', onChartLeave);

  let rsT = null;
  const ro = new ResizeObserver(() => { clearTimeout(rsT); rsT = setTimeout(() => { if (overlay.style.display !== 'none') { drawTree(); drawChart(); } }, 120); });
  const onKey = (e) => { if (e.key === 'Escape' && overlay.style.display !== 'none') close(); };
  const onFs = (e) => { if (overlay.contains(e.detail?.el)) drawTree(); };   // Vollbild der Treemap (lib/fullscreen.js)
  window.addEventListener('discovery:fs', onFs);
  function close() {
    ro.disconnect();
    window.removeEventListener('discovery:fs', onFs);
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  }

  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  ro.observe($('.cb-body'));
  drawAll();
  loadMissing();
}
