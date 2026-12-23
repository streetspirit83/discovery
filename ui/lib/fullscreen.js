/**
 * Vollbild für Matrix-Grafiken, Karten, Treemaps und Bäume (seit 20.12.2026).
 *
 * Ein Knopf (Lucide maximize) wird automatisch in jede passende Grafik gesetzt — per MutationObserver, auch nach jeder
 * Neuzeichnung der Modals. Vollbild = die Karte selbst wird `position:fixed` über den ganzen Bildschirm gelegt (Klasse
 * `.is-fs`), sie bleibt also im DOM ihres Modals und alle Klicks, Zoom und Auswahl laufen unverändert weiter. Weil die Modals
 * ihren Inhalt bei Interaktionen neu einsetzen, merkt sich das Modul den Schlüssel der Karte und setzt das Vollbild nach
 * jeder Neuzeichnung wieder. Escape oder der Knopf beenden es. Grafiken mit Pixelmassen (Treemaps aus d3) hören auf das
 * Fenster-Ereignis `discovery:fs` und zeichnen neu.
 *
 * Neue Grafik: Selektor in TARGETS eintragen (sel = Karte, head = wo der Knopf hinkommt, sonst oben rechts).
 * Shadow DOM (Portfolio) regelt sein Vollbild selbst.
 */
import { icons } from './icons.js?v=20261220a';

const TARGETS = [
  { sel: '.zs', head: '.zs-tools' },                         // alle Zoom-Scatter: RSI · Sentiment, ATH, Trend, Umkehr, Kursziele, Sektor-Korr., Ranking-Matrix, Analysten-Mapping
  { sel: '.sm-card:not(.zs)', head: '.sm-card__head' },      // EPS-Wachstum vs. %S200
  { sel: 'section.sm', head: '.sm-head' },                    // Setup-Matrix, Sub-Sektor-Heatmap
  { sel: '.sx-wrap', head: '.sx-corner' },                    // Signal-Matrix
  { sel: '.crad:not(.is-closed):not(.smap-outcard)', head: '.crad-ctl' }, // Cluster-Rad
  { sel: '.smap-cols', head: '.smap-root > span' },           // Sektor-Map: Baum (+ Detail rechts)
  { sel: '.md-tmbox', head: '.md-bcrow' },                    // Markets › Markt: Treemap
  { sel: '.dynm:not(.is-closed)', head: '.dynm-ctl' },        // Briefing › Heute: Dynamik-Matrix
  { sel: '.cb-sec--tree', head: '.cb-sec-head' },             // Vergleich: Treemap
];
const ALL = TARGETS.map((t) => t.sel).join(',');

let active = null;          // { key }
let scanT = 0;

const keyOf = (el, i) => {
  const t = TARGETS[i];
  const same = [...document.querySelectorAll(t.sel)];
  return `${i}|${el.dataset.zs ?? el.getAttribute('aria-label') ?? ''}|${same.indexOf(el)}`;
};

function button(on) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'icon-btn fs-btn';
  b.dataset.fsBtn = '';
  const label = on ? 'Vollbild beenden' : 'Vollbild';
  b.title = label; b.setAttribute('aria-label', label);
  b.innerHTML = on ? icons.minimize : icons.maximize;
  return b;
}

function decorate(el, i) {
  const t = TARGETS[i];
  const on = el.classList.contains('is-fs');
  let b = el.querySelector(':scope [data-fs-btn]');
  if (b && b.closest(ALL) !== el) b = null;                   // Knopf einer inneren Grafik
  if (b) {
    if (b.dataset.on !== String(on)) { const n = button(on); n.dataset.on = String(on); b.replaceWith(n); }
    return;
  }
  b = button(on); b.dataset.on = String(on);
  const head = t.head ? el.querySelector(t.head) : null;
  if (head && head.closest(ALL) === el) head.appendChild(b);
  else { b.classList.add('fs-btn--abs'); el.classList.add('fs-host'); el.appendChild(b); }
}

function scan() {
  scanT = 0;
  let found = false;
  TARGETS.forEach((t, i) => {
    for (const el of document.querySelectorAll(t.sel)) {
      if (el.parentElement?.closest(ALL)) continue;           // innere Grafik: nur die äussere bekommt den Knopf
      if (!el.offsetParent && !el.classList.contains('is-fs')) continue; // versteckt
      if (active && keyOf(el, i) === active.key) {
        found = true;
        if (!el.classList.contains('is-fs')) { el.classList.add('is-fs'); notify(el, true); }
      }
      decorate(el, i);
    }
  });
  if (active && !found) exit(false);
}

function notify(el, on) {
  window.dispatchEvent(new CustomEvent('discovery:fs', { detail: { el, on } }));
}

function enter(el) {
  const i = TARGETS.findIndex((t) => el.matches(t.sel));
  if (i < 0) return;
  document.querySelectorAll('.is-fs').forEach((x) => x.classList.remove('is-fs'));
  active = { key: keyOf(el, i) };
  el.classList.add('is-fs');
  document.documentElement.classList.add('fs-open');
  decorate(el, i);
  el.scrollTop = 0;
  notify(el, true);
}

function exit(redraw = true) {
  const el = document.querySelector('.is-fs');
  active = null;
  document.documentElement.classList.remove('fs-open');
  if (!el) return;
  el.classList.remove('is-fs');
  const i = TARGETS.findIndex((t) => el.matches(t.sel));
  if (i >= 0) decorate(el, i);
  if (redraw) { el.scrollIntoView({ block: 'nearest' }); notify(el, false); }
}

/** Einmal beim Start aufrufen. */
export function initFullscreen() {
  if (typeof document === 'undefined' || document.documentElement.dataset.fsInit) return;
  document.documentElement.dataset.fsInit = '1';
  new MutationObserver(() => { if (!scanT) scanT = requestAnimationFrame(scan); })
    .observe(document.body, { childList: true, subtree: true });
  // Capture: vor den Klick-Delegationen der Modals, damit der Knopf dort nichts auslöst.
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-fs-btn]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const el = b.closest(ALL);
    if (!el) return;
    if (el.classList.contains('is-fs')) exit(); else enter(el);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !active) return;
    e.preventDefault(); e.stopImmediatePropagation();
    exit();
  }, true);
  scan();
}

/** Liegt `el` gerade im Vollbild? (für Grafiken, die ihre Höhe selbst rechnen) */
export const inFullscreen = (el) => !!el?.closest?.('.is-fs');
