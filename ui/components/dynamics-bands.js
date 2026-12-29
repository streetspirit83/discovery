/**
 * „Tagesbewegung“ im Briefing › Ampel (Fassung 3 seit 26.12.2026, Vorgabe David; ersetzt Karte und Fahrplan): ein Punkteband je Gruppe, Umschalter Sektoren | Themen.
 *
 * Punkt = Titel nach Tagesveränderung in %, kräftiger Strich = Durchschnitt der Gruppe, blasser Strich = Durchschnitt im vorigen Stand desselben Tages, beschriftet =
 * Ausreisser (je Seite der weiteste). Zeile antippen klappt Sub-Sektoren bzw. Einzelthemen und alle Ausreisser auf. Gruppen und Schwellen: lib/dyn-groups.js.
 * Davor als eigener Abschnitt „Trends jetzt“ (Regeln ohne KI, lib/dyn-stands.js).
 *
 * Werte der Bänder (seit 28.12.2026, Vorgabe David): Kurse von Lang & Schwarz, paketweise nachgeladen (lib/ls-dynamics.js); die Zeilen füllen sich, während geladen wird.
 * Nur wenn LS nichts liefert, zeigen die Bänder den gespeicherten TradingView-Stand. „Trends jetzt“ braucht Volumen und bleibt bei diesem Stand (15 und 20 Uhr oder ⟳).
 * Das Briefing zeichnet seinen Inhalt per innerHTML neu; der Zustand liegt deshalb hier in `createDynamics`, `mount(root)` hängt alles wieder ein.
 * Punkt: { id, key, sym, name, sector, sub, bucket, focus, chg, x, rel, hit }.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { posIn, windowsOf, trendsOf, timeLabel } from '../lib/dyn-stands.js?v=20261226e';
import { groupRows, scaleOf } from '../lib/dyn-groups.js?v=20261229f';
import { setItemSafe } from '../lib/safe-storage.js?v=20261225b';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const sg = (v, d = 1) => { const t = nf(v, d); return Number(v.toFixed(d)) > 0 ? `+${t}` : Number(v.toFixed(d)) === 0 ? nf(0, d) : t; };
const tone = (v) => (Number(v.toFixed(1)) > 0 ? 'pos' : Number(v.toFixed(1)) < 0 ? 'neg' : '');
const MODES = [['sector', 'Sektoren'], ['theme', 'Themen']];
const MODE_KEY = 'discovery_dyn_mode';
const STALE_MS = 15 * 60e3;      // so oft fragt das offene Briefing nach einem neuen gespeicherten Stand

/** Rahmenplatz im Briefing. */
export const dynamicsSlot = () => '<details class="mt-sec dynm-tr" data-dynm-tr aria-label="Trends jetzt"></details><section class="bf-section dynm" data-dynm aria-label="Tagesbewegung"></section>';

/**
 * @param {{ loadLs?:(force:boolean, onPart:(ls:object)=>void)=>Promise<object>, load:(force:boolean)=>Promise<{points:object[], note:string, at:string, stands:object[], saved?:string}>, cause?:(t)=>string, thesis?:(t)=>string, onShow:(hits:object[])=>void, onOpen:(hit:object)=>void }} o
 */
