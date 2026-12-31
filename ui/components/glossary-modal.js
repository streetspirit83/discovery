/**
 * Glossar (seit 23.12.2026, David/Mira): ein zentrales Fenster mit Suche und Gruppen. Zwei Zugänge: i-Knopf in der oberen
 * Leiste (`#btn-glossary`) und langes Drücken auf einen Spaltenkopf, dann steht der passende Eintrag aufgeklappt oben.
 * Inhalte und Suche: lib/glossary.js.
 */
import { icons } from '../lib/icons.js?v=20261204b';
import { GLOSSARY, GLOSSARY_GROUPS, glossaryById, glossaryByKey, columnEntries, searchGlossary } from '../lib/glossary.js?v=20261231zc';

import { formationFigure } from './formation-figure.js?v=20261231zc';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

const entryHtml = (x, open) => `<details class="gl-item" data-gl="${esc(x.id)}"${open ? ' open' : ''}>
  <summary><span class="gl-head"><b>${esc(x.term)}</b><small>${esc(x.name)}</small></span><span class="gl-chev" aria-hidden="true">${icons.chevronDown}</span></summary>
  <div class="gl-text">
    ${x.fig ? formationFigure(x.fig) : ''}<p>${esc(x.short)}</p>
    ${[['book', 'Lehrbuch'], ['seen', 'Gemessen'], ['mark', 'Marke'], ['void', 'Hinfällig']].map(([k, l]) => (x[k] ? `<p><b>${l}</b> ${esc(x[k])}</p>` : '')).join('')}
    ${x.read ? `<p><b>Lesen</b> ${esc(x.read)}</p>` : ''}
    ${x.warn ? `<p class="gl-warn"><b>Achtung</b> ${esc(x.warn)}</p>` : ''}
    ${x.calc?.length ? `<div class="gl-calc"><b>Berechnung</b><ul>${x.calc.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
    ${x.rel.length ? `<div class="gl-rel"><span>Verwandt</span>${x.rel.map(glossaryById).filter(Boolean).map((r) => `<button type="button" class="gl-chip" data-gl-go="${r.id}">${esc(r.term)}</button>`).join('')}</div>` : ''}
  </div></details>`;

/**
 * `id` = Eintrag direkt öffnen (langes Drücken auf Kacheln).
 * @param {{ columns?: {key,label,title,view}[], column?: {key,label,title}|null }} o  `column` = lange gedrückter Spaltenkopf
 */
export function openGlossary({ columns = [], column = null, id = null } = {}) {
  document.getElementById('glossary-overlay')?.remove();
  const entries = [...GLOSSARY, ...columnEntries(column ? [...columns, column] : columns)];
  const back = document.activeElement;
  let group = null, query = '';

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'glossary-overlay';
  overlay.innerHTML = `<div class="modal glossary-modal" role="dialog" aria-modal="true" aria-label="Glossar" tabindex="-1">
      <div class="modal-header"><h2>${icons.info} Glossar</h2><button type="button" class="icon-btn" data-gl-close aria-label="Schließen">${icons.xMark}</button></div>
      <div class="gl-tools">
        <label class="gl-search">${icons.search}<input type="search" placeholder="Begriff suchen…" aria-label="Glossar durchsuchen" autocomplete="off" spellcheck="false"></label>
        <div class="gl-groups" role="group" aria-label="Themen">${[{ key: '', label: 'Alle' }, ...GLOSSARY_GROUPS].map((g) => `<button type="button" class="gl-chip" data-gl-group="${g.key}">${g.label}</button>`).join('')}</div>
      </div>
      <div class="modal-body gl-body" aria-live="polite"></div>
    </div>`;
  document.body.appendChild(overlay);
  const body = overlay.querySelector('.gl-body'), input = overlay.querySelector('input');

  const render = (openId = null) => {
    overlay.querySelectorAll('[data-gl-group]').forEach((b) => {
      const on = (b.dataset.glGroup || null) === group;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const list = searchGlossary(entries, query, group);
    let last = null;
    body.innerHTML = list.map((x) => {
      const head = !query && x.group !== last ? `<h3 class="gl-group">${GLOSSARY_GROUPS.find((g) => g.key === x.group).label}</h3>` : '';
      last = x.group;
      return head + entryHtml(x, x.id === openId || (!!query && list.length === 1));
    }).join('') || `<p class="gl-empty">Kein Eintrag zu „${esc(query)}“${group ? ' in diesem Thema' : ''}.</p>`;
    body.scrollTop = 0;
  };
  /** Eintrag aufklappen und nach oben holen; hebt Suche und Thema auf, damit er sicher sichtbar ist. */
  const goTo = (id) => {
    query = ''; input.value = ''; group = null;
    render(id);
    const el = [...body.querySelectorAll('[data-gl]')].find((d) => d.dataset.gl === id);
    if (!el) return;
    body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    el.classList.add('is-target');
  };

  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); back?.focus?.({ preventScroll: true }); };
  const onKey = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  // Nach langem Drücken liegt der Finger noch auf dem Schirm: erst ein neues Antippen im Fenster darf schliessen.
  let armed = false;
  overlay.addEventListener('pointerdown', (ev) => { armed = ev.target === overlay; });
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) { if (armed) close(); return; }
    if (ev.target.closest('[data-gl-close]')) { close(); return; }
    const go = ev.target.closest('[data-gl-go]');
    if (go) { goTo(go.dataset.glGo); return; }
    const g = ev.target.closest('[data-gl-group]');
    if (g) { group = g.dataset.glGroup || null; render(); }
  });
  input.addEventListener('input', () => { query = input.value.trim(); render(); });

  const hit = id ? glossaryById(id) : column && (glossaryByKey(column.key) ?? entries.find((x) => x.keys.includes(column.key)));
  if (hit) goTo(hit.id); else render();
  overlay.querySelector('.modal').focus({ preventScroll: true });
}
