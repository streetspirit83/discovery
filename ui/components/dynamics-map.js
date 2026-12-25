/**
 * Dynamik-Matrix (seit 23.12.2026, Briefing › Heute, unter der Ampel, zugeklappt): das ganze Universum als Punkte.
 * x = Abstand zum VWAP in ATR, y = relatives Volumen (log, 1 = Markt normal), Farbe = Stufe des Momentum-Einstiegs
 * (seit 23.12.2026 abends, vorher Bias; dieselbe Rechnung wie die Spalte „ME“). Titel ohne Einstieg bleiben klein und grau.
 * Rahmen ziehen = Auswahl, tippen = nächster Titel, „In Tabelle öffnen“ gibt die Auswahl weiter.
 * Zoom (seit 23.12.2026): zwei Finger (spreizen und schieben), Strg + Mausrad bzw. Trackpad, im Vollbild Mausrad, oder Lupe +/−;
 * mit gezogenem Rahmen zoomt Lupe + genau dorthin. Achsen, Punktgrösse und Namen passen sich dem Ausschnitt an; ohne Auswahl
 * öffnet „In Tabelle öffnen“ dann den Ausschnitt.
 *
 * Das Briefing zeichnet seinen Inhalt per innerHTML neu; der Zustand liegt deshalb hier in `createDynamicsMap`, `mount(root)`
 * hängt die Grafik nach jeder Neuzeichnung wieder ein. Punkt: { id, sym, name, sector, change, dist, rel, me: { level, score }, hit }.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { DYN } from '../lib/live-dynamics.js?v=20261225c';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const sg = (v, d) => `${v > 0 ? '+' : ''}${nf(v, d)}`;
const ZOOM_MAX = 24;
const L = 34, R = 8, T = 8, B = 36, XM = 0.62, Y0 = 0.22, Y1 = 7.6, RING_MAX = 60, X_FULL = 2 * XM;
/** Farbstufen in Zeichenreihenfolge der Legende: [Beschriftung, Farbtoken, Deckkraft]. */
const TONES = { strong: ['stark', '--pos', 1], good: ['gut', '--pos', 0.55], near: ['nahe', '--warn', 1], lurk: ['lauert', '--ai', 1], none: ['kein Einstieg', '--muted', 0.4] };
const RANK = ['none', 'lurk', 'near', 'good', 'strong'];
const lvl = (p) => (TONES[p.me?.level] ? p.me.level : 'none');

/** Rahmenplatz im Briefing; Inhalt nur, wenn aufgeklappt. */
export const dynamicsSlot = () => '<section class="bf-section dynm" data-dynm aria-label="Dynamik-Matrix"></section>';

/**
 * @param {{ load:(force:boolean)=>Promise<{points:object[], note:string, error?:string}>, onShow:(hits:object[])=>void, onOpen:(hit:object)=>void }} o
 */
