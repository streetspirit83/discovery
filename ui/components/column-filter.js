/**
 * Spaltenfilter (seit 23.12.2026, David/Mira): lange auf die Spalte „Setup“, „Formation“ oder „Land“ drücken (Kopf oder Zelle, 500 ms;
 * am Desktop auch Rechtsklick) öffnet eine Mehrfachauswahl der Werte, die in der Liste vorkommen, mit Trefferzahl.
 * ODER innerhalb einer Spalte, UND zwischen Spalten und mit allen übrigen Filtern. Die Zahlen zählen mit allen
 * anderen Filtern, damit eine Auswahl nie überraschend leer ist. Gilt nur für die Sitzung (nichts gespeichert).
 *
 * Auswertung und Zustand (`filters.setup`, `filters.land`) liegen in candidate-list.js, die Pillen in app.js.
 */
import { priceSituation } from '../lib/setup-metrics.js?v=20261231w';
import { isinCountry, countryName, countrySortKey, flagImg } from '../lib/isin-country.js?v=20261226n';
import { formGroup, FORM_GROUPS } from '../lib/pattern-overlay.js?v=20261231zc';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const NONE = 'none';
const SETUP_ORDER = ['bluesky', 'breakout', 'pullback', 'range', 'below', NONE];

export const COLUMN_FILTERS = {
  setup: {
    label: 'Setup',
    valueOf: (c) => priceSituation(c.tv_data)?.key ?? NONE,
    describe: (v, c) => {
      const s = v === NONE ? null : priceSituation(c.tv_data);
      return s ? { icon: s.icon.replace('⚠', ''), label: s.label.split(/[:·]/)[0].trim() } : { icon: '', label: 'Ohne Daten' };
    },
    sort: (a, b) => SETUP_ORDER.indexOf(a.value) - SETUP_ORDER.indexOf(b.value),
  },
  formation: {
    label: 'Formation',
    valueOf: formGroup,
    describe: (v) => ({ icon: '', label: FORM_GROUPS[v] ?? v }),
    sort: (a, b) => Object.keys(FORM_GROUPS).indexOf(a.value) - Object.keys(FORM_GROUPS).indexOf(b.value),
  },
  land: {
    label: 'Land',
    valueOf: (c) => isinCountry(c.isin) ?? NONE,
    describe: (v) => (v === NONE ? { icon: '', label: 'Ohne ISIN' } : { icon: '', html: flagImg(v), label: countryName(v) }),
    sort: (a, b) => (a.value === NONE) - (b.value === NONE) || b.n - a.n || (countrySortKey(a.value) < countrySortKey(b.value) ? -1 : 1),
  },
};
/** Sortierschlüssel des Spaltenkopfs → Filter. */
const BY_COLUMN = { setup_mix: 'setup', setup: 'setup', isin_cc: 'land', formation: 'formation' };
export const columnFilterOf = (sortKey) => BY_COLUMN[sortKey] ?? null;

/** Besteht der Titel alle gesetzten Spaltenfilter? `skip` lässt einen aus (für die Trefferzahlen). */
export function passesColumnFilters(c, filters, skip = null) {
  for (const key in COLUMN_FILTERS) {
    const sel = filters[key];
    if (key !== skip && sel?.length && !sel.includes(COLUMN_FILTERS[key].valueOf(c))) return false;
  }
  return true;
}

/** Werte der Spalte: alle aus dem Bucket (`all`), gezählt über `scope`; gewählte bleiben auch mit 0 stehen. */
export function columnFilterOptions(key, all, scope, selected = []) {
  const f = COLUMN_FILTERS[key], map = new Map();
  for (const c of all) { const v = f.valueOf(c); if (!map.has(v)) map.set(v, { value: v, n: 0, ...f.describe(v, c) }); }
  for (const c of scope) map.get(f.valueOf(c)).n++;
  for (const v of selected) if (!map.has(v)) map.set(v, { value: v, n: 0, ...f.describe(v, {}) });
  return [...map.values()].filter((o) => o.n || selected.includes(o.value)).sort(f.sort);
}

let openPop = null, dismissedBy = null;   // dismissedBy = pointerdown, der ein offenes Fenster geschlossen hat
export function closeColumnFilter() { openPop?.(); }

