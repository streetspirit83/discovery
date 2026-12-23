/**
 * Dynamik-Matrix (seit 23.12.2026, Briefing › Heute, unter der Ampel, zugeklappt): das ganze Universum als Punkte.
 * x = Abstand zum VWAP in ATR, y = relatives Volumen (log, 1 = Markt normal), Farbe = Bias-Score in sieben Stufen.
 * Ab `DYN.loud` und bei bis zu `RING_MAX` gewählten Titeln wird der Punkt zum Bias-Ring (Regime · Trend · Momentum wie `biasRingSVG`).
 * Rahmen ziehen = Auswahl, tippen = nächster Titel, „In Tabelle öffnen“ gibt die Auswahl weiter.
 *
 * Das Briefing zeichnet seinen Inhalt per innerHTML neu; der Zustand liegt deshalb hier in `createDynamicsMap`, `mount(root)`
 * hängt die Grafik nach jeder Neuzeichnung wieder ein. Punkt: { id, sym, name, sector, change, dist, rel, bias, hit }.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { DYN } from '../lib/live-dynamics.js?v=20261223a';
import { biasLabel } from '../lib/tv-sentiment.js?v=20260807a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const sg = (v, d) => `${v > 0 ? '+' : ''}${nf(v, d)}`;
const L = 34, R = 8, T = 8, B = 36, XM = 0.62, Y0 = 0.22, Y1 = 7.6, RING_MAX = 60;
const LEVELS = ['regime', 'trend', 'momentum'];
const alphaOf = (s) => { const a = Math.abs(s ?? 0); return a < 10 ? 0.4 : a >= 60 ? 1 : a >= 30 ? 0.6 : 0.32; };

/** Rahmenplatz im Briefing; Inhalt nur, wenn aufgeklappt. */
export const dynamicsSlot = () => '<section class="bf-section dynm" data-dynm aria-label="Dynamik-Matrix"></section>';

/**
 * @param {{ load:(force:boolean)=>Promise<{points:object[], note:string, error?:string}>, onShow:(hits:object[])=>void, onOpen:(hit:object)=>void }} o
 */
