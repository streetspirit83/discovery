/**
 * Schutz gegen durchfallende Tipps (seit 28.12.2026). Viele Knöpfe handeln schon bei `pointerup`. Verschwindet dabei ein Fenster,
 * schickt der Browser am Handy danach noch mousedown/click an das, was jetzt unter dem Finger liegt, z. B. das Ansichts-Dropdown
 * unter dem ✕. Deshalb: Hat sich zwischen Aufsetzen und Loslassen die oberste Ebene (Fenster, Sheet, App) an dieser Stelle
 * geändert, wird der Rest des Tipps verworfen. Gilt nur für Touch; eine Maus löst keine nachgereichten Ereignisse aus.
 */
const layerAt = (x, y) => {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  let n = el;
  while (n.parentElement && n.parentElement !== document.body) n = n.parentElement;
  return n;
};

export function initTapGuard() {
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0], from = layerAt(t.clientX, t.clientY);
    // Direkt am Ziel (im Shadow DOM am inneren): Wird es bei pointerup aus dem DOM genommen, kommt touchend oben nie an.
    e.composedPath()[0].addEventListener('touchend', (ev) => {
      const p = ev.changedTouches[0];
      if (p && ev.cancelable && layerAt(p.clientX, p.clientY) !== from) ev.preventDefault();
    }, { once: true, passive: false });
  }, { capture: true, passive: true });
}
