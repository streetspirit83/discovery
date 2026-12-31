/**
 * Spalten-Editor der Standardtabelle (seit 07.12.2026, Knopf neben dem Ansichten-Dropdown).
 * Zwei Reiter „Standard“ und „Live“ (= Live-Schalter aktiv), je Spalte ein Schalter (ein/aus),
 * ein Griff zum Ziehen und ↑/↓. Ziehen nur über den Griff (touch-action:none), sonst scrollt die
 * Liste normal. Jede Änderung gilt sofort (`onChange`) und liegt nur auf diesem Gerät
 * (lib/column-config.js). Symbol, ★ und Aktion bleiben fest.
 */

import { icons } from '../lib/icons.js?v=20261103f';
import { STD_COLUMNS, COLUMN_BY_ID, resolveLayout, saveLayout, resetLayout, cardMax, CARD_LABEL, isCardLayout, cardLayoutOf } from '../lib/column-config.js?v=20261231c';

// Lucide „grip-vertical“ (lokal, damit icons.js samt Import-Kaskade unverändert bleibt).
const GRIP = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';

const HINT = 'Symbol, ★ und Aktion bleiben fest · gilt auf diesem Gerät';
const GROUP_LABEL = { move: 'Bewegung', range: 'Range', quality: 'Qualität', substance: 'Substanz', portfolio: 'Portfolio', extra: 'Andere Ansicht' };

/**
 * @param {{ layout?: 'standard'|'live'|'cards'|'cards_live', onChange?: () => void }} opts
 */