export function createDynamicsMap(o) {
  const st = { open: false, sector: '', sel: null, tap: null, data: null, loading: false, err: null };
  let root = null, ro = null, drag = null, W = 0, H = 0;
  const $ = (s) => root?.querySelector(s);
  const all = () => (st.data?.points ?? []).filter((p) => !st.sector || p.sector === st.sector);
  const inSel = (p) => { const s = st.sel, x = clampX(p.dist), y = clampY(p.rel); return x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1; };
  const chosen = () => (st.sel ? all().filter(inSel) : []);
  const clampX = (v) => Math.max(-XM, Math.min(XM, v));
  const clampY = (v) => Math.log(Math.max(Y0, Math.min(Y1, v)));
  const lo = Math.log(Y0), hi = Math.log(Y1);
  const px = (v) => L + ((clampX(v) + XM) / (2 * XM)) * (W - L - R);
  const py = (v) => T + ((hi - clampY(v)) / (hi - lo)) * (H - T - B);
  const ix = (x) => ((x - L) / (W - L - R)) * 2 * XM - XM;
  const iy = (y) => hi - ((y - T) / (H - T - B)) * (hi - lo);

  function shell() {
    const sectors = [...new Set((st.data?.points ?? []).map((p) => p.sector).filter(Boolean))].sort();
    if (st.sector && !sectors.includes(st.sector)) st.sector = '';
    root.classList.toggle('is-closed', !st.open);
    root.innerHTML = `<div class="dynm-head">
        <button type="button" class="dynm-toggle" data-dynm-toggle aria-expanded="${st.open}">
          <span class="dynm-chev">${icons.chevronRight}</span><span class="dynm-title">Dynamik-Matrix</span>
          <span class="mb-tag">${st.open ? '' : 'VWAP · Volumen · Bias'}</span></button>
        ${st.open ? `<span class="dynm-ctl"><button type="button" class="icon-btn${st.loading ? ' is-busy' : ''}" data-dynm-reload title="Neu laden" aria-label="Dynamik neu laden">${icons.refreshCw}</button></span>` : ''}
      </div>
      ${st.open ? `<div class="dynm-body">
        <div class="dynm-row"><span class="dynm-note">${esc(st.err ? `Abruf fehlgeschlagen: ${st.err}` : st.data ? st.data.note : 'Lade Kurse …')}</span>
          <select class="bf-pick" data-dynm-sector aria-label="Sektor"><option value="">Alle Sektoren</option>${sectors.map((s) => `<option${s === st.sector ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        <canvas class="dynm-plot" role="img"></canvas>
        <div class="dynm-leg"><span>Bias −100</span><span class="dynm-scale">${[-80, -45, -20, 0, 20, 45, 80].map((s) => `<i style="background:var(${Math.abs(s) < 10 ? '--muted' : s > 0 ? '--pos' : '--neg'});opacity:${alphaOf(s)}"></i>`).join('')}</span><span>+100</span>
          <span>Ring ab ${nf(DYN.loud, 1)}× Volumen: Regime · Trend · Momentum, ab oben im Uhrzeigersinn</span></div>
        <div class="dynm-row dynm-act"><span class="dynm-sel" aria-live="polite"></span>
          <button type="button" class="btn btn-sm btn-secondary" data-dynm-clear>Leeren</button>
          <button type="button" class="btn btn-sm btn-primary" data-dynm-show>In Tabelle öffnen</button></div>
      </div>` : ''}`;
    ro?.disconnect();
    const cv = $('canvas');
    if (cv) { ro = new ResizeObserver(() => draw()); ro.observe(cv); wire(cv); status(); }
  }

  function status(msg) {
    const el = $('.dynm-sel');
    if (!el) return;
    const n = chosen().length, p = st.tap;
    if (msg) el.textContent = msg;
    else if (p) el.innerHTML = `<button type="button" class="dynm-open" data-dynm-open><b>${esc(p.sym)}</b> ${p.change == null ? '' : `${sg(p.change, 1)} % · `}${nf(p.rel, 1)}× · Bias ${p.bias ? `${sg(p.bias.score, 0)}, ${esc(biasLabel(p.bias.score))}` : '–'}</button>`;
    else el.textContent = st.sel ? `${nf(n)} Titel gewählt` : `${nf(all().length)} Titel · Rahmen ziehen`;
  }

  function draw() {
    const cv = $('canvas');
    if (!cv || !cv.clientWidth) return;
    const q = window.devicePixelRatio || 1, g = cv.getContext('2d'), css = getComputedStyle(cv);
    const c = (k) => css.getPropertyValue(k).trim();
    const C = { pos: c('--pos'), neg: c('--neg'), muted: c('--muted'), text: c('--text'), bg: c('--sheet-bg'), band: c('--surface-3'), line: c('--border'), accent: c('--accent') };
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * q); cv.height = Math.round(H * q);
    g.setTransform(q, 0, 0, q, 0, 0);
    const font = css.fontFamily;
    g.font = `12px ${font}`; g.lineWidth = 1;
    g.globalAlpha = 0.45; g.fillStyle = C.band; g.fillRect(L, T, W - L - R, py(DYN.loud) - T); g.globalAlpha = 1;
    g.strokeStyle = C.line; g.fillStyle = C.muted; g.textAlign = 'right';
    for (const v of [0.5, 1, 2, 4]) {
      g.globalAlpha = v === 1 ? 1 : 0.5;
      g.beginPath(); g.moveTo(L, py(v)); g.lineTo(W - R, py(v)); g.stroke();
      g.globalAlpha = 1; g.fillText(`${nf(v, v < 1 ? 1 : 0)}×`, L - 5, py(v) + 4);
    }
    g.strokeStyle = C.muted; g.beginPath(); g.moveTo(px(0), T); g.lineTo(px(0), H - B); g.stroke();
    g.textAlign = 'center';
    for (const v of [-0.4, -0.2, 0, 0.2, 0.4]) g.fillText(v ? sg(v, 1) : 'VWAP', px(v), H - B + 15);
    g.fillText('Abstand zum VWAP in ATR', (L + W - R) / 2, H - 4);

    const pts = all(), pick = st.sel ? new Set(chosen()) : null;
    const ring = (p) => (pick && pick.size <= RING_MAX ? pick.has(p) : p.rel >= DYN.loud);
    const col = (s) => (Math.abs(s ?? 0) < 10 ? C.muted : s > 0 ? C.pos : C.neg);
    const mag = (p) => Math.abs(p.bias?.score ?? 0);
    for (const p of pts.slice().sort((a, b) => ring(a) - ring(b) || mag(a) - mag(b))) {
      const x = px(p.dist), y = py(p.rel), f = pick && !pick.has(p) ? 0.18 : 1, s = p.bias?.score;
      const dot = (r) => { g.globalAlpha = f * alphaOf(s); g.fillStyle = col(s); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      if (!ring(p)) { dot(2.1); continue; }
      g.globalAlpha = f; g.fillStyle = C.bg; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      g.lineWidth = 2.2;
      LEVELS.forEach((k, i) => {
        const d = p.bias?.dirs?.[k];
        g.globalAlpha = f * (d === 'up' || d === 'dn' ? 1 : 0.35);
        g.strokeStyle = d === 'up' ? C.pos : d === 'dn' ? C.neg : C.muted;
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
        g.beginPath(); g.arc(x, y, 4.8, a + 0.14, a + (2 * Math.PI) / 3 - 0.14); g.stroke();
      });
      dot(2.1);
    }
    // Symbole: nur die auffälligsten, ohne Überlappung.
    g.globalAlpha = 1; g.font = `500 12px ${font}`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = C.bg; g.fillStyle = C.text;
    const w8 = (p) => p.rel * (0.3 + Math.abs(p.dist)), used = [];
    const names = (pick?.size ? [...pick] : pts.filter((p) => p.rel >= DYN.loud || Math.abs(p.dist) > 0.35)).sort((a, b) => w8(b) - w8(a));
    for (const p of names) {
      if (used.length >= (W < 500 ? 12 : 30)) break;
      const w = g.measureText(p.sym).width, y = py(p.rel) + 4;
      let x = px(p.dist) + 8;
      if (x + w > W - 2) x -= w + 16;
      if (used.some((u) => x < u[0] + u[2] + 4 && x + w + 4 > u[0] && Math.abs(y - u[1]) < 13)) continue;
      used.push([x, y, w]); g.strokeText(p.sym, x, y); g.fillText(p.sym, x, y);
    }
    g.lineWidth = 2; g.strokeStyle = C.accent;
    if (st.sel) { const s = st.sel, x0 = px(s.x0), x1 = px(s.x1), y0 = py(Math.exp(s.y1)), y1 = py(Math.exp(s.y0)); g.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    if (st.tap) { g.beginPath(); g.arc(px(st.tap.dist), py(st.tap.rel), 9, 0, 7); g.stroke(); }
    cv.setAttribute('aria-label', `${pts.length} Titel nach Abstand zum VWAP und relativem Volumen, Farbe nach Bias`);
  }

  function wire(cv) {
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(L, Math.min(W - R, e.clientX - r.left)), Math.max(T, Math.min(H - B, e.clientY - r.top))]; };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || !st.data) return;
      cv.setPointerCapture?.(e.pointerId); drag = at(e); st.sel = st.tap = null; draw(); status();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = at(e);
      if (Math.hypot(p[0] - drag[0], p[1] - drag[1]) < 8) return;
      st.sel = { x0: ix(Math.min(p[0], drag[0])), x1: ix(Math.max(p[0], drag[0])), y0: iy(Math.max(p[1], drag[1])), y1: iy(Math.min(p[1], drag[1])) };
      draw(); status();
    });
    cv.addEventListener('pointerup', () => {
      if (drag && !st.sel) {
        let best = 22;
        for (const p of all()) { const d = Math.hypot(px(p.dist) - drag[0], py(p.rel) - drag[1]); if (d < best) { best = d; st.tap = p; } }
      }
      drag = null; draw(); status();
    });
    cv.addEventListener('pointercancel', () => { drag = null; });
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
      else if (e.target.closest('[data-dynm-clear]')) { st.sel = st.tap = null; draw(); status(); }
      else if (e.target.closest('[data-dynm-open]')) { if (st.tap) o.onOpen(st.tap.hit); }
      else if (e.target.closest('[data-dynm-show]')) {
        const hits = st.tap ? [st.tap.hit] : chosen().map((p) => p.hit);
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
