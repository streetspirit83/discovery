/**
 * Themen-Radar (Titel in der App seit 29.12.2026: „Themen“) – Karte im Reiter Sektor-Map (seit 23.12.2026, Mira/Viktor/Jonas). Zeigt den Block `theme_signal` aus dem market-Blob
 * (Wochenlauf tools/theme-signal, `appBlock`): Prüfliste · Rückenwind · Gegenwind, nur stabile Themen.
 * Kurs = Abstand zum Markt in Punkten, Umsatz = Wachstum 12 Monate in %. Rein informativ, kein Einfluss auf Scores.
 * Ab `GROUP_MIN` Themen mit demselben Sub-Sektor in einer Liste stehen sie in einer Sammelzeile (Mediane).
 */
import { icons } from '../lib/icons.js?v=20261220a';
import { stanceTag } from './sector-hypothesis.js?v=20261228f';
import { aiFlag } from '../lib/ai-flag.js?v=20261228f';

const LS_KEY = 'discovery_theme_radar';
const GROUP_MIN = 3;
const GROUP_LABEL = { 'Regional Banks': 'Banken & Kredite', 'Major Banks': 'Großbanken', Semiconductors: 'Halbleiter', Biotechnology: 'Biotechnologie', 'Packaged Software': 'Software' };
const LISTS = [
  ['check', 'Prüfliste', 'Kurs schwach, Geschäft stark: hier lohnt ein zweiter Blick.'],
  ['up', 'Rückenwind', 'Kurs stark, Geschäft nicht schwach.'],
  ['down', 'Gegenwind', 'Kurs schwach, Geschäft nicht stark.'],
];
const BAR_MAX = 50;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const NF1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ok = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v, u = '') => (!ok(v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${NF1.format(Math.abs(v))}${u}`);
const tone = (v) => (!ok(v) || v === 0 ? '' : v > 0 ? ' pos' : ' neg');
const val = (v, u) => `<b class="thr-v${tone(v)}">${num(v, u)}</b>`;
const median = (list) => {
  const s = list.filter(ok).sort((a, b) => a - b), m = s.length >> 1;
  return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function defaultThemeState() {
  let open = false, tab = 'check';
  try { const s = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}'); open = !!s.open; if (LISTS.some(([k]) => k === s.tab)) tab = s.tab; } catch { /* privat */ }
  return { open, tab, row: null, data: null, greta: null };
}
const save = (st) => { try { localStorage.setItem(LS_KEY, JSON.stringify({ open: st.open, tab: st.tab })); } catch { /* privat */ } };

/** Zeilen einer Liste; mehrere Themen desselben Sub-Sektors werden zu { group:true, items }. */
export function themeRows(items) {
  const by = new Map();
  for (const x of items ?? []) { const k = `${x.sector}\u0001${x.sub_sector}`; by.set(k, [...(by.get(k) ?? []), x]); }
  const done = new Set(), rows = [];
  for (const x of items ?? []) {
    const k = `${x.sector}\u0001${x.sub_sector}`, g = by.get(k);
    if (g.length < GROUP_MIN) { rows.push({ ...x, node: k }); continue; }
    if (done.has(k)) continue;
    done.add(k);
    rows.push({ key: `g:${k}`, node: k, group: true, items: g, sub_sector: x.sub_sector, label: GROUP_LABEL[x.sub_sector] ?? x.sub_sector,
      p6: median(g.map((i) => i.p6)), growth: median(g.map((i) => i.growth)) });
  }
  return rows;
}

function bar(v) {
  if (!ok(v)) return '<span class="thr-bar"></span>';
  return `<span class="thr-bar"><i class="${v < 0 ? 'is-neg' : 'is-pos'}" style="width:${(Math.min(BAR_MAX, Math.abs(v)) / BAR_MAX * 50).toFixed(1)}%"></i></span>`;
}

/* Gretas Einordnung (Feld `themes` ihres Sonntagseintrags, seit 27.12.2026): Pille in der Zeile, Begründung im aufgeklappten Teil. */
const DM = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
const verdictPill = (g, day) => (g ? `<span class="thr-verdict" title="${esc(`Gretas Einordnung vom ${DM(day)}`)}">${esc(g.verdict)}</span>` : '');
function gretaHtml(g, day) {
  return g ? `<p class="thr-greta">${aiFlag('Greta')} <b>${esc(g.verdict)}</b> · ${esc(g.text)} <small class="md-note">${esc(DM(day))}</small></p>` : '';
}

function detailHtml(x, { desk, has }, greta = null) {
  const gOf = (k) => greta?.by?.get(k) ?? null;
  const facts = x.group
    ? `<ul class="thr-sub">${x.items.map((i) => `<li><span>${esc(i.label)} ${verdictPill(gOf(i.key), greta?.day)}</span>${val(i.p6)}${val(i.growth, ' %')}</li>`).join('')}</ul>
      ${x.items.map((i) => gretaHtml(gOf(i.key), greta?.day)).join('')}
      <p class="md-note">Kurs 6M und Umsatz je Thema; die Sammelzeile zeigt den Median.</p>`
    : `<p>Kurs zum Markt: 1M ${val(x.p1)} · 3M ${val(x.p3)}</p>
      <p>Umsatz zur Schätzung: ${val(x.surprise, ' %')}</p>
      <p>Größte Titel: ${x.titles.map(esc).join(' · ')}</p>
      <p class="md-note">${x.n} Titel im Korb · Einstufung stabil in ${x.stab} % der Stichproben</p>
      ${gretaHtml(gOf(x.key), greta?.day)}`;
  const thesis = desk?.hypo?.[x.node]?.length;
  const go = has?.(x.node) ? `<button type="button" class="btn btn-sm btn-secondary thr-go" data-th-go="${esc(x.node)}">${thesis ? 'These' : 'Sub-Sektor'}: ${esc(x.sub_sector)} ${icons.chevronRight}</button>${stanceTag(desk, x.node).replace(/^ · /, '')}` : '';
  return `<div class="thr-detail">${facts}${go ? `<div class="thr-act">${go}</div>` : ''}</div>`;
}

/** @param {object} st Zustand · @param {{desk?:object, has?:(key:string)=>boolean}} opts Sektor-Desk; has = Knoten steht im Baum */
export function themeRadarHtml(st, opts = {}) {
  const d = st.data;
  if (!d?.lists) return '';
  const day = `${d.day.slice(8, 10)}.${d.day.slice(5, 7)}.`;
  const head = `<button type="button" class="crad-toggle" data-th-open aria-expanded="${st.open}">
      <span class="dash-card__icon thr-icon">${icons.activity}</span><b>Themen</b>
      <span class="md-note">${day} · ${d.lists.check.length} prüfen</span><span class="crad-chev">${st.open ? icons.chevronDown : icons.chevronRight}</span></button>`;
  if (!st.open) return `<section class="dash-card crad smap-outcard is-closed">${head}</section>`;
  const [, , note] = LISTS.find(([k]) => k === st.tab);
  const rows = themeRows(d.lists[st.tab]);
  return `<section class="dash-card crad smap-outcard thr">${head}
    <div class="thr-tabs" role="group" aria-label="Liste">${LISTS.map(([k, l]) =>
      `<button type="button" class="thr-tab${k === st.tab ? ' is-active' : ''}" data-th-tab="${k}" aria-pressed="${k === st.tab}">${l}<small>${d.lists[k]?.length ?? 0}</small></button>`).join('')}</div>
    <p class="md-note thr-note">${note} Kein Kaufsignal. Kurs = Abstand zum Markt in Punkten, Umsatz = Wachstum 12 Monate.</p>
    <ul class="thr-list">${rows.map((x) => { const on = st.row === x.key; return `<li>
      <button type="button" class="thr-row" data-th-row="${esc(x.key)}" aria-expanded="${on}">
        <span class="thr-name">${esc(x.label)}${x.group ? ` <small>${x.items.length} Themen</small>` : ''}${x.group ? '' : verdictPill(st.greta?.by?.get(x.key), st.greta?.day)}</span><span class="crad-chev">${on ? icons.chevronDown : icons.chevronRight}</span>
        <span class="thr-k">Kurs 6M</span>${bar(x.p6)}${val(x.p6)}
        <span class="thr-k">Umsatz</span>${bar(x.growth)}${val(x.growth, ' %')}
      </button>${on ? detailHtml(x, opts, st.greta) : ''}</li>`; }).join('') || '<li class="thr-none md-note">Derzeit kein stabiles Thema.</li>'}</ul>
  </section>`;
}

/** Klicks: 'render' · { jump: Knoten-Schlüssel } · null (nicht zuständig). */
export function themeRadarClick(e, st) {
  if (e.target.closest('[data-th-open]')) { st.open = !st.open; save(st); return 'render'; }
  const tab = e.target.closest('[data-th-tab]');
  if (tab) { st.tab = tab.dataset.thTab; st.row = null; save(st); return 'render'; }
  const go = e.target.closest('[data-th-go]');
  if (go) return { jump: go.dataset.thGo };
  const row = e.target.closest('[data-th-row]');
  if (row) { st.row = st.row === row.dataset.thRow ? null : row.dataset.thRow; return 'render'; }
  return null;
}
