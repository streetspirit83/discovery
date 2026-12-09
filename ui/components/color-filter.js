/**
 * Farbfilter der Filterleiste (seit 07.12.2026, ersetzt das Dropdown „Farbe“): ein Punkt statt Text.
 * Ohne Auswahl weiß, sonst in der gewählten Farbe (mehrere = Tortenstücke). Tippen öffnet eine Leiste
 * mit den Farbtupfern; die gewählten tragen einen Ring, keine Häkchen. Mehrfachauswahl wie bisher
 * (ODER), „ohne Farbe“ als gestrichelter Kreis, ✕ hebt den Filter auf.
 * Seit 09.12.2026: kurz tippen = nach Farbe sortieren (nochmal = vorherige Sortierung), lange drücken bzw.
 * Rechtsklick = Filterleiste.
 */

import { icons } from '../lib/icons.js?v=20261103f';
import { COLOR_TAGS } from '../lib/color-tags.js?v=20261206h';

let openPop = null;
function closeOpen() {
  if (!openPop) return;
  openPop.pop.remove();
  openPop.teardown();
  openPop = null;
}

const NONE = 'none';

function dotBackground(values) {
  const cols = [...values].map((v) => (v === NONE ? 'var(--surface)' : COLOR_TAGS.find((t) => t.key === v)?.color)).filter(Boolean);
  if (!cols.length) return '#fff';
  if (cols.length === 1) return cols[0];
  const step = 100 / cols.length;
  return `conic-gradient(${cols.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
}

/**
 * @param {{ selected?: string[], onChange: (values: string[]) => void }} opts
 * @returns {HTMLButtonElement}
 */
export function colorFilter({ selected = [], onChange, onSort, sorted = false }) {
  const values = new Set(selected);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'filter-color';
  btn.className = 'cf-btn';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');

  const renderBtn = () => {
    const n = values.size;
    const names = [...values].map((v) => (v === NONE ? 'ohne Farbe' : COLOR_TAGS.find((t) => t.key === v)?.label)).filter(Boolean);
    btn.title = `${n ? `Farbfilter: ${names.join(', ')} · ` : ''}Tippen: nach Farbe sortieren${sorted ? ' (aktiv, nochmal = zurück)' : ''} · lange drücken: nach Farbe filtern`;
    btn.classList.toggle('is-sorted', sorted);
    btn.setAttribute('aria-label', btn.title);
    btn.classList.toggle('is-active', n > 0);
    btn.classList.toggle('is-none', n === 1 && values.has(NONE));
    btn.innerHTML = `<span class="cf-dot" style="background:${dotBackground(values)}"></span>`;
  };
  renderBtn();

  const open = () => {
    const pop = document.createElement('div');
    pop.className = 'ct-pop cf-pop';
    pop.setAttribute('role', 'group');
    pop.setAttribute('aria-label', 'Farbfilter');
    const renderPop = () => {
      pop.innerHTML = COLOR_TAGS.map((t) =>
        `<button type="button" class="ct-pop__sw${values.has(t.key) ? ' is-on' : ''}" data-v="${t.key}" style="background:${t.color}" title="${t.label}" aria-label="${t.label}" aria-pressed="${values.has(t.key)}"></button>`).join('')
        + `<button type="button" class="ct-pop__none${values.has(NONE) ? ' is-on' : ''}" data-v="${NONE}" title="ohne Farbe" aria-label="ohne Farbe" aria-pressed="${values.has(NONE)}"></button>`
        + (values.size ? `<button type="button" class="cf-clear icon-btn" data-clear title="Filter aufheben" aria-label="Filter aufheben">${icons.xMark}</button>` : '');
    };
    renderPop();
    const r = btn.getBoundingClientRect();
    pop.style.top = `${r.bottom + 6}px`;
    document.body.appendChild(pop);
    // Neu ausrichten, sobald der ✕-Knopf dazukommt oder wegfällt (Breite ändert sich).
    const place = () => { pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8))}px`; };
    place();

    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-clear')) values.clear();
      else if (values.has(b.dataset.v)) values.delete(b.dataset.v);
      else values.add(b.dataset.v);
      renderPop();
      place();
      renderBtn();
      onChange([...values]);
    });

    const onDown = (e) => { if (!pop.contains(e.target) && !btn.contains(e.target)) closeOpen(); };
    const onKey = (e) => { if (e.key === 'Escape') closeOpen(); };
    const onScroll = (e) => { if (!pop.contains(e.target)) closeOpen(); };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    openPop = {
      pop, btn,
      teardown: () => {
        document.removeEventListener('pointerdown', onDown, true);
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('scroll', onScroll, true);
        btn.setAttribute('aria-expanded', 'false');
      },
    };
    btn.setAttribute('aria-expanded', 'true');
  };

  const togglePop = () => {
    if (openPop?.btn === btn) { closeOpen(); return; }
    closeOpen();
    open();
  };
  // Langes Drücken (500 ms) oder Rechtsklick → Filterleiste; kurzes Tippen → Sortierung.
  let lpTimer = null, longFired = false;
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    longFired = false;
    clearTimeout(lpTimer);
    lpTimer = setTimeout(() => { longFired = true; togglePop(); }, 500);
  });
  const cancelLp = () => clearTimeout(lpTimer);
  btn.addEventListener('pointerup', cancelLp);
  btn.addEventListener('pointerleave', cancelLp);
  btn.addEventListener('pointercancel', cancelLp);
  btn.addEventListener('contextmenu', (e) => { e.preventDefault(); cancelLp(); longFired = true; togglePop(); });
  btn.addEventListener('click', () => {
    if (longFired) { longFired = false; return; }
    if (!onSort) { togglePop(); return; }
    closeOpen();
    sorted = !!onSort();
    renderBtn();
  });
  return btn;
}
