/**
 * Cluster-Rad (Monitor › Sektor-Map, aufklappbar; seit 15.12.2026): ein Vieleck mit je einem Segment pro Gruppe der
 * aktuellen Ebene – oben die fünf Mega-Cluster (Fünfeck), nach Tippen die Sektoren des Clusters, dann die Sub-Sektoren.
 * Je Titel eine Blase: Grösse = Börsenwert (grob USD, `mcapUsd`; Schalter gestaucht = Radius ∝ Börsenwert^¼, linear =
 * Fläche ∝ Börsenwert), Abstand zur Mitte = Performance im Zeitraum (aussen stark, innen schwach; Skala über den
 * Ausschnitt, Ausreisser auf das 5.–95. Perzentil gekappt), Farbe = Vorzeichen, gestrichelt = 0 %. Eigener Pfad
 * (`st.path`, Brotkrumen im Kopf, `data-crad-drill`/`data-crad-bc`); Tippen auf eine Blase öffnet den Titel (`data-id`).
 * Zustand `{ open, hz, scale, path }` hält der Aufrufer (`defaultRadialState`), open/hz/scale gemerkt.
 */

import { dimsOf, median, perfOf } from '../lib/market-scope.js?v=20261116d';
import { mcapUsd } from '../lib/compare-data.js?v=20261213d';
import { icons } from '../lib/icons.js?v=20261123a';

export const RAD_HZ = [
  { key: 'perf_w', label: '1W' },
  { key: 'perf_1m', label: '1M' },
  { key: 'perf_3m', label: '3M' },
  { key: 'perf_6m', label: '6M' },
];
const LS_KEY = 'discovery_crad';
export function defaultRadialState() {
  const st = { open: false, hz: 'perf_1m', scale: 'sqrt', path: [] };
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}');
    if (RAD_HZ.some((h) => h.key === v.hz)) st.hz = v.hz;
    if (v.scale === 'lin') st.scale = 'lin';
    st.open = !!v.open;
  } catch { /* privat */ }
  return st;
}
const save = (st) => { try { localStorage.setItem(LS_KEY, JSON.stringify({ open: st.open, hz: st.hz, scale: st.scale })); } catch { /* privat */ } };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const NF1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v) => (v == null ? '–' : `${v > 0 ? '+' : ''}${NF1.format(v)} %`);
const capFmt = (v) => (v == null ? '–' : v >= 1e12 ? `${NF1.format(v / 1e12)} Bio. $` : v >= 1e9 ? `${Math.round(v / 1e9)} Mrd. $` : `${Math.round(v / 1e6)} Mio. $`);
const SKIP = /^(Sonstige|Ohne Sektor)$/;

const W = 460, H = 460, CX = W / 2, CY = H / 2;
const R_OUT = 190, R_IN = 30;
const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Name auf höchstens zwei Zeilen umbrechen (an Leerzeichen), Rest gekürzt. */
function wrap(name, n) {
  if (name.length <= n) return [name];
  const words = name.split(/\s+/); let a = '';
  while (words.length && (a + ' ' + words[0]).trim().length <= n) a = (a + ' ' + words.shift()).trim();
  if (!a) return [short(name, n)];
  return [a, short(words.join(' '), n)].filter(Boolean);
}

/** Gruppe eines Titels auf der aktuellen Ebene. */
function groupOf(c, depth) {
  const d = dimsOf(c);
  return [d.mega, d.sector, d.sub][depth] ?? d.sub;
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

/** Punkt in Polarkoordinaten (Winkel 0 = oben, im Uhrzeigersinn). */
const pt = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)];

/**
 * @param {object[]} cands  Titel (mit TV-Daten)
 * @param {{open:boolean, hz:string, scale:'sqrt'|'lin', path:string[]}} st
 */