export function createDynamicsMap(o) {
  const st = { open: false, sector: '', view: null, sel: null, tap: null, data: null, loading: false, err: null };
  let root = null, ro = null, drag = null, pinch = null, W = 0, H = 0;
  const fingers = new Map();
  const $ = (s) => root?.querySelector(s);
  const all = () => (st.data?.points ?? []).filter((p) => !st.sector || p.sector === st.sector);
  const inSel = (p) => { const s = st.sel, x = clampX(p.dist), y = clampY(p.rel); return x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1; };
  const chosen = () => (st.sel ? all().filter(inSel) : []);
  const clampX = (v) => Math.max(-XM, Math.min(XM, v));
  const clampY = (v) => Math.log(Math.max(Y0, Math.min(Y1, v)));
  const lo = Math.log(Y0), hi = Math.log(Y1);
  const FULL = { x0: -XM, x1: XM, y0: lo, y1: hi };          // x in ATR, y = ln(Volumen)
  const V = () => st.view ?? FULL;
  const lx = (x) => L + ((x - V().x0) / (V().x1 - V().x0)) * (W - L - R);
  const ly = (y) => T + ((V().y1 - y) / (V().y1 - V().y0)) * (H - T - B);
  const px = (v) => lx(clampX(v));
  const py = (v) => ly(clampY(v));
  const ix = (x) => V().x0 + ((x - L) / (W - L - R)) * (V().x1 - V().x0);
  const iy = (y) => V().y1 - ((y - T) / (H - T - B)) * (V().y1 - V().y0);
  const visible = () => { const v = V(); return all().filter((p) => { const x = clampX(p.dist), y = clampY(p.rel); return x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1; }); };
  const level = () => (st.view ? X_FULL / (st.view.x1 - st.view.x0) : 1);

  /** Ausschnitt setzen: nie über die volle Karte hinaus, höchstens `ZOOM_MAX`-fach. */
  function setView(v) {
    const fit = (a, b, lim0, lim1) => {
      const full = lim1 - lim0, w = Math.max(full / ZOOM_MAX, Math.min(full, b - a));
      const s = Math.max(lim0, Math.min(lim1 - w, (a + b) / 2 - w / 2));
      return [s, s + w];
    };
    const [x0, x1] = fit(v.x0, v.x1, FULL.x0, FULL.x1), [y0, y1] = fit(v.y0, v.y1, FULL.y0, FULL.y1);
    st.view = x1 - x0 > X_FULL * 0.99 && y1 - y0 > (hi - lo) * 0.99 ? null : { x0, x1, y0, y1 };
    zoomState();
  }
  /** Um den Faktor f zoomen; der Datenpunkt unter (x, y) bleibt stehen. */
  function zoomAt(f, x = (L + W - R) / 2, y = (T + H - B) / 2) {
    const v = V(), cx = ix(x), cy = iy(y);
    setView({ x0: cx - (cx - v.x0) / f, x1: cx + (v.x1 - cx) / f, y0: cy - (cy - v.y0) / f, y1: cy + (v.y1 - cy) / f });
    draw(); status();
  }
  function zoomState() {
    for (const k of ['out', 'reset']) { const b = $(`[data-dynm-${k}]`); if (b) b.disabled = !st.view; }
  }

  function shell() {
    const sectors = [...new Set((st.data?.points ?? []).map((p) => p.sector).filter(Boolean))].sort();
    if (st.sector && !sectors.includes(st.sector)) st.sector = '';
    root.classList.toggle('is-closed', !st.open);
    root.innerHTML = `<div class="dynm-head">
        <button type="button" class="dynm-toggle" data-dynm-toggle aria-expanded="${st.open}">
          <span class="dynm-chev">${icons.chevronRight}</span><span class="dynm-title">Dynamik-Matrix</span>
          <span class="mb-tag">${st.open ? '' : 'VWAP · Volumen · Einstieg'}</span></button>
        ${st.open ? `<span class="dynm-ctl"><button type="button" class="icon-btn" data-dynm-in title="Hineinzoomen (mit Rahmen: genau dorthin)" aria-label="Hineinzoomen">${icons.zoomIn}</button><button type="button" class="icon-btn" data-dynm-out title="Herauszoomen" aria-label="Herauszoomen"${st.view ? '' : ' disabled'}>${icons.zoomOut}</button><button type="button" class="icon-btn${st.loading ? ' is-busy' : ''}" data-dynm-reload title="Neu laden" aria-label="Dynamik neu laden">${icons.refreshCw}</button></span>` : ''}
      </div>
      ${st.open ? `<div class="dynm-body">
        <div class="dynm-row"><span class="dynm-note">${esc(st.err ? `Abruf fehlgeschlagen: ${st.err}` : st.data ? st.data.note : 'Lade Kurse …')}</span>
          <select class="bf-pick" data-dynm-sector aria-label="Sektor"><option value="">Alle Sektoren</option>${sectors.map((s) => `<option${s === st.sector ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        <canvas class="dynm-plot" role="img"></canvas>
        <div class="dynm-leg" data-dynm-leg></div>
        <div class="dynm-row dynm-act"><span class="dynm-sel" aria-live="polite"></span>
          <button type="button" class="btn btn-sm btn-secondary" data-dynm-reset${st.view ? '' : ' disabled'} title="Ganze Karte zeigen">Gesamt</button>
          <button type="button" class="btn btn-sm btn-secondary" data-dynm-clear>Leeren</button>
          <button type="button" class="btn btn-sm btn-primary" data-dynm-show>In Tabelle öffnen</button></div>
      </div>` : ''}`;
    ro?.disconnect();
    const cv = $('canvas');
    if (cv) { ro = new ResizeObserver(() => draw()); ro.observe(cv); wire(cv); status(); }
  }

  /** Legende mit Anzahl je Stufe im sichtbaren Ausschnitt. */
  function legend() {
    const el = $('[data-dynm-leg]');
    if (!el) return;
    const n = {};
    for (const p of visible()) n[lvl(p)] = (n[lvl(p)] ?? 0) + 1;
    el.innerHTML = `<span>Momentum-Einstieg:</span>${Object.entries(TONES).map(([key, [label, tone, a]]) => `<span class="dynm-key"><i style="background:var(${tone});opacity:${a}"></i>${label} ${nf(n[key] ?? 0)}</span>`).join('')}`;
  }

  function status(msg) {
    legend();
    const el = $('.dynm-sel');
    if (!el) return;
    const n = chosen().length, p = st.tap;
    if (msg) el.textContent = msg;
    else if (p) el.innerHTML = `<button type="button" class="dynm-open" data-dynm-open><b>${esc(p.sym)}</b> ${p.change == null ? '' : `${sg(p.change, 1)} % · `}${nf(p.rel, 1)}× · ${lvl(p) === 'none' ? 'kein Einstieg' : `Einstieg ${TONES[lvl(p)][0]} (${nf(p.me.score)})`}</button>`;
    else el.textContent = st.sel ? `${nf(n)} Titel gewählt` : st.view ? `${nf(visible().length)} Titel im Ausschnitt` : `${nf(all().length)} Titel · Rahmen ziehen`;
  }

  function draw() {
    const cv = $('canvas');
    if (!cv || !cv.clientWidth) return;
    const q = window.devicePixelRatio || 1, g = cv.getContext('2d'), css = getComputedStyle(cv);
    const c = (k) => css.getPropertyValue(k).trim();
    const C = { pos: c('--pos'), warn: c('--warn'), ai: c('--ai'), muted: c('--muted'), text: c('--text'), bg: c('--sheet-bg'), band: c('--surface-3'), line: c('--border'), accent: c('--accent') };
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * q); cv.height = Math.round(H * q);
    g.setTransform(q, 0, 0, q, 0, 0);
    const font = css.fontFamily;
    g.font = `12px ${font}`; g.lineWidth = 1;
    const v = V(), zoomed = !!st.view;
    const clip = () => { g.save(); g.beginPath(); g.rect(L, T, W - L - R, H - T - B); g.clip(); };
    clip();
    g.globalAlpha = 0.45; g.fillStyle = C.band; g.fillRect(L, T, W - L - R, py(DYN.loud) - T);
    g.restore(); g.globalAlpha = 1;
    g.strokeStyle = C.line; g.fillStyle = C.muted; g.textAlign = 'right';
    // Volumen: runde Werte, im Ausschnitt so viele, wie Platz haben (wichtige zuerst).
    const ys = [];
    for (const t of zoomed ? [1, 2, 0.5, 4, 1.5, 3, 0.3, 0.7, 6, 5, 0.4, 2.5, 0.8, 0.6, 1.2, 0.9, 1.1, 1.3, 1.4, 1.7, 3.5, 7] : [0.5, 1, 2, 4]) {
      const l = Math.log(t);
      if (l >= v.y0 && l <= v.y1 && ys.every((u) => Math.abs(ly(l) - ly(Math.log(u))) >= 28)) ys.push(t);
    }
    for (const t of ys) {
      g.globalAlpha = t === 1 ? 1 : 0.5;
      g.beginPath(); g.moveTo(L, py(t)); g.lineTo(W - R, py(t)); g.stroke();
      g.globalAlpha = 1; g.fillText(`${nf(t, t % 1 ? 1 : 0)}×`, L - 5, py(t) + 4);
    }
    if (v.x0 < 0 && v.x1 > 0) { g.strokeStyle = C.muted; g.beginPath(); g.moveTo(px(0), T); g.lineTo(px(0), H - B); g.stroke(); }
    g.textAlign = 'center';
    const step = zoomed ? [0.01, 0.02, 0.05, 0.1, 0.2].find((d) => (d / (v.x1 - v.x0)) * (W - L - R) >= 52) ?? 0.2 : 0.2;
    for (let i = Math.ceil(v.x0 / step - 1e-6); i * step <= v.x1 + 1e-9; i++) g.fillText(i ? sg(i * step, step < 0.1 ? 2 : 1) : 'VWAP', Math.min(lx(i * step), W - 16), H - B + 15);
    g.fillText('Abstand zum VWAP in ATR', (L + W - R) / 2, H - 4);

    const pts = visible(), pick = st.sel ? new Set(chosen()) : null, few = zoomed && pts.length <= RING_MAX;
    const k = Math.min(1.6, 1 + Math.log2(level()) * 0.2);        // Punkte wachsen im Zoom sanft mit
    const fill = { strong: C.pos, good: C.pos, near: C.warn, lurk: C.ai, none: C.muted };
    const rank = (p) => RANK.indexOf(lvl(p));
    clip();
    for (const p of pts.slice().sort((a, b) => rank(a) - rank(b))) {
      const key = lvl(p), chosenOne = pick?.has(p);
      const rad = key === 'none' ? (chosenOne ? 2.8 : 2) : p.rel >= DYN.loud ? 4.6 : 3.2;
      const x = px(p.dist), y = py(p.rel);
      const f = pick && !chosenOne ? 0.18 : 1;
      if (key !== 'none') { g.globalAlpha = f; g.fillStyle = C.bg; g.beginPath(); g.arc(x, y, (rad + 0.8) * k, 0, 7); g.fill(); }
      g.globalAlpha = f * TONES[key][2]; g.fillStyle = fill[key]; g.beginPath(); g.arc(x, y, rad * k, 0, 7); g.fill();
    }
    g.restore();
    // Symbole ohne Überlappung: erst Titel mit Einstieg, dann die auffälligsten.
    g.globalAlpha = 1; g.font = `500 12px ${font}`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = C.bg; g.fillStyle = C.text;
    const w8 = (p) => p.rel * (0.3 + Math.abs(p.dist)), used = [];
    const names = (pick?.size ? [...pick] : pts.filter((p) => few || (lvl(p) !== 'none' && p.rel >= 1) || p.rel >= DYN.loud || Math.abs(p.dist) > 0.35 || level() >= 4)).sort((a, b) => rank(b) - rank(a) || w8(b) - w8(a));
    for (const p of names) {
      if (used.length >= (W < 500 ? 12 : 30) * (zoomed ? 2 : 1)) break;
      const w = g.measureText(p.sym).width, y = py(p.rel) + 4;
      let x = px(p.dist) + 8 * k;
      if (x + w > W - 2) x -= w + 16 * k;
      if (used.some((u) => x < u[0] + u[2] + 4 && x + w + 4 > u[0] && Math.abs(y - u[1]) < 13)) continue;
      used.push([x, y, w]); g.strokeText(p.sym, x, y); g.fillText(p.sym, x, y);
    }
    g.lineWidth = 2; g.strokeStyle = C.accent;
    clip();
    if (st.sel) { const s = st.sel, x0 = lx(s.x0), x1 = lx(s.x1), y0 = ly(s.y1), y1 = ly(s.y0); g.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    if (st.tap) { g.beginPath(); g.arc(px(st.tap.dist), py(st.tap.rel), 9 * k, 0, 7); g.stroke(); }
    g.restore();
    cv.setAttribute('aria-label', `${pts.length} Titel nach Abstand zum VWAP und relativem Volumen, Farbe nach Momentum-Einstieg`);
  }

  function wire(cv) {
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(L, Math.min(W - R, e.clientX - r.left)), Math.max(T, Math.min(H - B, e.clientY - r.top))]; };
    const mid = () => {
      const [a, b] = [...fingers.values()], r = cv.getBoundingClientRect();
      return { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    fingers.clear(); pinch = null;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || !st.data) return;
      cv.setPointerCapture?.(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {                                   // zweiter Finger: Zoom statt Rahmen, alte Auswahl bleibt
        if (drag) { st.sel = drag.sel; st.tap = drag.tap; }
        drag = null; pinch = mid(); draw(); status();
      } else if (fingers.size === 1) {
        drag = Object.assign(at(e), { sel: st.sel, tap: st.tap }); st.sel = st.tap = null; draw(); status();
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) {
        if (fingers.size < 2) return;
        const m = mid(), v = V(), dx = ix(pinch.x) - ix(m.x), dy = iy(pinch.y) - iy(m.y), f = m.d / pinch.d;
        pinch = m;
        if (st.view || f > 1) { setView({ x0: v.x0 + dx, x1: v.x1 + dx, y0: v.y0 + dy, y1: v.y1 + dy }); zoomAt(f, m.x, m.y); }
        return;
      }
      if (!drag) return;
      const p = at(e);
      if (!st.sel && Math.hypot(p[0] - drag[0], p[1] - drag[1]) < 8) return;
      st.sel = { x0: ix(Math.min(p[0], drag[0])), x1: ix(Math.max(p[0], drag[0])), y0: iy(Math.max(p[1], drag[1])), y1: iy(Math.min(p[1], drag[1])) };
      draw(); status();
    });
    const lift = (e) => {
      fingers.delete(e.pointerId);
      if (pinch) { if (!fingers.size) pinch = null; return; }     // der letzte Finger nach dem Zoom zieht keinen Rahmen
      if (drag && !st.sel && e.type === 'pointerup') {
        let best = 22;
        for (const p of visible()) { const d = Math.hypot(px(p.dist) - drag[0], py(p.rel) - drag[1]); if (d < best) { best = d; st.tap = p; } }
      }
      drag = null; draw(); status();
    };
    cv.addEventListener('pointerup', lift);
    cv.addEventListener('pointercancel', lift);
    // Mausrad nur mit Strg/Trackpad-Geste oder im Vollbild, sonst scrollt das Briefing.
    cv.addEventListener('wheel', (e) => {
      if (!st.data || !(e.ctrlKey || e.metaKey || root.classList.contains('is-fs'))) return;
      e.preventDefault();
      const [x, y] = at(e);
      zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * 0.008), x, y);
    }, { passive: false });
  }

  async function refresh(force = false) {
    if (!st.open || st.loading) return;
    st.loading = true;
    $('[data-dynm-reload]')?.classList.add('is-busy');
    try { st.data = await o.load(force); st.err = null; }
    catch (e) { st.err = e?.message ?? String(e); }
    st.loading = false;
    if (st.tap) st.tap = st.data?.points.find((p) => p.id === st.tap.id) ?? null;
    drag = null;
    if (root?.isConnected) shell();
  }

  return {
    /** Nach jeder Neuzeichnung des Briefings aufrufen. */
    mount(body) { root = body.querySelector('[data-dynm]'); drag = null; if (root) shell(); else ro?.disconnect(); },
    refresh,
    get isOpen() { return st.open && !!root?.isConnected; },
    /** Klick-Delegation des Modals; true = erledigt. */
    click(e) {
      if (!e.target.closest('[data-dynm]')) return false;
      if (e.target.closest('[data-dynm-toggle]')) { st.open = !st.open; shell(); if (st.open) refresh(); }
      else if (e.target.closest('[data-dynm-reload]')) refresh(true);
      else if (e.target.closest('[data-dynm-in]')) {
        if (st.sel) { setView(st.sel); st.sel = null; draw(); status(); }
        else if (st.tap) zoomAt(2, px(st.tap.dist), py(st.tap.rel));
        else zoomAt(2);
      } else if (e.target.closest('[data-dynm-out]')) zoomAt(0.5);
      else if (e.target.closest('[data-dynm-reset]')) { st.view = null; zoomState(); draw(); status(); }
      else if (e.target.closest('[data-dynm-clear]')) { st.sel = st.tap = null; draw(); status(); }
      else if (e.target.closest('[data-dynm-open]')) { if (st.tap) o.onOpen(st.tap.hit); }
      else if (e.target.closest('[data-dynm-show]')) {
        const hits = st.tap ? [st.tap.hit] : (st.sel ? chosen() : st.view ? visible() : []).map((p) => p.hit);
        if (hits.length) o.onShow(hits); else status('Erst einen Rahmen um Titel ziehen');
      }
      return true;
    },
    change(e) {
      const s = e.target.closest?.('[data-dynm-sector]');
      if (s) { st.sector = s.value; st.tap = null; draw(); status(); }
    },
    destroy() { ro?.disconnect(); root = null; },
  };
}
