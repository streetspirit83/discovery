/**
 * Dynamik im Briefing › Heute (Fassung 2 seit 25.12.2026, Vorgabe David; Fassung 1 „Dynamik-Matrix“ vom 23.12.2026): das ganze Universum als Karte,
 * dazu aufklappbar „Fahrplan“ (Wechsel zwischen fünf Stufen); davor als eigener Abschnitt „Trends jetzt“ (Regeln, ohne KI). Stufen, Zeitstände und Trends: lib/dyn-stands.js.
 *
 * x = stärker/schwächer als der Markt (Tagesveränderung minus Median, in ATR), y = relatives Volumen (log, 1 = üblich), Farbe = Stufe des
 * Momentum-Einstiegs wie Spalte „ME“. Pfeile zeigen die Wanderung seit dem gewählten Stand (grün = stärker), auf der ganzen Karte nur die weitesten, im
 * Zoom und in einer Auswahl alle. Filter: Bucket, Sektor. Auswahl: Rahmen ziehen, Feldnamen antippen, Stufe oder Wechsel im Fahrplan, Fadenkreuz am Trend;
 * die Liste darunter zeigt sie, „In Tabelle öffnen“ gibt sie weiter. Titel antippen öffnet ihn.
 * Zoom: zwei Finger (spreizen und schieben), Strg + Mausrad bzw. Trackpad, im Vollbild Mausrad, oder Lupe +/−; mit gezogenem Rahmen zoomt Lupe + dorthin.
 * „Trends jetzt“ steht außerhalb der Karte davor und gilt für alle Titel, unabhängig von Bucket und Sektor der Karte; ein Trend öffnet seine Titel direkt in der Haupttabelle.
 * „Aktualisieren“ lädt Kurse neu und speichert einen Zeitstand (`load(true)`).
 *
 * Das Briefing zeichnet seinen Inhalt per innerHTML neu; der Zustand liegt deshalb hier in `createDynamicsMap`, `mount(root)` hängt alles wieder ein.
 * Punkt: { id, key, sym, name, sector, sub, bucket, focus, change, x, rel, me: { level, score }, hit }.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { DS, STAGES, stageOf, posIn, windowsOf, midStand, flowOf, trendsOf, timeLabel } from '../lib/dyn-stands.js?v=20261225k';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const sg = (v, d) => `${v > 0 ? '+' : ''}${nf(v, d)}`;
const ZOOM_MAX = 24;
const L = 34, R = 8, T = 8, B = 36, XM = 1.05, Y0 = 0.22, Y1 = 7.6, RING_MAX = 60, X_FULL = 2 * XM;
/** Farbstufen in Zeichenreihenfolge der Legende: [Beschriftung, Farbtoken, Deckkraft]. */
const TONES = { strong: ['stark', '--pos', 1], good: ['gut', '--pos', 0.55], near: ['nahe', '--warn', 1], lurk: ['lauert', '--ai', 1], none: ['kein Einstieg', '--muted', 0.4] };
const RANK = ['none', 'lurk', 'near', 'good', 'strong'];
const BUCKETS = [['', 'All'], ['watch', 'Watch'], ['archive', 'Archiv'], ['inbox', 'Inbox'], ['export', 'Export']];
const BUCKET = Object.fromEntries(BUCKETS);
/* Felder der Karte: Name in der Ecke, antippbar. x-Grenze 0, y-Grenze DS.loud. */
const FIELDS = [['schwach, viel Volumen', 0, 1], ['stark, viel Volumen', 1, 1], ['schwach, ruhig', 0, 0], ['stark, ruhig', 1, 0]];
const ARROW_MIN = 0.12;
// Lucide „crosshair“, lokal, damit icons.js unverändert bleibt.
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/></svg>';
const lvl = (p) => (TONES[p.me?.level] ? p.me.level : 'none');

/** Rahmenplatz im Briefing; Inhalt nur, wenn aufgeklappt. */
export const dynamicsSlot = () => '<details class="mt-sec dynm-tr" data-dynm-tr aria-label="Trends jetzt"></details><section class="bf-section dynm" data-dynm aria-label="Dynamik"></section>';