export function clusterRadialHtml(cands, st) {
  const path = st.path;
  const scope = (cands ?? []).filter((c) => c?.tv_data && path.every((name, i) => groupOf(c, i) === name));
  const levels = 3;
  const depth = Math.min(path.length, levels - 1);
  const canDrill = path.length < levels;
  const hz = RAD_HZ.find((h) => h.key === st.hz) ?? RAD_HZ[1];
  const items = (scope ?? []).filter((c) => !SKIP.test(dimsOf(c).mega) || path.length);
  const skipped = (scope?.length ?? 0) - items.length;

  // Gruppen der Ebene; auf der tiefsten Ebene (Sub-Sektor gewählt) ein einziges Segment.
  const byG = new Map();
  for (const c of items) {
    const g = path.length >= levels ? path[levels - 1] : groupOf(c, depth);
    if (!byG.has(g)) byG.set(g, []);
    byG.get(g).push(c);
  }
  const groups = [...byG.entries()]
    .map(([name, list]) => ({ name, list, cap: list.reduce((s, c) => s + (mcapUsd(c) ?? 0), 0), med: median(list.map((c) => perfOf(c, hz.key))) }))
    .sort((a, b) => b.cap - a.cap || a.name.localeCompare(b.name));
  const n = groups.length;
  const crumbs = ['Alle', ...path].map((name, i) => `${i ? '<span class="md-bc__sep">›</span>' : ''}<button type="button" class="md-bc__btn${i === path.length ? ' is-current' : ''}" data-crad-bc="${i}">${esc(name)}</button>`).join('');
  const seg = (attr, list, cur) => `<div class="dash-seg">${list.map(([k, l, t]) =>
    `<button type="button" class="dash-seg__btn${k === cur ? ' is-active' : ''}" data-${attr}="${k}"${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</div>`;
  const head = `<button type="button" class="crad-toggle" data-crad-open aria-expanded="${st.open}">
      <span class="dash-card__icon">${icons.target ?? icons.barChart2}</span><b>Cluster-Rad</b>
      <span class="md-note">Börsenwert und Performance je Cluster</span><span class="crad-chev">${st.open ? icons.chevronDown ?? '▾' : icons.chevronRight ?? '▸'}</span></button>`;
  if (!st.open) return `<section class="dash-card crad is-closed">${head}</section>`;
  const ctl = `<div class="md-ctl crad-ctl">
      ${seg('crad-hz', RAD_HZ.map((h) => [h.key, h.label]), hz.key)}
      ${seg('crad-scale', [['sqrt', 'gestaucht', 'Grosse Werte gedämpft (Radius ∝ Börsenwert^¼)'], ['lin', 'linear', 'Fläche ∝ Börsenwert']], st.scale)}
    </div>
    <nav class="md-bc crad-bc" aria-label="Ebene">${crumbs}</nav>`;
  if (!n) return `<section class="dash-card crad">${head}<div class="dash-card__body">${ctl}<p class="dash-muted">Keine Titel im Ausschnitt.</p></div></section>`;

  // Performance-Skala über den Ausschnitt: 5.–95. Perzentil, 0 immer im Bereich.
  const vals = items.map((c) => perfOf(c, hz.key)).filter((v) => v != null).sort((a, b) => a - b);
  let lo = Math.min(0, quantile(vals, 0.05) ?? -1), hi = Math.max(0, quantile(vals, 0.95) ?? 1);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const rOf = (v) => R_IN + (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * (R_OUT - R_IN);
  const r0 = rOf(0);

  // Blasengrösse: Fläche ∝ Börsenwert, gekappt 2,5…16 px.
  const caps = items.map(mcapUsd).filter((v) => v > 0);
  const maxCap = caps.length ? Math.max(...caps) : 1;
  const maxR = n > 8 ? 12 : 16;
  const sizeOf = (c) => {
    const v = mcapUsd(c);
    if (!(v > 0)) return 2.5;
    return Math.max(st.scale === 'lin' ? 2.5 : 3.5, Math.pow(v / maxCap, st.scale === 'lin' ? 0.5 : 0.25) * maxR);
  };

  // Segmente: gleiche Winkel, Vieleck-Ecken auf den Grenzen.
  const step = (2 * Math.PI) / n;
  const poly = (r) => groups.map((_, i) => pt(r, i * step - step / 2)).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const wedges = groups.map((g, i) => {
    const a0 = i * step - step / 2, a1 = a0 + step;
    const [x0, y0] = pt(R_OUT + 8, a0), [x1, y1] = pt(R_OUT + 8, a1);
    const d = n === 1
      ? `M${CX},${CY - R_OUT - 8} A${R_OUT + 8},${R_OUT + 8} 0 1 1 ${CX - 0.01},${CY - R_OUT - 8} Z`
      : `M${CX},${CY} L${x0.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)} Z`;
    const tip = `${g.name} · ${g.list.length} Titel · Median ${hz.label} ${pct(g.med)} · Σ ${capFmt(g.cap)}${canDrill ? ' · Tippen: eine Ebene tiefer' : ''}`;
    const tone = g.med == null ? '' : g.med >= 0 ? ' is-pos' : ' is-neg';
    return `<path class="crad-wedge${tone}${i % 2 ? ' is-odd' : ''}" d="${d}"${canDrill ? ` data-crad-drill="${esc(g.name)}"` : ''}><title>${esc(tip)}</title></path>`;
  }).join('');
  const spokes = n > 1 ? groups.map((_, i) => { const [x, y] = pt(R_OUT + 8, i * step - step / 2); return `<line class="crad-spoke" x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('') : '';
  const ring = (r, cls) => (n > 2 ? `<polygon class="${cls}" points="${poly(r)}"/>` : `<circle class="${cls}" cx="${CX}" cy="${CY}" r="${r.toFixed(1)}"/>`);

  // Blasen je Segment: Radius fest (Performance), Winkel verteilt und leicht entzerrt. Bei n ≥ 3 liegen die Ringe als
  // Vieleck: ein Punkt auf „Ring r“ hat beim Winkel a den Abstand r · cos(π/n) / cos(a − Segmentmitte).
  const kOf = (a, i) => (n >= 3 ? Math.cos(Math.PI / n) / Math.cos(a - i * step) : 1);
  const bubbles = [];
  groups.forEach((g, i) => {
    const pad = n === 1 ? 0 : Math.min(0.12, step * 0.1);
    const a0 = i * step - step / 2 + pad, a1 = i * step + step / 2 - pad;
    const list = g.list.filter((c) => perfOf(c, hz.key) != null)
      .map((c, k, arr) => ({ c, r: rOf(perfOf(c, hz.key)), s: sizeOf(c), a: a0 + (a1 - a0) * ((k + 0.5) / arr.length) }))
      .sort((x, y) => y.s - x.s);
    // Gleichmässig nach Börsenwert verteilen (grosse in die Mitte des Segments), dann Überlappungen auseinanderschieben.
    const mid = (a0 + a1) / 2;
    list.forEach((b, k) => { const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) / Math.max(1, list.length) * (a1 - a0); b.a = Math.min(a1, Math.max(a0, mid + off)); });
    const at = (b) => pt(b.r * kOf(b.a, i) - (n >= 3 ? b.s * 0.6 : 0), b.a);
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
        const A = list[p], B = list[q];
        const [ax, ay] = at(A), [bx, by] = at(B);
        const dist = Math.hypot(ax - bx, ay - by), need = A.s + B.s + 1;
        if (dist >= need) continue;
        const push = ((need - dist) / 2) / Math.max(20, (A.r + B.r) / 2);
        const dir = A.a <= B.a ? -1 : 1;
        A.a = Math.min(a1, Math.max(a0, A.a + dir * push));
        B.a = Math.min(a1, Math.max(a0, B.a - dir * push));
        moved = true;
      }
      if (!moved) break;
    }
    for (const b of list) { const [x, y] = at(b); bubbles.push({ ...b, x, y }); }
  });
  const big = new Set([...bubbles].sort((a, b) => (mcapUsd(b.c) ?? 0) - (mcapUsd(a.c) ?? 0)).slice(0, n > 5 ? 8 : 10).filter((b) => b.s >= 6).map((b) => b.c.id));
  const dots = bubbles.sort((a, b) => b.s - a.s).map(({ c, x, y, s }) => {
    const v = perfOf(c, hz.key);
    const tip = `${c.symbol} · ${c.name ?? ''} · ${hz.label} ${pct(v)} · ${capFmt(mcapUsd(c))}`;
    const lab = big.has(c.id) ? `<text class="crad-sym" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}">${esc(short(c.symbol, 6))}</text>` : '';
    return `<g class="crad-dot ${v >= 0 ? 'is-pos' : 'is-neg'}" data-id="${esc(c.id)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}"
      style="--a:${Math.min(0.9, 0.35 + Math.abs(v) / Math.max(1, Math.max(Math.abs(lo), hi)) * 0.55).toFixed(2)}"><title>${esc(tip)}</title></circle>${lab}</g>`;
  }).join('');

  // Beschriftung aussen, quer an der Kante (parallel zum Rand, unten gedreht, damit lesbar): Name · Median · Anzahl.
  const apo = n >= 3 ? (R_OUT + 8) * Math.cos(Math.PI / n) : R_OUT + 8;
  const edge = n >= 3 ? 2 * (R_OUT + 8) * Math.sin(Math.PI / n) : 2 * (R_OUT + 8);
  const maxCh = Math.max(8, Math.floor(edge / 7.2) - 10);
  const labels = groups.map((g, i) => {
    const a = n === 1 ? 0 : i * step;
    const flip = Math.cos(a) < -0.01;
    const [x, y] = pt(apo + 5, a);
    const deg = (a * 180) / Math.PI + (flip ? 180 : 0);
    return `<text class="crad-lab" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="${flip ? 'hanging' : 'auto'}"
      transform="rotate(${deg.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"${canDrill ? ` data-crad-drill="${esc(g.name)}"` : ''}><title>${esc(g.name)}</title><tspan class="crad-lab__name">${esc(short(g.name, maxCh))}</tspan><tspan class="crad-lab__val ${g.med == null ? '' : g.med >= 0 ? 'pos' : 'neg'}"> ${pct(g.med)} · ${g.list.length}</tspan></text>`;
  }).join('');
  const half = R_OUT + 8 + 18;

  const legend = `<p class="md-note crad-note">Aussen stark, innen schwach · ${hz.label} ${pct(lo)} … ${pct(hi)}, gestrichelt = 0 % · Blase = Börsenwert${canDrill ? ' · Segment tippen: tiefer' : ''}${skipped ? ` · ${skipped} ohne Sektor ausgeblendet` : ''}</p>`;
  return `<section class="dash-card crad">${head}<div class="dash-card__body">${ctl}
    <svg class="crad-svg" viewBox="${CX - half} ${CY - half} ${2 * half} ${2 * half}" role="img" aria-label="Cluster-Rad: Performance und Börsenwert je ${['Mega-Cluster', 'Sektor', 'Sub-Sektor'][depth]}">
      ${wedges}${ring(R_OUT, 'crad-ring')}${ring((R_OUT + R_IN) / 2, 'crad-ring crad-ring--mid')}${ring(r0, 'crad-zero')}${ring(R_IN, 'crad-ring crad-ring--in')}${spokes}
      <g class="crad-dots">${dots}</g>${labels}
    </svg>${legend}</div></section>`;
}

/** Klicks im Cluster-Rad → true, wenn neu gezeichnet werden soll. Blasen (`data-id`) öffnet der Aufrufer. */
export function clusterRadialClick(e, st) {
  const t = e.target;
  if (t.closest('[data-crad-open]')) { st.open = !st.open; save(st); return true; }
  const hz = t.closest('[data-crad-hz]');
  if (hz) { st.hz = hz.dataset.cradHz; save(st); return true; }
  const sc = t.closest('[data-crad-scale]');
  if (sc) { st.scale = sc.dataset.cradScale; save(st); return true; }
  const bc = t.closest('[data-crad-bc]');
  if (bc) { st.path = st.path.slice(0, Number(bc.dataset.cradBc)); return true; }
  const dr = t.closest('[data-crad-drill]');
  if (dr && st.path.length < 3) { st.path = [...st.path, dr.dataset.cradDrill]; return true; }
  return false;
}