/**
 * @param {{ key:string, x:number, y:number, selected:string[], options:()=>object[], onChange:(values:string[])=>void }} o
 */
export function openColumnFilter({ key, x, y, selected, options, onChange }) {
  closeColumnFilter();
  const values = new Set(selected), { label } = COLUMN_FILTERS[key];
  const pop = document.createElement('div');
  pop.className = 'fms-pop colf-pop';
  pop.setAttribute('role', 'group');
  pop.setAttribute('aria-label', `Nach ${label} filtern`);
  pop.innerHTML = `<div class="colf-head"><b>${label}</b><button type="button" class="btn btn-sm btn-secondary" data-colf-clear>Alle</button></div>
    ${options().map((o) => `<label class="fms-opt"><input type="checkbox" value="${esc(o.value)}"${values.has(o.value) ? ' checked' : ''}>
      <span class="colf-ic" aria-hidden="true">${o.html ?? esc(o.icon)}</span><span class="colf-lbl">${esc(o.label)}</span><span class="colf-n">${o.n}</span></label>`).join('')}`;
  const clear = pop.querySelector('[data-colf-clear]');
  const sync = () => { clear.disabled = !values.size; };
  sync();
  document.body.appendChild(pop);
  // Unter dem Finger, sonst darüber; immer ganz im Bild.
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = `${Math.max(8, Math.min(x - w / 2, window.innerWidth - w - 8))}px`;
  pop.style.top = `${Math.max(8, y + 16 + h <= window.innerHeight - 8 ? y + 16 : y - 16 - h >= 8 ? y - 16 - h : window.innerHeight - h - 8)}px`;

  pop.addEventListener('change', (e) => {
    if (e.target.checked) values.add(e.target.value); else values.delete(e.target.value);
    sync(); onChange([...values]);
  });
  clear.addEventListener('click', () => {
    values.clear();
    pop.querySelectorAll('input').forEach((i) => { i.checked = false; });
    sync(); onChange([]);
  });
  // Nicht auf „scroll“ schliessen: die kürzere Liste scrollt nach jedem Häkchen selbst.
  const away = (e) => { if (!pop.contains(e.target)) { dismissedBy = e; close(); } };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('pointerdown', away, true);
  document.addEventListener('wheel', away, { capture: true, passive: true });
  document.addEventListener('keydown', onKey, true);
  function close() {
    pop.remove(); openPop = null;
    document.removeEventListener('pointerdown', away, true);
    document.removeEventListener('wheel', away, { capture: true });
    document.removeEventListener('keydown', onKey, true);
  }
  openPop = close;
}

/**
 * Langes Drücken (Finger, Stift, Maus) oder Rechtsklick auf eine filterbare Spalte oder einen Spaltenkopf (Glossar). Einmal an der Tabelle binden.
 * `keyAt(target)` → Filterschlüssel oder null; `onPress(key, x, y)`; `mute(on)` unterdrückt das Öffnen der Zeile
 * bis zum nächsten Antippen. Wer neben das offene Fenster tippt, schliesst es nur.
 */
export function bindColumnPress(table, { keyAt, onPress, mute }) {
  let timer = 0, start = null, fired = false;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const fire = () => { const s = start; stop(); fired = true; mute(true); navigator.vibrate?.(15); onPress(s.key, s.x, s.y); };
  table.addEventListener('pointerdown', (e) => {
    stop();
    fired = dismissedBy === e;
    mute(fired);
    if (fired) { start = null; return; }
    const key = e.target.closest('.col-resizer') ? null : keyAt(e.target);
    start = key ? { key, x: e.clientX, y: e.clientY } : null;
    if (key && e.button === 0) timer = setTimeout(fire, 500);
  });
  table.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) stop(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) table.addEventListener(t, stop);
  table.addEventListener('contextmenu', (e) => {
    if (!start || !keyAt(e.target)) return;
    e.preventDefault();
    if (!fired) fire();
  });
  // Nach dem langen Drücken folgt ein click: er darf weder sortieren noch einen Zellen-Tipp öffnen.
  table.addEventListener('click', (e) => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); } }, true);
}