export function createDynamics(o) {
  const st = { open: true, trends: true, mode: localStorage.getItem(MODE_KEY) === 'theme' ? 'theme' : 'sector', on: new Set(), data: null, at: 0, loading: false, err: null, ls: null, lsBusy: false, lsErr: null, lsTry: 0 };
  let root = null, tr = null, rows = [], trendNow = [];
  /** Frühere Stände, gemessen am gezeigten (nicht an der Uhr): Der gezeigte Stand ist sonst sein eigener Vergleich. */
  const win = () => (st.data?.at ? windowsOf((st.data.stands ?? []).filter((s) => s.at < st.data.at), Date.parse(st.data.at))[0] ?? null : null);
  const prevStand = () => (st.data?.stands ?? []).find((s) => s.at < st.data.at && s.day && s.day === st.data.standDay) ?? null;

  /** Quelle der Bänder: LS, sonst der gespeicherte Stand. Der Stand springt erst ein, wenn LS gescheitert ist, damit die Grafik nicht umspringt. */
  const bands = () => (st.ls?.points?.length ? st.ls : !o.loadLs || st.lsErr ? st.data : null);
  const W = 320, P = 8;
  function strip(g, cap, mini = false) {
    const x = (v) => (P + ((Math.max(-cap, Math.min(cap, v)) + cap) / (2 * cap)) * (W - 2 * P)).toFixed(1), y = mini ? 8 : 20, H = mini ? 16 : 29;
    const mark = mini ? [] : [g.low[0], g.high[0]].filter(Boolean), r = g.n > 60 ? 2.6 : g.n > 25 ? 3 : 3.6;
    const dots = g.list.filter((p) => !mark.includes(p)).map((p) => `<circle cx="${x(p.chg)}" cy="${y}" r="${mini ? 2.6 : r}" class="${p.chg > 0 ? 'pos' : p.chg < 0 ? 'neg' : 'flat'}"/>`).join('');
    const out = mark.map((p) => { const t = `${p.sym} ${sg(p.chg)}`, w = t.length * 3.4; return `<circle cx="${x(p.chg)}" cy="${y}" r="4.6" class="out ${p.chg > 0 ? 'pos' : 'neg'}"/><text x="${Math.max(w, Math.min(W - w, x(p.chg)))}" y="10" text-anchor="middle">${esc(t)}</text>`; }).join('');
    const bar = (v, cls) => `<rect x="${(x(v) - 1.5).toFixed(1)}" y="${y - (mini ? 6 : 8)}" width="3" height="${mini ? 12 : 16}" rx="1" class="${cls}"/>`;
    return `<svg class="dynb-s" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="${P}" x2="${W - P}" y1="${y}" y2="${y}"/><line x1="${W / 2}" x2="${W / 2}" y1="${y - 7}" y2="${y + 7}" class="zero"/>${dots}${g.prev != null ? bar(g.prev, 'was') : ''}${out}${bar(g.avg, 'avg')}</svg>`;
  }
  const head = (g) => `<span class="dynb-h"><span class="dynb-n">${esc(g.label)} <small>${nf(g.n)}</small></span><b class="${tone(g.avg)}">${sg(g.avg)}</b></span>`;
  const outs = (g) => {
    const b = (p) => `<button type="button" class="dynb-out" data-dynm-id="${esc(p.id)}" title="${esc(p.name ?? p.sym)}"><b>${esc(p.sym)}</b> <span class="${p.chg > 0 ? 'pos' : 'neg'}">${sg(p.chg)}</span></button>`;
    const list = [...g.high.slice(0, 4), ...g.low.slice(0, 4).reverse()];
    return list.length ? `<div class="dynb-outs"><span class="dynm-note">Ausreißer</span>${list.map(b).join('')}</div>` : '';
  };
  const row = (g, i, cap) => {
    const on = st.on.has(g.key);
    return `<div class="dynb-row${on ? ' is-on' : ''}"><button type="button" class="dynb-go" data-dynm-row="${i}" aria-expanded="${on}" title="${g.up} von ${g.n} im Plus${g.prev != null ? `, voriger Stand ${sg(g.prev)} %` : ''}">${head(g)}${strip(g, cap)}</button>
      ${on ? `<div class="dynb-kids">${g.kids.map((k, j) => `<button type="button" class="dynb-go dynb-kid" data-dynm-kid="${i}:${j}" title="In Tabelle öffnen">${head(k)}${strip(k, cap, true)}</button>`).join('')}${outs(g)}
        <div class="dynb-foot"><span class="dynm-note">${g.up} von ${g.n} im Plus</span><button type="button" class="btn btn-sm btn-secondary" data-dynm-all="${i}">In Tabelle öffnen</button></div></div>` : ''}</div>`;
  };

  function shell() {
    const d = bands(), pts = d?.points ?? [], ls = d && d === st.ls, busy = st.loading || st.lsBusy;
    const prev = ls ? (st.lsBusy ? null : d.before) : d ? prevStand() : null, was = ls ? (p) => { const v = prev.t[p.key]; return v == null ? null : v / 100; } : (p) => posIn(prev, p.key)?.chg ?? null;
    const note = st.lsBusy && !ls ? 'LS-Kurse werden geladen …' : ls ? d.note + (st.lsErr ? ` · Abruf fehlgeschlagen: ${st.lsErr}` : '')
      : d ? [o.loadLs ? 'LS-Kurse nicht abrufbar, gezeigt ist TradingView' : '', d.note, d.saved].filter(Boolean).join(' · ') : st.err ? `Abruf fehlgeschlagen: ${st.err}` : 'Lade Kurse …';
    rows = d ? groupRows(pts, st.mode, prev ? was : null) : [];
    const cap = scaleOf(pts), without = pts.length && st.mode === 'theme' ? pts.length - new Set(rows.flatMap((g) => g.list.map((p) => p.id))).size : 0;
    root.classList.toggle('is-closed', !st.open);
    root.innerHTML = `<div class="dynm-head">
        <button type="button" class="dynm-toggle" data-dynm-toggle aria-expanded="${st.open}"><span class="dynm-chev">${icons.chevronRight}</span><span class="dynm-title">Tagesbewegung</span></button>
        ${st.open ? `<span class="dynm-ctl"><button type="button" class="icon-btn${busy ? ' is-busy' : ''}" data-dynm-reload title="Kurse jetzt neu laden" aria-label="Kurse jetzt neu laden">${icons.refreshCw}</button></span>` : ''}
      </div>
      ${st.open ? `<div class="dynm-body">
        <p class="dynm-note" aria-live="polite">${esc(note)}</p>
        ${st.lsBusy ? `<div class="dynb-prog" aria-hidden="true"><i style="width:${Math.round((st.ls?.share ?? 0) * 100)}%"></i></div>` : ''}
        <div class="dash-seg dynm-seg" role="group" aria-label="Gruppierung">${MODES.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === st.mode ? ' is-active' : ''}" data-dynm-mode="${k}" aria-pressed="${k === st.mode}">${l}</button>`).join('')}</div>
        ${rows.length ? `<div class="dynb-leg"><span><i class="dot"></i>Titel</span><span><i class="avg"></i>Durchschnitt</span>${prev ? `<span><i class="was"></i>um ${esc(timeLabel(prev.at))}</span>` : ''}<span class="dynb-leg__s">±${nf(cap)} %</span></div>
          ${rows.map((g, i) => row(g, i, cap)).join('')}
          ${without > 0 ? `<p class="dynm-note dynb-end">${nf(without)} Titel ohne Themenfeld fehlen hier. Ein Titel kann in mehreren Feldern stehen.</p>` : ''}` : d && !st.lsBusy ? '<p class="dynm-note">Keine Gruppe mit genug Titeln.</p>' : ''}
      </div>` : ''}`;
    trends();
  }

  function trends() {
    if (!tr) return;
    if (!tr.firstChild) {
      tr.innerHTML = '<summary><span class="mt-sec__t">Trends jetzt <span class="mb-tag" data-dynm-tn></span></span></summary><div class="mt-sec__body" data-dynm-trends></div>';
      tr.open = st.trends;
      tr.addEventListener('toggle', () => { if (st.trends === tr.open) return; st.trends = tr.open; if (st.trends && !st.data) refresh(); });
    }
    const el = tr.querySelector('[data-dynm-trends]'), tag = tr.querySelector('[data-dynm-tn]');
    if (!st.data) { tag.textContent = ''; el.innerHTML = `<p class="dynm-note">${esc(st.err ? `Abruf fehlgeschlagen: ${st.err}` : 'Lade Stand …')}</p>`; return; }
    const w = win();
    trendNow = trendsOf(st.data.points ?? [], w?.stand ?? null);
    tag.textContent = `· ${trendNow.length || 'keine'} · ${st.data.day ?? ''}${w ? `, ${w.label.toLowerCase()}` : ''}`;
    const CLS = { neu: 'pos', 'hält an': '', dreht: 'warn' };
    el.innerHTML = trendNow.length ? trendNow.map((t, i) => {
      const cause = o.cause?.(t) ?? '', th = o.thesis?.(t) ?? '';
      return `<div class="dynm-trend"><button type="button" class="dynm-trend__go" data-dynm-trend="${i}" title="Diese ${t.list.length} Titel in der Tabelle zeigen">
        <span class="dynm-trend__head"><span class="${t.dir > 0 ? 'pos' : 'neg'}">${t.dir > 0 ? icons.trendingUp : icons.trendingDown}</span><b>${esc(t.label)}</b>${t.status ? `<span class="mt-chip dynm-st ${CLS[t.status]}">${t.status}</span>` : ''}</span>
        <span class="dynm-trend__sub">${t.list.length} Titel, im Mittel ${nf(Math.abs(t.med), 1)} ATR ${t.dir > 0 ? 'stärker' : 'schwächer'} als der Markt, Volumen ${nf(t.rel, 1)}× · ${esc(t.list.slice(0, 3).map((p) => p.sym).join(', '))}</span>
        ${th ? `<span class="dynm-trend__sub">${th}</span>` : ''}${cause ? `<span class="dynm-trend__sub">${cause}</span>` : ''}</button></div>`;
    }).join('') : '<p class="dynm-note">Zurzeit bewegt sich keine Gruppe gemeinsam und mit erhöhtem Volumen vom Markt weg.</p>';
  }

  /** LS-Kurse: jedes Paket zeichnet neu, dazwischen mindestens 0,7 s Ruhe, damit Zeilen beim Sortieren nicht flattern. */
  async function refreshLs(force) {
    if (!o.loadLs || !st.open || st.lsBusy || (!force && Date.now() - st.lsTry < STALE_MS)) return;
    st.lsBusy = true; st.lsTry = Date.now();
    let drawn = 0;
    const part = (ls) => { st.ls = ls; if (ls.seed || Date.now() - drawn > 700) { drawn = ls.seed ? 0 : Date.now(); if (root?.isConnected) shell(); } };
    try { st.ls = await o.loadLs(force, part) ?? st.ls; st.lsErr = null; } catch (e) { st.lsErr = e?.message ?? String(e); }
    st.lsBusy = false;
    if (root?.isConnected) shell();
  }

  async function refresh(force = false) {
    refreshLs(force);
    if (!(st.open || st.trends) || st.loading) return;
    if (!force && Date.now() - st.at < STALE_MS) return;
    st.loading = true; st.at = Date.now();
    root?.querySelector('[data-dynm-reload]')?.classList.add('is-busy');
    try { st.data = await o.load(force); st.err = null; }
    catch (e) { st.err = e?.message ?? String(e); if (!st.data) st.at = Date.now() - STALE_MS + 60e3; }
    st.loading = false;
    if (root?.isConnected) shell();
  }

  return {
    /** Nach jeder Neuzeichnung des Briefings aufrufen. */
    mount(body) { root = body.querySelector('[data-dynm]'); tr = body.querySelector('[data-dynm-tr]'); if (root) shell(); },
    refresh,
    get isOpen() { return (st.open || st.trends) && !!root?.isConnected; },
    /** Klick-Delegation des Modals; true = erledigt. */
    click(e) {
      if (!e.target.closest('[data-dynm], [data-dynm-tr]')) return false;
      const at = (k) => e.target.closest(`[data-dynm-${k}]`)?.getAttribute(`data-dynm-${k}`) ?? null;
      const show = (list) => { if (list?.length) o.onShow(list.map((p) => p.hit)); };
      if (at('toggle') != null) { st.open = !st.open; shell(); if (st.open) refresh(); }
      else if (at('reload') != null) refresh(true);
      else if (at('mode')) { st.mode = at('mode'); setItemSafe(MODE_KEY, st.mode); shell(); root.querySelector(`[data-dynm-mode="${st.mode}"]`)?.focus({ preventScroll: true }); }
      else if (at('id') != null) { const p = bands()?.points.find((x) => x.id === at('id')); if (p) o.onOpen(p.hit); }
      else if (at('kid') != null) { const [i, j] = at('kid').split(':').map(Number); show(rows[i]?.kids[j]?.list); }
      else if (at('all') != null) show(rows[Number(at('all'))]?.list);
      else if (at('row') != null) { const i = at('row'), g = rows[Number(i)]; if (g) { st.on[st.on.has(g.key) ? 'delete' : 'add'](g.key); shell(); root.querySelector(`[data-dynm-row="${i}"]`)?.focus({ preventScroll: true }); } }
      else if (at('trend') != null && !e.target.closest('a')) show(trendNow[Number(at('trend'))]?.list);
      return true;
    },
    destroy() { root = tr = null; },
  };
}
