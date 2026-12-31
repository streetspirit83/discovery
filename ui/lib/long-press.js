/**
 * Langes Drücken (500 ms) bzw. Rechtsklick auf Elemente mit `selector` innerhalb von `root` (seit 31.12.2026): ruft `fn(element)`, der folgende Klick zählt nicht.
 */
export function bindLongPress(root, selector, fn) {
  let timer = null, x = 0, y = 0, fired = 0;
  const clear = () => { clearTimeout(timer); timer = null; }, go = (el) => { fired = Date.now(); navigator.vibrate?.(15); fn(el); };
  root.addEventListener('pointerdown', (e) => {
    clear(); const el = e.target.closest(selector); if (!el || e.button) return;
    x = e.clientX; y = e.clientY; fired = 0; timer = setTimeout(() => { timer = null; go(el); }, 500);
  });
  root.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - x, e.clientY - y) > 8) clear(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(t, clear);
  root.addEventListener('contextmenu', (e) => { const el = e.target.closest(selector); if (!el) return; e.preventDefault(); clear(); if (Date.now() - fired > 900) go(el); });
  root.addEventListener('click', (e) => { if (fired && Date.now() - fired < 1500 && e.target.closest(selector)) { e.preventDefault(); e.stopImmediatePropagation(); } fired = 0; }, true);
}
/** Glossar-Eintrag öffnen; app.js hört darauf. */
export const askGlossary = (id) => document.dispatchEvent(new CustomEvent('discovery:glossary', { detail: { id } }));