/**
 * @param {{ load:(force:boolean)=>Promise<{points:object[], note:string, stands:object[], saved?:string}>, cause?:(t)=>string, thesis?:(t)=>string, onShow:(hits:object[])=>void, onOpen:(hit:object)=>void }} o
 */
export function createDynamicsMap(o) {
  const st = { open: true, sector: '', bucket: '', win: null, ids: null, idsLabel: '', flow: false, trends: true, all: false, view: null, sel: null, tap: null, data: null, loading: false, err: null };
  let root = null, tr = null, ro = null, drag = null, pinch = null, W = 0, H = 0;
  const fingers = new Map();
  const $ = (s) => root?.querySelector(s);
  const all = () => (st.data?.points ?? []).filter((p) => (!st.sector || p.sector === st.sector) && (!st.bucket || p.bucket === st.bucket));
  const windows = () => windowsOf(st.data?.stands);
  const win = () => { const w = windows(); return w.find((x) => x.key === st.win) ?? w[0] ?? null; };
  const fromOf = (p) => posIn(win()?.stand, p.key);
  const moved = (p) => { const f = fromOf(p); return f ? p.x - f.x : null; };
  const inSel = (p) => { const s = st.sel, x = clampX(p.x), y = clampY(p.rel); return x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1; };
  const chosen = () => (st.sel ? all().filter(inSel) : st.ids ? all().filter((p) => st.ids.has(p.id)) : []);
  const clearSel = () => { st.sel = st.tap = st.ids = null; st.idsLabel = ''; };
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
  const visible = () => { const v = V(); return all().filter((p) => { const x = clampX(p.x), y = clampY(p.rel); return x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1; }); };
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

  const chips = (attr, list, cur, label) => `<div class="dash-seg dynm-seg" role="group" aria-label="${label}">${list.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === cur ? ' is-active' : ''}" ${attr}="${esc(k)}" aria-pressed="${k === cur}">${esc(l)}</button>`).join('')}</div>`;

  function shell() {
    const pts = st.data?.points ?? [];
    const sectors = [...new Set(pts.map((p) => p.sector).filter(Boolean))].sort();
    if (st.sector && !sectors.includes(st.sector)) st.sector = '';
    const ws = windows(), w = win();
    root.classList.toggle('is-closed', !st.open);
    root.innerHTML = `<div class="dynm-head">
        <button type="button" class="dynm-toggle" data-dynm-toggle aria-expanded="${st.open}">
          <span class="dynm-chev">${icons.chevronRight}</span><span class="dynm-title">Dynamik</span></button>
        ${st.open ? `<span class="dynm-ctl"><button type="button" class="icon-btn" data-dynm-in title="Hineinzoomen (mit Rahmen: genau dorthin)" aria-label="Hineinzoomen">${icons.zoomIn}</button><button type="button" class="icon-btn" data-dynm-out title="Herauszoomen" aria-label="Herauszoomen"${st.view ? '' : ' disabled'}>${icons.zoomOut}</button><button type="button" class="icon-btn${st.loading ? ' is-busy' : ''}" data-dynm-reload title="Aktualisieren und Zeitstand speichern" aria-label="Aktualisieren und Zeitstand speichern">${icons.refreshCw}</button></span>` : ''}
      </div>
      ${st.open ? `<div class="dynm-body">
        <p class="dynm-note">${esc(st.err ? `Abruf fehlgeschlagen: ${st.err}` : st.data ? [st.data.note, st.data.saved].filter(Boolean).join(' · ') : 'Lade Kurse …')}</p>
        ${st.data ? (ws.length ? chips('data-dynm-win', ws.map((x) => [x.key, x.label]), w.key, 'Vergleich') : '<p class="dynm-note">Noch kein früherer Zeitstand. Pfeile, Fahrplan und Status der Trends erscheinen ab dem nächsten.</p>') : ''}
        <div class="dynm-row">${chips('data-dynm-bucket', BUCKETS.filter(([k]) => !k || pts.some((p) => p.bucket === k)), st.bucket, 'Bucket')}
          <select class="bf-pick" data-dynm-sector aria-label="Sektor"><option value="">Alle Sektoren</option>${sectors.map((x) => `<option${x === st.sector ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
        <canvas class="dynm-plot" role="img"></canvas>
        <div class="dynm-leg" data-dynm-leg></div>
        <div class="dynm-row dynm-act"><span class="dynm-sel" aria-live="polite"></span>
          <button type="button" class="btn btn-sm btn-secondary" data-dynm-reset${st.view ? '' : ' disabled'} title="Ganze Karte zeigen">Gesamt</button>
          <button type="button" class="btn btn-sm btn-secondary" data-dynm-clear>Leeren</button>
          <button type="button" class="btn btn-sm btn-primary" data-dynm-show>In Tabelle öffnen</button></div>
        <div data-dynm-list></div>
        <details class="dynm-fold" data-dynm-fold="flow"${st.flow ? ' open' : ''}><summary>Fahrplan <span class="mb-tag">· wer wechselt die Stufe</span></summary><div data-dynm-flow></div></details>
      </div>` : ''}`;
    ro?.disconnect();
    for (const d of root.querySelectorAll('[data-dynm-fold]')) d.addEventListener('toggle', () => { st[d.dataset.dynmFold] = d.open; });
    const cv = $('canvas');
    if (cv) { ro = new ResizeObserver(() => draw()); ro.observe(cv); wire(cv); status(); panels(); } else trends();
  }

  /** Liste unter der Karte: Auswahl bzw. ohne Auswahl die weitesten Wanderungen. */
  function list() {
    const el = $('[data-dynm-list]');
    if (!el || !st.data) return;
    const pick = !!(st.sel || st.ids), w = win();
    const far = (p) => Math.abs(moved(p) ?? 0);
    const src = (pick ? chosen() : w ? visible().filter((p) => far(p) >= ARROW_MIN) : []).sort((a, b) => (w ? far(b) - far(a) : 0) || Math.abs(b.x) - Math.abs(a.x));
    const max = st.all ? 40 : pick ? 8 : 5;
    const row = (p) => {
      const f = fromOf(p), now = stageOf(p.x, p.rel), was = f ? stageOf(f.x, f.rel) : null, d = moved(p);
      return `<li><button type="button" class="dynm-item" data-dynm-id="${esc(p.id)}"><b>${esc(p.sym)}</b><span class="dynm-item__sub">${esc(BUCKET[p.bucket] ?? '')}${p.change == null ? '' : ` · ${sg(p.change, 1)} %`} · ${nf(p.rel, 1)}×</span>
        <span class="dynm-item__way">${was != null && was !== now ? `<span class="${STAGES[was].tone}">${STAGES[was].label}</span> → ` : ''}<span class="${STAGES[now].tone}">${STAGES[now].label}</span></span>
        <span class="dynm-item__dir ${d == null || Math.abs(d) < 0.05 ? 'muted' : d > 0 ? 'pos' : 'neg'}" title="${d == null ? 'kein früherer Wert' : `${sg(d, 2)} ATR gegen den Markt seit ${esc(timeLabel(w.stand.at))} Uhr`}">${d == null || Math.abs(d) < 0.05 ? '' : d > 0 ? icons.arrowUp : icons.arrowDown}</span></button></li>`;
    };
    el.innerHTML = src.length ? `<p class="dynm-note">${pick ? esc(st.idsLabel || 'Auswahl') : `Weiteste Wege ${esc(w.label.toLowerCase())}`}</p><ul class="dynm-items">${src.slice(0, max).map(row).join('')}</ul>${src.length > max ? `<button type="button" class="dynm-open" data-dynm-more>${st.all ? `${nf(src.length - max)} weitere in der Tabelle` : `${nf(Math.min(src.length, 40) - max)} weitere zeigen`}</button>` : ''}` : '';
  }

  /** Fahrplan: drei Zeitstände, Linien = Wechsel der Stufe. Stufe und Linie sind antippbar. */
  function flow() {
    const el = $('[data-dynm-flow]');
    if (!el || !st.data) return;
    const w = win();
    if (!w) { el.innerHTML = '<p class="dynm-note">Der Fahrplan braucht mindestens einen früheren Zeitstand.</p>'; return; }
    const mid = midStand(st.data.stands, w.stand), stands = [w.stand, mid].filter(Boolean);
    const f = flowOf(all(), stands);
    if (!f.n) { el.innerHTML = '<p class="dynm-note">Kein Titel dieser Auswahl hat Werte in allen Zeitständen.</p>'; return; }
    flowNow = f;
    const xs = stands.length === 2 ? [104, 212, 320] : [124, 300], BW = 46, BH = 30, yOf = (i) => 48 + i * 46;
    const heads = [w.label.replace('Seit ', '').replace(/^\d+ Tage$/, 'Beginn'), ...(mid ? [timeLabel(mid.at)] : []), 'jetzt'];
    const big = Math.max(1, ...f.links.flat().filter((l) => l.from !== l.to).map((l) => l.ids.length));
    const same = (ids) => st.ids && ids.length === st.ids.size && ids.every((id) => st.ids.has(id));
    const act = (key, label) => `role="button" tabindex="0" data-dynm-pick="${key}" aria-label="${esc(label)}"`;
    let h = heads.map((t, c) => `<text x="${xs[c]}" y="16" text-anchor="middle" class="dynf-head">${esc(t)}</text>`).join('');
    f.links.forEach((ls, c) => ls.filter((l) => l.from !== l.to).sort((a, b) => b.ids.length - a.ids.length).forEach((l) => {
      const x0 = xs[c] + BW / 2, x1 = xs[c + 1] - BW / 2, y0 = yOf(l.from), y1 = yOf(l.to), m = (x0 + x1) / 2, d = `M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}`;
      const label = `${STAGES[l.from].label} → ${STAGES[l.to].label}: ${l.ids.length} Titel`;
      h += `<g ${act(`l${c}:${l.from}:${l.to}`, label)} class="dynf-link${same(l.ids) ? ' is-on' : ''}"><title>${esc(label)}</title><path d="${d}" class="dynf-hit"/><path d="${d}" style="stroke:var(${l.to < l.from ? '--pos' : '--neg'});stroke-width:${(1.2 + (l.ids.length / big) * 8).toFixed(1)}"/></g>`;
    }));
    STAGES.forEach((s, i) => {
      h += `<text x="0" y="${yOf(i) + 4}" class="dynf-stage">${s.label}</text>`;
      f.cols.forEach((col, c) => {
        const ids = col[i], label = `${heads[c]}, ${s.label}: ${ids.length} Titel`;
        h += `<g ${ids.length ? act(`c${c}:${i}`, label) : ''} class="dynf-node${ids.length && same(ids) ? ' is-on' : ''}"><title>${esc(label)}</title><rect x="${xs[c] - BW / 2}" y="${yOf(i) - BH / 2}" width="${BW}" height="${BH}" rx="4"/><text x="${xs[c]}" y="${yOf(i) + 5}" text-anchor="middle" class="${s.tone}">${ids.length}</text></g>`;
      });
    });
    el.innerHTML = `<svg class="dynf" viewBox="0 0 348 258" role="group" aria-label="Wechsel der Stufen">${h}</svg>
      <p class="dynm-note">${nf(f.n)} Titel mit Werten in allen Ständen · Zahl oder Linie antippen wählt sie auf der Karte aus · Schub/Abverkauf ab ±${nf(DS.far, 1)} ATR und ${nf(DS.loud, 1)}× Volumen</p>`;
  }

  function trends() {
    if (!tr) return;
    if (!tr.firstChild) {
      tr.innerHTML = '<summary><span class="mt-sec__t">Trends jetzt <span class="mb-tag" data-dynm-tn></span></span></summary><div class="mt-sec__body" data-dynm-trends></div>';
      tr.open = st.trends;
      tr.addEventListener('toggle', () => { if (st.trends === tr.open) return; st.trends = tr.open; if (st.trends && !st.data) refresh(); });
    }
    const el = tr.querySelector('[data-dynm-trends]'), tag = tr.querySelector('[data-dynm-tn]');
    if (!st.data) { tag.textContent = ''; el.innerHTML = `<p class="dynm-note">${esc(st.err ? `Abruf fehlgeschlagen: ${st.err}` : 'Lade Kurse …')}</p>`; return; }
    trendNow = trendsOf(st.data.points ?? [], win()?.stand ?? null);
    tag.textContent = `· ${trendNow.length || 'keine'} · ${st.data.day ?? ''}${win() ? `, ${win().label.toLowerCase()}` : ''}`;
    const CLS = { neu: 'pos', 'hält an': '', dreht: 'warn' };
    el.innerHTML = trendNow.length ? trendNow.map((t, i) => {
      const on = st.ids && t.ids.length === st.ids.size && t.ids.every((id) => st.ids.has(id));
      const cause = o.cause?.(t) ?? '', th = o.thesis?.(t) ?? '';
      return `<div class="dynm-trend${on ? ' is-on' : ''}"><button type="button" class="dynm-trend__go" data-dynm-trend="${i}" title="Diese ${t.list.length} Titel in der Tabelle zeigen">
        <span class="dynm-trend__head"><span class="${t.dir > 0 ? 'pos' : 'neg'}">${t.dir > 0 ? icons.trendingUp : icons.trendingDown}</span><b>${esc(t.label)}</b>${t.status ? `<span class="mt-chip dynm-st ${CLS[t.status]}">${t.status}</span>` : ''}</span>
        <span class="dynm-trend__sub">${t.list.length} Titel, im Mittel ${nf(Math.abs(t.med), 1)} ATR ${t.dir > 0 ? 'stärker' : 'schwächer'} als der Markt, Volumen ${nf(t.rel, 1)}× · ${esc(t.list.slice(0, 3).map((p) => p.sym).join(', '))}</span>
        ${th ? `<span class="dynm-trend__sub">${th}</span>` : ''}${cause ? `<span class="dynm-trend__sub">${cause}</span>` : ''}</button>
        <button type="button" class="icon-btn" data-dynm-mark="${i}" aria-pressed="${!!on}" title="Auf der Karte markieren" aria-label="${esc(t.label)} auf der Karte markieren">${MARK}</button></div>`;
    }).join('') : '<p class="dynm-note">Zurzeit bewegt sich keine Gruppe gemeinsam und mit erhöhtem Volumen vom Markt weg.</p>';
  }
  let flowNow = null, trendNow = [];
  const panels = () => { list(); flow(); trends(); };
  /** Titel aus Fahrplan oder Trend auf der Karte auswählen; nochmal = aufheben. */
  function pickIds(ids, label) {
    const same = st.ids && ids.length === st.ids.size && ids.every((id) => st.ids.has(id));
    clearSel(); st.all = false;
    if (!same) { st.ids = new Set(ids); st.idsLabel = label; }
    draw(); status(); panels();
  }

  /** Trend auf der Karte zeigen: Karte öffnen und Filter lösen, die seine Titel verdecken. */
  function markTrend(t) {
    const have = new Set(all().map((p) => p.id));
    if (!st.open || t.ids.some((id) => !have.has(id))) { st.open = true; st.sector = st.bucket = ''; shell(); }
    pickIds(t.ids, t.label);
    if (st.ids) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Legende mit Anzahl je Stufe im sichtbaren Ausschnitt. */
  function legend() {
    const el = $('[data-dynm-leg]');
    if (!el) return;
    const n = {};
    for (const p of visible()) n[lvl(p)] = (n[lvl(p)] ?? 0) + 1;
    el.innerHTML = `${win() ? '<span class="dynm-key"><i class="dynm-arr pos">→</i>wird stärker</span><span class="dynm-key"><i class="dynm-arr neg">←</i>schwächer</span>' : ''}<span>Punkt = Momentum-Einstieg:</span>${Object.entries(TONES).map(([key, [label, tone, a]]) => `<span class="dynm-key"><i style="background:var(${tone});opacity:${a}"></i>${label} ${nf(n[key] ?? 0)}</span>`).join('')}`;
  }

  function status(msg) {
    legend();
    const el = $('.dynm-sel');
    if (!el) return;
    const n = chosen().length, p = st.tap;
    if (msg) el.textContent = msg;
    else if (p) el.innerHTML = `<button type="button" class="dynm-open" data-dynm-open><b>${esc(p.sym)}</b> ${p.change == null ? '' : `${sg(p.change, 1)} % · `}${nf(p.rel, 1)}× · ${lvl(p) === 'none' ? 'kein Einstieg' : `Einstieg ${TONES[lvl(p)][0]} (${nf(p.me.score)})`}</button>`;
    else el.textContent = st.sel || st.ids ? `${nf(n)} Titel gewählt` : st.view ? `${nf(visible().length)} Titel im Ausschnitt` : `${nf(all().length)} Titel · Rahmen ziehen oder Feldname antippen`;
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
    g.globalAlpha = 0.45; g.fillStyle = C.band; g.fillRect(L, T, W - L - R, Math.max(0, py(DS.loud) - T));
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
    const step = zoomed ? [0.02, 0.05, 0.1, 0.2, 0.5].find((d) => (d / (v.x1 - v.x0)) * (W - L - R) >= 52) ?? 0.5 : 0.5;
    for (let i = Math.ceil(v.x0 / step - 1e-6); i * step <= v.x1 + 1e-9; i++) g.fillText(i ? sg(i * step, step < 0.1 ? 2 : 1) : 'Markt', Math.min(lx(i * step), W - 16), H - B + 15);
    g.fillText(W < 420 ? '← schwächer · als der Markt (ATR) · stärker →' : '← schwächer als der Markt · Abstand in ATR · stärker als der Markt →', (L + W - R) / 2, H - 4);

    const pts = visible(), pick = st.sel || st.ids ? new Set(chosen()) : null, few = zoomed && pts.length <= RING_MAX;
    const k = Math.min(1.6, 1 + Math.log2(level()) * 0.2);        // Punkte wachsen im Zoom sanft mit
    const fill = { strong: C.pos, good: C.pos, near: C.warn, lurk: C.ai, none: C.muted };
    const rank = (p) => RANK.indexOf(lvl(p));
    // Wanderung seit dem gewählten Stand: ganze Karte die weitesten, im Zoom und in der Auswahl mehr.
    const cand = (pick ? [...pick].filter((p) => pts.includes(p)) : pts).map((p) => ({ p, f: fromOf(p) })).filter((a) => a.f && Math.abs(a.p.x - a.f.x) >= (pick || zoomed ? 0.05 : ARROW_MIN))
      .sort((a, b) => Math.abs(b.p.x - b.f.x) - Math.abs(a.p.x - a.f.x)).slice(0, pick ? 60 : (W < 500 ? 14 : 30) * (zoomed ? 3 : 1));
    const arrowed = new Set(cand.map((a) => a.p));
    clip(); g.lineCap = 'round';
    for (const { p, f } of cand) {
      const x0 = px(f.x), y0 = py(f.rel), x1 = px(p.x), y1 = py(p.rel), a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 9) continue;
      const ex = x1 - Math.cos(a) * 5, ey = y1 - Math.sin(a) * 5;
      g.globalAlpha = 0.75; g.lineWidth = 1.6; g.strokeStyle = g.fillStyle = p.x > f.x ? C.pos : C.neg;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke();
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.45) * 7, ey - Math.sin(a - 0.45) * 7); g.lineTo(ex - Math.cos(a + 0.45) * 7, ey - Math.sin(a + 0.45) * 7); g.fill();
    }
    for (const p of pts.slice().sort((a, b) => rank(a) - rank(b))) {
      const key = lvl(p), chosenOne = pick?.has(p);
      const rad = key === 'none' ? (chosenOne ? 2.8 : 2) : p.rel >= DS.loud ? 4.6 : 3.2;
      const x = px(p.x), y = py(p.rel);
      const f = pick && !chosenOne ? 0.18 : 1;
      if (key !== 'none') { g.globalAlpha = f; g.fillStyle = C.bg; g.beginPath(); g.arc(x, y, (rad + 0.8) * k, 0, 7); g.fill(); }
      g.globalAlpha = f * TONES[key][2]; g.fillStyle = fill[key]; g.beginPath(); g.arc(x, y, rad * k, 0, 7); g.fill();
    }
    g.restore();
    fieldBoxes = [];
    if (!zoomed) {                                               // Feldnamen in den Ecken, antippbar
      g.globalAlpha = 1; g.font = `500 12px ${font}`; g.fillStyle = C.accent;
      for (const [name, r1, t1] of FIELDS) {
        const tw = g.measureText(name).width, x = r1 ? W - R - tw - 5 : L + 5, y = t1 ? T + 15 : H - B - 8;
        g.fillText(name, x + (g.textAlign === 'center' ? tw / 2 : 0), y); fieldBoxes.push({ x: x - 8, y: y - 22, w: tw + 16, h: 34, name, r1, t1 });
      }
    }
    // Symbole ohne Überlappung: erst Titel mit Einstieg, dann die auffälligsten.
    g.globalAlpha = 1; g.font = `500 12px ${font}`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = C.bg; g.fillStyle = C.text;
    const w8 = (p) => p.rel * (0.3 + Math.abs(p.x)) + (arrowed.has(p) ? 3 : 0), used = fieldBoxes.map((b) => [b.x, b.y + 22, b.w]), nBox = used.length;
    const names = (pick?.size ? [...pick] : pts.filter((p) => few || arrowed.has(p) || (lvl(p) !== 'none' && p.rel >= 1) || p.rel >= DS.loud || Math.abs(p.x) > 0.5 || level() >= 4)).sort((a, b) => w8(b) - w8(a) || rank(b) - rank(a));
    for (const p of names) {
      if (used.length - nBox >= (W < 500 ? 12 : 30) * (zoomed ? 2 : 1)) break;
      const w = g.measureText(p.sym).width, y = py(p.rel) + 4;
      let x = px(p.x) + 8 * k;
      if (x + w > W - 2) x -= w + 16 * k;
      if (used.some((u) => x < u[0] + u[2] + 4 && x + w + 4 > u[0] && Math.abs(y - u[1]) < 13)) continue;
      used.push([x, y, w]); g.strokeText(p.sym, x, y); g.fillText(p.sym, x, y);
    }
    g.lineWidth = 2; g.strokeStyle = C.accent;
    clip();
    if (st.sel) { const s = st.sel, x0 = lx(s.x0), x1 = lx(s.x1), y0 = ly(s.y1), y1 = ly(s.y0); g.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    if (st.tap) { g.beginPath(); g.arc(px(st.tap.x), py(st.tap.rel), 9 * k, 0, 7); g.stroke(); }
    g.restore();
    cv.setAttribute('aria-label', `${pts.length} Titel nach Stärke gegen den Markt und relativem Volumen${win() ? `, ${cand.length} Pfeile ${win().label.toLowerCase()}` : ''}`);
  }

  let fieldBoxes = [];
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
        drag = Object.assign(at(e), { sel: st.sel, tap: st.tap, ids: st.ids }); st.sel = st.tap = null; draw(); status();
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
      st.ids = null; st.idsLabel = '';
      st.sel = { x0: ix(Math.min(p[0], drag[0])), x1: ix(Math.max(p[0], drag[0])), y0: iy(Math.max(p[1], drag[1])), y1: iy(Math.min(p[1], drag[1])) };
      draw(); status();
    });
    const lift = (e) => {
      fingers.delete(e.pointerId);
      if (pinch) { if (!fingers.size) pinch = null; return; }     // der letzte Finger nach dem Zoom zieht keinen Rahmen
      if (drag && !st.sel && e.type === 'pointerup') {
        const f = fieldBoxes.find((b) => drag[0] >= b.x && drag[0] <= b.x + b.w && drag[1] >= b.y && drag[1] <= b.y + b.h);
        let best = 22;
        if (f) {
          const same = st.idsLabel === f.name;
          clearSel();
          if (!same) { st.idsLabel = f.name; const l = Math.log(DS.loud); st.sel = { x0: f.r1 ? 0 : -XM, x1: f.r1 ? XM : 0, y0: f.t1 ? l : lo, y1: f.t1 ? hi : l }; }
        } else for (const p of visible()) { const d = Math.hypot(px(p.x) - drag[0], py(p.rel) - drag[1]); if (d < best) { best = d; st.tap = p; } }
      }
      drag = null; st.all = false; draw(); status(); panels();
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
    if (!(st.open || st.trends) || st.loading) return;
    st.loading = true;
    $('[data-dynm-reload]')?.classList.add('is-busy');
    try { st.data = await o.load(force); st.err = null; }
    catch (e) { st.err = e?.message ?? String(e); }
    st.loading = false;
    if (st.tap) st.tap = st.data?.points.find((p) => p.id === st.tap.id) ?? null;
    drag = null;
    if (st.ids) { const have = new Set(st.data?.points.map((p) => p.id)); st.ids = new Set([...st.ids].filter((id) => have.has(id))); }
    if (root?.isConnected) shell();
  }

  return {
    /** Nach jeder Neuzeichnung des Briefings aufrufen. */
    mount(body) { root = body.querySelector('[data-dynm]'); tr = body.querySelector('[data-dynm-tr]'); drag = null; if (root) shell(); else ro?.disconnect(); },
    refresh,
    get isOpen() { return (st.open || st.trends) && !!root?.isConnected; },
    /** Klick-Delegation des Modals; true = erledigt. */
    click(e) {
      if (!e.target.closest('[data-dynm], [data-dynm-tr]')) return false;
      if (e.target.closest('[data-dynm-toggle]')) { st.open = !st.open; shell(); if (st.open) refresh(); }
      else if (e.target.closest('[data-dynm-reload]')) refresh(true);
      else if (e.target.closest('[data-dynm-win]')) { st.win = e.target.closest('[data-dynm-win]').dataset.dynmWin; clearSel(); shell(); }
      else if (e.target.closest('[data-dynm-bucket]')) { st.bucket = e.target.closest('[data-dynm-bucket]').dataset.dynmBucket; clearSel(); shell(); }
      else if (e.target.closest('[data-dynm-more]')) { if (st.all) this.show(); else { st.all = true; list(); } }
      else if (e.target.closest('[data-dynm-id]')) { const p = st.data?.points.find((x) => x.id === e.target.closest('[data-dynm-id]').dataset.dynmId); if (p) o.onOpen(p.hit); }
      else if (e.target.closest('[data-dynm-trend]') && !e.target.closest('a')) { const t = trendNow[Number(e.target.closest('[data-dynm-trend]').dataset.dynmTrend)]; if (t) o.onShow(t.list.map((p) => p.hit)); }
      else if (e.target.closest('[data-dynm-mark]')) { const t = trendNow[Number(e.target.closest('[data-dynm-mark]').dataset.dynmMark)]; if (t) markTrend(t); }
      else if (e.target.closest('[data-dynm-pick]')) {
        const [a, b, c] = e.target.closest('[data-dynm-pick]').dataset.dynmPick.split(':'), i = Number(a.slice(1));
        if (a[0] === 'c') pickIds(flowNow.cols[i][Number(b)], STAGES[Number(b)].label);
        else pickIds(flowNow.links[i].find((l) => l.from === Number(b) && l.to === Number(c))?.ids ?? [], `${STAGES[Number(b)].label} → ${STAGES[Number(c)].label}`);
      }
      else if (e.target.closest('[data-dynm-in]')) {
        if (st.sel) { setView(st.sel); clearSel(); draw(); status(); panels(); }
        else if (st.tap) zoomAt(2, px(st.tap.x), py(st.tap.rel));
        else zoomAt(2);
      } else if (e.target.closest('[data-dynm-out]')) zoomAt(0.5);
      else if (e.target.closest('[data-dynm-reset]')) { st.view = null; zoomState(); draw(); status(); }
      else if (e.target.closest('[data-dynm-clear]')) { clearSel(); draw(); status(); panels(); }
      else if (e.target.closest('[data-dynm-open]')) { if (st.tap) o.onOpen(st.tap.hit); }
      else if (e.target.closest('[data-dynm-show]')) this.show();
      return true;
    },
    show() {
      const hits = st.tap ? [st.tap.hit] : (st.sel || st.ids ? chosen() : visible()).map((p) => p.hit);
      if (hits.length) o.onShow(hits); else status('Kein Titel in dieser Auswahl');
    },
    /** Enter und Leertaste auf den antippbaren Teilen des Fahrplans. */
    key(e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-dynm-pick]')) { e.preventDefault(); this.click(e); return true; } return false; },
    change(e) {
      const s = e.target.closest?.('[data-dynm-sector]');
      if (s) { st.sector = s.value; clearSel(); draw(); status(); panels(); }
    },
    destroy() { ro?.disconnect(); root = tr = null; },
  };
}