export function openColumnEditor({ layout = 'standard', onChange } = {}) {
  if (document.getElementById('col-editor-overlay')) return;
  let tab = ['live', 'cards', 'cards_live'].includes(layout) ? layout : 'standard';
  let state = resolveLayout(tab);

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'col-editor-overlay';
  overlay.innerHTML = `
    <div class="modal col-editor" role="dialog" aria-modal="true" aria-label="Spalten anpassen">
      <div class="modal-header">
        <h2>${icons.sliders} Spalten</h2>
        <button class="icon-btn" id="ce-close" aria-label="Schließen">${icons.xMark}</button>
      </div>
      <div class="ce-tabs segmented" role="tablist">
        <button class="seg-btn" data-tab="standard" role="tab">Standard</button>
        <button class="seg-btn" data-tab="live" role="tab">Live</button>
        <button class="seg-btn" data-tab="cards" role="tab">Karten</button>
        <button class="seg-btn" data-tab="cards_live" role="tab">Karten live</button>
      </div>
      <div class="modal-body ce-body"><ul class="ce-list" id="ce-list"></ul></div>
      <div class="modal-footer ce-foot">
        <span class="ce-hint">${HINT}</span>
        <button class="btn btn-secondary" id="ce-reset">Zurücksetzen</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const list = overlay.querySelector('#ce-list');
  const body = overlay.querySelector('.ce-body');

  const hint = overlay.querySelector('.ce-hint');
  const hintOf = () => (isCardLayout(tab) ? `${state.order.length - state.off.length} von ${cardMax(tab)} Werten gewählt · gilt auf diesem Gerät` : HINT);
  const warn = (text) => { hint.textContent = text; hint.classList.add('is-warn'); };
  const saved = (ok) => {
    hint.textContent = ok ? hintOf() : 'Browser-Speicher voll: Auswahl gilt nur bis zum Neuladen';
    hint.classList.toggle('is-warn', !ok);
  };
  // Karten: gewählte Werte stehen immer oben, der Rest in fester Reihenfolge darunter.
  const commit = () => {
    const ok = saveLayout(tab, state);
    if (isCardLayout(tab)) { state = cardLayoutOf(tab, state); render(); }
    saved(ok); onChange?.(tab);
  };

  const render = () => {
    overlay.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('seg-btn--active', on);
      b.setAttribute('aria-selected', String(on));
    });
    const off = new Set(state.off);
    list.classList.toggle('ce-list--cards', isCardLayout(tab));
    list.innerHTML = state.order.map((id, i) => {
      const col = COLUMN_BY_ID.get(id);
      const vis = !off.has(id);
      return `<li class="ce-row${vis ? '' : ' is-off'}" data-id="${id}">
        <span class="ce-grip" aria-label="Ziehen zum Verschieben" title="Ziehen zum Verschieben">${GRIP}</span>
        <span class="ce-txt"><b>${(isCardLayout(tab) && CARD_LABEL[id]) || col.label}</b><small>${GROUP_LABEL[col.group] ?? ''} · ${col.desc}</small></span>
        <button class="icon-btn ce-mv" data-mv="-1" aria-label="${col.label} nach oben"${i === 0 ? ' disabled' : ''}>${icons.arrowUp}</button>
        <button class="icon-btn ce-mv" data-mv="1" aria-label="${col.label} nach unten"${i === (isCardLayout(tab) ? state.order.length - state.off.length : state.order.length) - 1 ? ' disabled' : ''}>${icons.arrowDown}</button>
        <label class="ce-sw" title="${vis ? 'Ausblenden' : 'Einblenden'}"><input type="checkbox" ${vis ? 'checked' : ''} aria-label="${col.label} anzeigen"><i></i></label>
      </li>`;
    }).join('');
  };
  render();
  saved(true);

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('#ce-close').addEventListener('click', close);

  overlay.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.tab === tab) return;
    tab = b.dataset.tab;
    state = resolveLayout(tab);
    render();
    saved(true);
    body.scrollTop = 0;
  }));

  overlay.querySelector('#ce-reset').addEventListener('click', () => {
    const ok = resetLayout(tab);
    state = resolveLayout(tab);
    render();
    saved(ok);
    onChange?.(tab);
  });

  // Schalter und Pfeile (Event-Delegation, die Liste wird bei jeder Änderung neu gezeichnet).
  list.addEventListener('change', (e) => {
    const row = e.target.closest('.ce-row');
    if (!row) return;
    const id = row.dataset.id;
    if (isCardLayout(tab)) {
      const n = state.order.length - state.off.length;
      if (e.target.checked && cardMax(tab) === 1) { state.off = state.order.filter((x) => x !== id); commit(); return; }   // nur ein Platz: tauschen
      if (e.target.checked ? n >= cardMax(tab) : n <= 1) {
        warn(e.target.checked ? `Höchstens ${cardMax(tab)} Werte: erst einen abwählen` : 'Mindestens ein Wert bleibt');
        e.target.checked = !e.target.checked;
        return;
      }
    }
    state.off = e.target.checked ? state.off.filter((x) => x !== id) : [...state.off, id];
    row.classList.toggle('is-off', !e.target.checked);
    commit();
  });
  list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mv]');
    if (!btn) return;
    const id = btn.closest('.ce-row').dataset.id;
    const i = state.order.indexOf(id);
    const j = i + Number(btn.dataset.mv);
    if (j < 0 || j >= state.order.length) return;
    [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
    render();
    list.querySelector(`[data-id="${id}"] [data-mv="${btn.dataset.mv}"]`)?.focus();
    commit();
  });

  // Ziehen am Griff: Zeile folgt dem Finger, die Liste ordnet sich live um, am Rand scrollt sie mit.
  list.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.ce-grip');
    if (!grip || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const row = grip.closest('.ce-row');
    row.classList.add('is-drag');
    let lastY = e.clientY;
    let raf = 0;

    const place = () => {
      const rows = [...list.children].filter((r) => r !== row);
      const before = rows.find((r) => { const b = r.getBoundingClientRect(); return lastY < b.top + b.height / 2; });
      if (before) { if (row.nextSibling !== before) list.insertBefore(row, before); }
      else if (list.lastChild !== row) list.appendChild(row);
    };
    const tick = () => {
      const b = body.getBoundingClientRect();
      const edge = 48;
      const dy = lastY < b.top + edge ? -(b.top + edge - lastY) : lastY > b.bottom - edge ? lastY - (b.bottom - edge) : 0;
      if (dy) { body.scrollTop += Math.max(-18, Math.min(18, dy / 3)); place(); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onMove = (ev) => { if (ev.pointerId !== e.pointerId) return; ev.preventDefault(); lastY = ev.clientY; place(); };
    const onUp = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      row.classList.remove('is-drag');
      const next = [...list.children].map((r) => r.dataset.id);
      if (next.join() !== state.order.join()) { state.order = next; commit(); }
      if (!isCardLayout(tab)) render(); else if (list.firstChild) { state = cardLayoutOf(tab, state); render(); }
    };
    // Am Dokument statt am Griff: Das Umhängen der Zeile im DOM hebt eine Pointer-Capture auf.
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  });
}

export { STD_COLUMNS };
