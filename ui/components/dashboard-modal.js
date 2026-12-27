/**
 * Dashboard / Monitor modal (bottom-nav slot "Monitor"), vier Reiter über den *aktiven Bucket*
 * (Reihenfolge Dynamik · Live · Rankings · Rotation, Dynamik öffnet zuerst):
 *
 *   Live      – Kacheln der Einzeltitel nach LS-Tagesveränderung (`ls_quote.change_pct`,
 *               Lang & Schwarz gegen Vortagesschluss), sortiert vom stärksten zum schwächsten,
 *               filterbar über die fünf Mega-Cluster-Icons. Live-Ticker (Aus · 1 · 2 · 5 min,
 *               gemerkt in localStorage) lädt die LS-Kurse der gezeigten Titel in Runden neu
 *               (`onRefreshLs`, je Runde höchstens 80, älteste zuerst); „Aktualisieren“ lädt alle
 *               gezeigten sofort. Während des Ladens pulsieren die Kacheln, ein Balken zeigt den
 *               Fortschritt, geänderte Werte blitzen kurz auf; Fehlversuche lädt die App im
 *               Hintergrund nach und markiert, was danach noch fehlt (Grund im Tooltip).
 *   Dynamik   – Signal-Matrix (components/signal-matrix.js): Zeilen = Mega-Cluster, Spalten =
 *               Signale (seit 25.12.2026 Score, Substanz, ME, TW, 200er; dazu MACD-Dreher, SMA-Kreuzungen,
 *               RSI- und SMA200-Extreme). Davor die Landkarte Score × Substanz und die Titel je Handelsregel (score-map.js). Ein Klick auf eine Zeile geht tiefer
 *               (Cluster → Sektor → Sub-Sektor → Titel), eine Zelle zeigt ihre Titel.
 *               Darunter die Setup-Matrix (components/setup-matrix.js) über denselben Ausschnitt:
 *               Setup-Typ × Signal (dazu Zeilen Umkehr ↑/↓, Golden Cross ≤ 15 T, Res gebrochen);
 *               alle Filter zusammen, Treffer → „In Tabelle öffnen“. Signal-Matrix und Setup-Teil
 *               filtern sich gegenseitig (gewählte Signal-Zelle ↔ Setup-Zelle/Quintil/Brush).
 *               Ganz oben eine Karte mit Umschalter (seit 02.12.2026 sechs Karten, gemerkt in localStorage
 *               `discovery_dyn_map`): RSI · Sentiment (rsi-sentiment-map.js) · ATH-Map (ath-map.js) · Trend (trend-map.js,
 *               Trend Map + Scanner) · EPS/Wachstum (Scatter + %S200-Quintile aus setup-matrix.js) · Umkehr
 *               (umkehr-map.js) · Kursziele (target-map.js) · Sektor-Korr. (sector-corr-map.js, seit 05.12.2026). Ausschnitt, Legende und Filter jeder Karte filtern alle
 *               übrigen Grafiken und bleiben beim Umschalten stehen (Pille „Filter aktiv“, × hebt auf).
 *               Ganz oben die fünf Mega-Cluster-Icons: Filter für alle Grafiken des Reiters
 *               (= Drill-down auf den Cluster, nochmal tippen = alle). Ganz unten die
 *               Sub-Sektor-Heatmap (components/subsector-heatmap.js) über denselben Ausschnitt,
 *               mit KI-Lookup branchenführender Titel (Claude · ChatGPT · Perplexity → Inbox).
 *   Rankings  – ganz oben die Ranking-Matrix (RSI gegen Score 0–100 je Liste, Zoom + Tabelle,
 *               components/zoom-scatter.js), darunter Umschalter Live (fünf technische Listen) ·
 *               KI-Ranking (Sonntag) · Tagessieger.
 *
 * Ausschnitt (seit 23.11.2026): Ist die Hauptliste gefiltert, beziehen sich alle Grafiken auf die
 * gefilterten Titel (`candidates`), sonst auf den ganzen Bucket. `universe` = ganzer Bucket, nur für
 * die Perzentile der Rankings (Scores bleiben so mit dem ungefilterten Stand vergleichbar).
 *   Rotation  – Tagesbericht der Auto-Rotation.
 *   Sektor-Map – (seit 14.12.2026, components/sector-map.js) Baum Sektor → Sub-Sektor über den Ausschnitt;
 *               ein Sub-Sektor zeigt KI-Outlook (Import-Link → Inbox) und Titelliste – breit rechts neben dem Baum,
 *               schmal direkt unter der Zeile.
 *
 * Das Markt-Dashboard (Treemap) liegt seit Nov. 2026 im Markets-Modal (Reiter „Markt“).
 * All metrics come from dashboard-metrics (client-side).
 *
 * renderDashboardModal returns a controller { overlay, show, hide, close } so the
 * app can hide the dashboard while a candidate detail sheet is open and restore
 * it when the sheet closes (X or swipe).
 */

import { icons } from '../lib/icons.js?v=20261123a';
import { aiStamps, aiIsNew, aiMarkSeen, aiDot } from '../lib/ai-flag.js?v=20261227k';
import { isMarketWeekend } from '../lib/market-hours.js?v=20261201a';
import { newScores } from '../lib/new-scores.js?v=20261225d';
import { pulse } from '../lib/dashboard-metrics.js?v=20261103h';
import { monitorListHtml, weeklyRankingsHtml, rotationTabHtml, rotationLogClick, LOG_START } from './rankings-panel.js?v=20261225k';
import { monitorRankings, MR_LISTS } from '../lib/monitor-rankings.js?v=20261225k';
import { scoreMapHtml, scoreVisibleIds, defaultScoreState, ruleListHtml } from './score-map.js?v=20261226h';
import { zoomScatterHtml, zsClick, zsVisible, bindZoomScatter } from './zoom-scatter.js?v=20261225l';
import { dailyPicksHtml } from './daily-picks-panel.js?v=20261219a';
import { signalMatrixHtml, selectedIds } from './signal-matrix.js?v=20261225k';
import { buildSetupModel, setupMatrixHtml, epsCardHtml, setupHitsHtml, setupHitCount, setupHits, hasSetupFilter, bindSetupBrush, defaultRevState, revVisibleIds } from './setup-matrix.js?v=20261225o';
import { signalColumns } from '../lib/market-signals.js?v=20261225k';
import { subsectorHeatHtml, heatSelIds, defaultHeatState } from './subsector-heatmap.js?v=20261204a';
import { trendMapHtml, trendMapClick, trendShowIds, defaultTrendState } from './trend-map.js?v=20261225o';
import { athMapHtml, athMapClick, athVisibleIds, defaultAthState } from './ath-map.js?v=20261225o';
import { rsmMapHtml, rsmVisibleIds, defaultRsmState } from './rsi-sentiment-map.js?v=20261225l';
import { sectorMapHtml, sectorMapClick, defaultSmapState, WIDE_MQ } from './sector-map.js?v=20261227k';
import { deskOf } from '../lib/sector-desk.js?v=20261221c';
import { loadBest, knownFinder } from '../lib/sector-best.js?v=20261222e';
import { loadRuns, syncRuns } from '../lib/sector-outlook.js?v=20261220g';
import { loadSectorMarket, cachedSectorMarket, isFresh, loadEtfs, etfOfNode } from '../lib/sector-market.js?v=20261220g';
import { umkMapHtml, umkMapClick, umkVisibleIds, defaultUmkState } from './umkehr-map.js?v=20261225o';
import { ptMapHtml, ptMapClick, ptVisibleIds, defaultPtState } from './target-map.js?v=20261225o';
import { scrMapHtml, scrMapClick, scrVisibleIds, defaultScrState } from './sector-corr-map.js?v=20261225l';
import { clusterRadialHtml, clusterRadialClick, defaultRadialState, bindClusterRadial } from './cluster-radial.js?v=20261215d';
import { groupsFor, scopeOf, withData, median, PERSPECTIVES } from '../lib/market-scope.js?v=20261116d';
import { MEGA_CLUSTERS, megaClusterOf, megaClusterLabel } from '../lib/sector-clusters.js?v=20260807a';

/* Icons der Mega-Cluster wie in der Subleiste (`SECTOR_ICONS` in app.js). */
const MEGA_ICONS = { tech: 'cpu', health: 'heartPulse', consumer: 'shoppingCart', industry: 'factory', finance: 'landmark' };
const LIVE_AUTO_MAX = 80;            // so viele Titel lädt eine Ticker-Runde höchstens (älteste zuerst)
const LIVE_STALE_MS = 15 * 60 * 1000;   // älter = Kachel als „alter Stand“ markiert
const LIVE_TICKS = [[0, 'Aus'], [1, '1 min'], [2, '2 min'], [5, '5 min']];
const LIVE_TICK_KEY = 'discovery_live_ticker_min';
const LIVE_CAP = 4;                  // ±4 % Tagesveränderung = volle Farbsättigung
const fmtPct = (v, dec = 1) => (v == null || Number.isNaN(v) ? '–' : `${v >= 0 ? '+' : '−'}${Math.abs(Number(v)).toFixed(dec)}%`);

const BUCKET_LABELS = { inbox: 'Inbox', archive: 'Archiv', export: 'Export', watch: 'Watchlist', all: 'Watch + Archiv' };
/* ── formatters ───────────────────────────────────────────────────────────── */

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

function timeAgo(iso) {
  if (!iso) return '–';
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3.6e6);
  if (Number.isNaN(h)) return '–';
  if (h < 1) return 'vor <1 Std';
  if (h < 24) return `vor ${h} Std`;
  return `vor ${Math.round(h / 24)} T`;
}
function stamp(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d) ? '–'
    : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) +
      ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

/* ── render the modal body from current state ─────────────────────────────── */

/* Seitenpanel der Trefferliste im Reiter „Dynamik“ (nur Desktop): offen/zu gemerkt. */
const DYN_SIDE_KEY = 'discovery_dyn_side';
const MAP_VIEW_KEY = 'discovery_dyn_map2';   // seit 25.12.2026 neu, damit die Landkarte zuerst erscheint
/* Karten im Umschalter ganz oben (Reihenfolge der Knöpfe). */
const MAP_VIEWS = [['score', 'Landkarte'], ['rsm', 'RSI · Sentiment'], ['ath', 'ATH-Map'], ['trend', 'Trend'], ['eps', 'EPS/Wachstum'], ['umk', 'Umkehr'], ['pt', 'Kursziele'], ['scr', 'Sektor-Korr.']];
function storedMapView() {
  try { const v = localStorage.getItem(MAP_VIEW_KEY); return MAP_VIEWS.some(([k]) => k === v) ? v : 'score'; } catch { return 'score'; }
}
function storedSide() { try { return localStorage.getItem(DYN_SIDE_KEY) !== '0'; } catch { return true; } }

/* Gretas Einordnung der Prüfliste (seit 27.12.2026): Feld `themes` ihres jüngsten Sonntagseintrags (kind hypo) → { day, by: key → {verdict, text} }. */
function gretaThemes(briefings) {
  const b = (briefings ?? []).filter((x) => x?.kind === 'hypo' && Array.isArray(x.themes) && x.themes.length)
    .sort((a, c) => (a.day < c.day ? 1 : a.day > c.day ? -1 : String(c.saved_at ?? '').localeCompare(String(a.saved_at ?? ''))))[0];
  return b ? { day: b.day, by: new Map(b.themes.filter((t) => t?.key).map((t) => [t.key, t])) } : null;
}

export function renderDashboardModal({ candidates = [], universe = null, filterNote = '', bucket = 'inbox', onOpenDetail, loadRankings, onOpenHit, onSelectInList, onSetRotationMode, onRotateNow = null, onRotated = null, loadTrash = null, onRestoreTrash = null, onRefreshLs, liveOn = () => true, outlookClient = null, marketAuth = null, onImportScores = null, tab = 'dynamics', smapFocus = null, loadKnown = null, onImportTitles = null, map = null, ruleOf = null, loadRegime = null, aiStampsOf = null } = {}) {
  if (document.getElementById('dashboard-modal-overlay')) return null;

  const filtered = !!universe && universe.length !== candidates.length;
  const all = universe ?? candidates;
  const state = { rkList: 'both', rule: null, score: defaultScoreState(), rkSub: 'live', sig: null,
    setup: { cell: null, q: null, brush: null }, side: storedSide(), heat: defaultHeatState(), trend: defaultTrendState(), ath: defaultAthState(), rsm: defaultRsmState(), umk: defaultUmkState(), pt: defaultPtState(), scr: defaultScrState(), rev: defaultRevState(), mapView: MAP_VIEWS.some(([k]) => k === map) ? map : storedMapView(), smap: defaultSmapState(), crad: defaultRadialState() };
  // Sprung aus dem Detail-Sheet: Knoten der Sektor-Map vorwählen; bis zur ersten Berührung bleibt seine Hypothese im Bild,
  // auch wenn Marktdaten und Hypothesen nachladen und der Baum sich umsortiert.
  let smapJump = !!smapFocus;
  if (smapFocus) { state.smap.panel = smapFocus; state.smap.open.add(smapFocus.split('\u0001')[0]); }
  const rk = { tab: 'dynamics', data: null, err: null, loading: false };
  // Dynamik: Drill-down-Pfad über die Perspektive `cluster` (Mega-Cluster → Sektor → Sub-Sektor).
  const base = withData(candidates);
  const dyn = { path: [] };
  const view = () => (dyn.path.length ? scopeOf(base, 'cluster', dyn.path) : candidates);

  /* Reiter Live: Einzeltitel als Kacheln nach LS-Tagesveränderung, Filter über Mega-Cluster.
     `lv.pending` = wird gerade geladen, `lv.failed` = letzter Versuch ohne Kurs (id → Grund),
     `lv.flash` = Wert hat sich in dieser Runde geändert (id → 'up' | 'down'). */
  const storedTick = () => { try { const v = Number(localStorage.getItem(LIVE_TICK_KEY)); return LIVE_TICKS.some(([m]) => m === v) ? v : 2; } catch { return 2; } };
  const lv = { seg: '', running: false, note: '', pending: new Set(), failed: new Map(), flash: new Map(),
    done: 0, total: 0, tick: storedTick(), nextAt: 0, timer: null, last: null };
  let closed = false;
  const lsChg = (c) => { const v = c?.ls_quote?.change_pct; return v == null || Number.isNaN(Number(v)) ? null : Number(v); };
  const liveSet = () => (lv.seg ? candidates.filter((c) => megaClusterOf(c.sector) === lv.seg) : candidates);
  const hhmm = (ms) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function liveTabHtml() {
    const set = liveSet();
    const all = set.map((c) => ({ c, v: lsChg(c) }));
    const rows = all.filter((r) => r.v != null).sort((a, b) => b.v - a.v);
    const blank = all.filter((r) => r.v == null);
    const up = rows.filter((r) => r.v > 0).length, down = rows.filter((r) => r.v < 0).length;
    const med = median(rows.map((r) => r.v));
    const filter = MEGA_CLUSTERS.map((m) => {
      const n = candidates.filter((c) => megaClusterOf(c.sector) === m.key).length;
      const act = lv.seg === m.key;
      const tip = act ? `${m.label} (${n}) · nochmal tippen: alle` : `Nur ${m.label} (${n})`;
      return `<button type="button" class="subnav-alert${act ? ' is-active' : ''}" data-lv-seg="${m.key}" aria-pressed="${act}" title="${esc(tip)}" aria-label="${esc(tip)}">${icons[MEGA_ICONS[m.key]] ?? ''}</button>`;
    }).join('');
    const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
    const now = Date.now();
    const tile = (r) => {
      const q = r.c.ls_quote;
      const at = q?.checked_at ? new Date(q.checked_at).getTime() : null;
      const fail = lv.failed.get(r.c.id);
      const cls = ['md-tile', 'lv-tile'];
      if (lv.pending.has(r.c.id)) cls.push('is-loading');
      else if (fail) cls.push('is-failed');
      else if (r.v != null && (!at || now - at > LIVE_STALE_MS)) cls.push('is-stale');
      if (lv.flash.has(r.c.id)) cls.push(`lv-flash--${lv.flash.get(r.c.id)}`);
      const state = lv.pending.has(r.c.id) ? 'lädt …' : fail ? `kein neuer Kurs (${fail})` : at ? `Stand ${stamp(q.checked_at)}` : 'noch kein Kurs';
      const tip = `${r.c.name ?? r.c.symbol} · ${r.v != null ? `LS ${fmtPct(r.v, 2)}` : 'kein LS-Kurs'}${q?.price != null ? ` · ${Number(q.price).toFixed(2)} €` : ''} · ${state}`;
      const bg = r.v == null ? 'var(--surface-3)'
        : `color-mix(in srgb, var(${r.v >= 0 ? '--pos' : '--neg'}) ${Math.round(Math.min(Math.abs(r.v) / LIVE_CAP, 1) * 50 + 6)}%, var(--surface-2))`;
      return `<button type="button" class="${cls.join(' ')}" data-id="${esc(r.c.id)}" title="${esc(tip)}" aria-label="${esc(tip)}" style="background:${bg}">
        <span class="md-tile__name">${esc(r.c.symbol)}</span>
        <span class="md-tile__val">${r.v != null ? fmtPct(r.v) : '–'}</span>
        ${fail && !lv.pending.has(r.c.id) ? `<span class="lv-tile__warn" aria-hidden="true">${icons.info}</span>` : ''}
      </button>`;
    };
    const stale = rows.filter((r) => { const at = r.c.ls_quote?.checked_at; return !at || now - new Date(at).getTime() > LIVE_STALE_MS; }).length;
    const notes = [`Lang & Schwarz gegen Vortagesschluss · Farbe ab ±${LIVE_CAP} % voll`];
    if (lv.last) notes.push(`letzte Runde ${hhmm(lv.last)}`);
    if (isMarketWeekend()) notes.push('Wochenende: Ticker ruht (Knopf lädt von Hand)');
    else if (lv.tick && !lv.running && lv.nextAt) notes.push(`nächste ${hhmm(lv.nextAt)}`);
    if (lv.tick && set.length > LIVE_AUTO_MAX) notes.push(`Ticker lädt je Runde die ${LIVE_AUTO_MAX} ältesten Kurse`);
    if (stale && !lv.running) notes.push(`${stale} mit altem Stand (gestrichelt)`);
    if (lv.failed.size && !lv.running) notes.push(`${[...lv.failed.keys()].filter((id) => set.some((c) => c.id === id)).length} ohne neuen Kurs (ⓘ)`);
    if (blank.length) notes.push(`${blank.length} ohne LS-Kurs`);
    if (lv.note) notes.push(lv.note);
    if (onRefreshLs && !liveOn()) notes.push('Live-Schalter aus: kein automatischer LS-Abruf, Knopf lädt von Hand');
    const pct = lv.total ? Math.round((lv.done / lv.total) * 100) : 0;
    return `<div class="md-ctl">
        <div class="lv-filter" role="group" aria-label="Mega-Cluster">${filter}</div>
        ${onRefreshLs ? `<div class="lv-actions">
          <span class="md-ctl__label">Ticker</span>
          <div class="dash-seg">${LIVE_TICKS.map(([m, l]) => `<button type="button" class="dash-seg__btn${m === lv.tick ? ' is-active' : ''}" data-lv-tick="${m}">${l}</button>`).join('')}</div>
          <button type="button" class="btn btn-sm btn-secondary${lv.running ? ' is-busy' : ''}" data-lv-refresh${lv.running ? ' disabled' : ''} title="LS-Kurse der gezeigten Titel jetzt laden" aria-label="LS-Kurse jetzt laden">${icons.refreshCw}${lv.running ? `<span>${lv.done}/${lv.total}</span>` : ''}</button>
        </div>` : ''}
      </div>
      <div class="lv-progress${lv.running ? ' is-on' : ''}" role="progressbar" aria-label="LS-Kurse laden" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      <div class="md-kpis">
        <span><b>${rows.length}</b> Titel${lv.seg ? ` · ${esc(MEGA_CLUSTERS.find((m) => m.key === lv.seg)?.label ?? '')}` : ''}</span>
        <span class="pos">${icons.arrowUp}<b>${up}</b></span>
        <span class="neg">${icons.arrowDown}<b>${down}</b></span>
        <span class="md-kpis__med">Median heute <b class="${tone(med ?? 0)}">${fmtPct(med)}</b></span>
      </div>
      ${all.length ? `<div class="md-tm md-tm--grid lv-grid" data-group="live.tiles">${rows.map(tile).join('')}${blank.map(tile).join('')}</div>`
        : '<p class="dash-empty">Keine Titel in diesem Cluster.</p>'}
      <p class="md-note">${esc(notes.join(' · '))}</p>`;
  }
  function renderLive() {
    if (rk.tab !== 'live' || closed) return;
    const y = bodyEl.scrollTop;
    bodyEl.innerHTML = liveTabHtml();
    bodyEl.scrollTop = y;
    lv.flash.clear();                            // Aufblitzen nur in der Zeichnung, die es zeigt
  }
  // Fortschritt kommt je Titel – höchstens alle 200 ms neu zeichnen.
  let liveDraw = null;
  const renderLiveSoon = () => { liveDraw ??= setTimeout(() => { liveDraw = null; renderLive(); }, 200); };
  const scheduleNext = () => { lv.nextAt = lv.tick ? Date.now() + lv.tick * 60 * 1000 : 0; };

  /** Lädt die LS-Kurse der gezeigten Titel. `auto` = Ticker-Runde (höchstens LIVE_AUTO_MAX, älteste zuerst). */
  async function refreshLive(auto = false) {
    if (!onRefreshLs || lv.running || closed) return;
    const age = (c) => (c.ls_quote?.checked_at ? new Date(c.ls_quote.checked_at).getTime() : 0);
    let targets = [...liveSet()].sort((a, b) => age(a) - age(b));
    if (auto) targets = targets.slice(0, LIVE_AUTO_MAX);
    if (!targets.length) return;
    const before = new Map(targets.map((c) => [c.id, lsChg(c)]));
    lv.running = true; lv.note = ''; lv.done = 0; lv.total = targets.length;
    for (const c of targets) lv.pending.add(c.id);
    renderLive();
    try {
      const res = await onRefreshLs(targets.map((c) => c.id), {
        cancelled: () => closed,
        // Je Titel: fertig (ok/Fehler mit Grund) oder zweiter Anlauf im Hintergrund (`retry`).
        onProgress: ({ id, ok, retry, reason }) => {
          if (retry) { lv.pending.add(id); renderLiveSoon(); return; }
          lv.pending.delete(id);
          if (ok) {
            if (!lv.failed.delete(id)) lv.done++;
            const c = candidates.find((x) => x.id === id);
            const old = before.get(id), cur = lsChg(c);
            if (old != null && cur != null && Math.abs(cur - old) >= 0.005) lv.flash.set(id, cur > old ? 'up' : 'down');
          } else {
            if (!lv.failed.has(id)) lv.done++;
            lv.failed.set(id, reason || 'LS antwortet nicht');
          }
          renderLiveSoon();
        },
      });
      if (res == null) lv.note = 'LS-Kurse brauchen das Backend (nicht im Demo-Modus)';
    } catch (err) { lv.note = `Laden fehlgeschlagen: ${err.message}`; }
    lv.pending.clear();
    lv.running = false;
    lv.last = Date.now();
    scheduleNext();
    renderLive();
  }
  /* Ticker: prüft jede Sekunde, ob eine Runde fällig ist – nur solange der Live-Reiter
     sichtbar ist (Modal offen, nicht hinter einem Detail-Sheet, Browser-Tab im Vordergrund). */
  function startTicker() {
    if (lv.timer || !onRefreshLs) return;
    lv.timer = setInterval(() => {
      if (closed) { clearInterval(lv.timer); return; }
      if (!lv.tick || lv.running || !liveOn() || isMarketWeekend() || rk.tab !== 'live' || overlay.style.display === 'none' || document.visibilityState !== 'visible') return;
      if (lv.nextAt && Date.now() >= lv.nextAt) refreshLive(true);
    }, 1000);
  }
  function showLive() {
    renderLive();
    if (!onRefreshLs) return;
    startTicker();
    if (!lv.last && !lv.running && liveOn() && !isMarketWeekend()) refreshLive(true);   // erste Runde gleich beim Öffnen (nicht Sa/So)
  }

  function pulseBody() {
    const p = pulse(view());
    const med = (f) => { const v = median(view().map(f).filter((x) => x != null)); return v == null ? '–' : Math.round(v); };
    const sc = (k) => (c) => (c.tv_data ? newScores(c)[k]?.total ?? null : null);
    const alerts = (p.buy || p.sell)
      ? `<span class="dash-alert dash-alert--buy">${p.buy} Buy</span><span class="dash-alert dash-alert--sell">${p.sell} Sell</span>`
      : '<span class="dash-muted">keine aktiven Alerts</span>';
    return `<div class="dash-pulse__top">
        <span><b>${p.total}</b> Titel</span>
        <span>Median Score ${med(sc('score'))}</span>
        <span>Median Substanz ${med(sc('sub'))}</span>
      </div>
      <div class="dash-pulse__bot">
        <span class="dash-pulse__alerts">${alerts}</span>
        <span class="dash-muted">Stand: ${stamp(p.lastFetch)} (${timeAgo(p.lastFetch)})</span>
      </div>`;
  }

  /* Signal-Matrix: Zeilen = Gruppen der nächsten Ebene, Spalten = Signale. Die gewählte
     Zelle (`state.sig`) zeigt darunter ihre Titel. Je Pfad gecacht. */
  const sigCache = new Map();
  function sigData() {
    const key = dyn.path.join('>');
    if (!sigCache.has(key)) {
      const sc = scopeOf(base, 'cluster', dyn.path);
      const { title, rows } = groupsFor(sc, 'cluster', dyn.path);
      sigCache.set(key, { columns: signalColumns(sc), rows, rowTitle: title,
        drill: dyn.path.length < PERSPECTIVES.cluster.levels.length });
    }
    return { ...sigCache.get(key), sel: state.sig };
  }
  /* Verknüpfung Signal-Matrix ↔ Setup-Teil: Die Signal-Matrix zählt nur Titel, die die
     Setup-Filter (Zelle, Quintil, Brush) erfüllen; die gewählte Signal-Zelle filtert
     umgekehrt Setup-Matrix, Scatter, Quintile und Trefferliste. */
  /* Karten als Filter (ATH-Map seit 28.11.2026, RSI · Sentiment seit 01.12., alle Karten seit 02.12.2026): Zoom-Ausschnitt,
     ausgeblendete Legenden-Gruppen und eigene Filter einer Karte filtern alle übrigen Grafiken (Signal-Matrix,
     Setup-Matrix inkl. Zeitleiste, Trefferliste, die anderen Karten) – über den ganzen Ausschnitt gerechnet, damit sich
     die Filter nicht im Kreis bedingen. Die Karte selbst zeigt die Titel nach allen übrigen Filtern. Die Auswahl einer
     Karte bleibt beim Umschalten auf eine andere Karte stehen (Pille unter dem Umschalter, × nimmt sie weg).
     EPS/Wachstum ist die Ausnahme: Rechteck und Quintil sind Teil der Setup-Filter (`state.setup.brush`/`.q`). */
  const dynScope = () => scopeOf(base, 'cluster', dyn.path);
  const zsOn = (z) => !!(z.zoom.length || z.off.size);
  const clearZs = (z) => { z.zoom = []; z.off = new Set(); };
  /* Handelsregel je Titel (ruleOf aus app.js, mit Marktlage, Thesen und Themen), einmal je Öffnen gerechnet; nach dem Laden der Marktlage neu. */
  let ruleCache = new Map(), regimeKnown = true;
  const ruleFor = (c) => { if (!ruleCache.has(c)) ruleCache.set(c, ruleOf?.(c) ?? null); return ruleCache.get(c); };
  function ruleGroups(list) {
    const g = new Map();
    regimeKnown = true;
    for (const c of list) { const x = ruleFor(c); if (!x) continue; if (!x.marketKnown) regimeKnown = false; g.set(x.key, [...(g.get(x.key) ?? []), x]); }
    return g;
  }
  const MAPS = {
    score: { label: 'Landkarte', active: () => zsOn(state.score.zs), ids: (sc) => scoreVisibleIds(sc, state.score),
      html: (l) => scoreMapHtml(l, state.score), clear: () => clearZs(state.score.zs) },
    rule: { label: 'Handelsregel', active: () => !!state.rule, ids: (sc) => sc.filter((c) => ruleFor(c)?.key === state.rule).map((c) => c.id),
      clear: () => { state.rule = null; } },
    rsm: { label: 'RSI · Sentiment', active: () => zsOn(state.rsm.zs), ids: (sc) => rsmVisibleIds(sc, state.rsm),
      html: (l) => rsmMapHtml(l, state.rsm), clear: () => clearZs(state.rsm.zs) },
    ath: { label: 'ATH-Map', active: () => zsOn(state.ath.zs), ids: (sc) => athVisibleIds(sc, state.ath),
      html: (l) => athMapHtml(l, state.ath), clear: () => clearZs(state.ath.zs) },
    trend: { label: 'Trend Map', active: () => { const t = state.trend; return zsOn(t.zs) || t.min > 0 || !!t.mkt || t.full; },
      ids: (sc) => trendShowIds(sc, state.trend), html: (l) => trendMapHtml(l, state.trend),
      clear: () => { const t = state.trend; clearZs(t.zs); t.min = 0; t.mkt = ''; t.full = false; } },
    eps: { label: 'EPS/Wachstum', setup: true, active: () => !!(state.setup.brush || state.setup.q != null),
      clear: () => { state.setup.brush = null; state.setup.q = null; } },
    umk: { label: 'Umkehr-Map', active: () => zsOn(state.umk.zs), ids: (sc) => umkVisibleIds(sc, state.umk),
      html: (l) => umkMapHtml(l, state.umk), clear: () => clearZs(state.umk.zs) },
    pt: { label: 'Kursziel-Map', active: () => zsOn(state.pt.zs), ids: (sc) => ptVisibleIds(sc, state.pt),
      html: (l) => ptMapHtml(l, state.pt), clear: () => clearZs(state.pt.zs) },
    scr: { label: 'Sektor-Korrelation', active: () => zsOn(state.scr.zs), ids: (sc) => scrVisibleIds(sc, state.scr),
      html: (l) => scrMapHtml(l, state.scr), clear: () => clearZs(state.scr.zs) },
  };
  const FILTER_MAPS = Object.keys(MAPS).filter((k) => !MAPS[k].setup);
  const inter = (a, b) => (!a ? b : !b ? a : new Set([...a].filter((x) => b.has(x))));
  /* Filter aller Karten, ohne die Karte `skip` selbst. */
  function mapFilter(skip) {
    const parts = [];
    let ids = null;
    for (const k of FILTER_MAPS) {
      if (k === skip || !MAPS[k].active()) continue;
      ids = inter(ids, new Set(MAPS[k].ids(dynScope())));
      parts.push(`${MAPS[k].label}-Ausschnitt`);
    }
    return { ids, label: parts.join(' · ') };
  }
  const setupOnly = () => {
    const m = mapFilter();
    return { ...state.setup, ids: m.ids, idsLabel: m.ids ? m.label : undefined };
  };
  /* Titel nach allen Filtern ausser `skip` ('ath'/'rsm' = ohne den Ausschnitt dieser Karte) – für die Karten. */
  function filteredScope(skip) {
    let sel;
    if (!skip) sel = setupSel();
    else { const sg = sigIds(), m = mapFilter(skip); sel = { ...state.setup, ids: inter(sg.ids, m.ids) }; }
    return hasSetupFilter(sel) ? setupHits(setupModel(), sel).map((m) => m.c) : dynScope();
  }
  function sigIds() {
    const d = sigData();
    const col = d.sel && d.columns.find((c) => c.key === d.sel.col);
    if (!col) return { ids: null };
    const where = d.sel.row === 'all' ? '' : `${d.rows[Number(d.sel.row)]?.name ?? ''} · `;
    return { ids: new Set(selectedIds(d)), idsLabel: `${where}${col.title}` };
  }
  function filterNote(list, skip) {
    const n = list.length, tot = dynScope().length;
    const maps = FILTER_MAPS.filter((k) => k !== skip && MAPS[k].active()).map((k) => MAPS[k].label);
    return n < tot ? `<p class="md-note tm-filter">Gefiltert über Signal-/Setup-Auswahl${maps.length ? ` und ${maps.join(' und ')}` : ''}: ${n} von ${tot} Titeln</p>` : '';
  }
  function sigView() {
    const d = sigData();
    if (!hasSetupFilter(setupOnly())) return d;
    const ok = new Set(setupHits(setupModel(), setupOnly()).map((m) => m.c.id));
    return { ...d, columns: d.columns.map((col) => ({ ...col, rows: col.rows.filter((x) => ok.has(x.c.id)) })) };
  }
  function setupSel() {
    const sg = sigIds(), m = mapFilter();
    if (!sg.ids) return setupOnly();
    return { ...state.setup, ids: inter(sg.ids, m.ids), idsLabel: m.ids ? `${sg.idsLabel} · ${m.label}` : sg.idsLabel };
  }
  /* Setup-Matrix unter der Signal-Matrix: gleicher Ausschnitt, je Pfad gecacht. */
  const setupCache = new Map();
  function setupModel() {
    const key = dyn.path.join('>');
    if (!setupCache.has(key)) setupCache.set(key, buildSetupModel(scopeOf(base, 'cluster', dyn.path)));
    return setupCache.get(key);
  }
  /* Eine Karte ganz oben mit Umschalter (seit 01.12.2026, seit 02.12.2026 sechs Karten): RSI · Sentiment · ATH ·
     Trend · EPS/Wachstum · Umkehr · Kursziele. Es ist immer nur eine zu sehen; die Auswahl der anderen bleibt als
     Filter stehen und steht als Pille unter dem Umschalter (× nimmt sie weg). */
  function mapCardHtml() {
    const v = state.mapView;
    const seg = `<div class="md-ctl tm-ctl dyn-mapseg"><span class="md-ctl__label">Karte</span><div class="dash-seg" role="group" aria-label="Karte">${
      MAP_VIEWS.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === v ? ' is-active' : ''}${k !== v && MAPS[k].active() ? ' has-filter' : ''}" data-map-view="${k}" aria-pressed="${k === v}"${k !== v && MAPS[k].active() ? ' title="Auswahl dieser Karte filtert gerade"' : ''}>${l}</button>`).join('')}</div></div>`;
    const others = MAP_VIEWS.filter(([k]) => k !== v && MAPS[k].active());
    const pills = others.length ? `<div class="dyn-mappills" aria-label="Aktive Karten-Filter"><span class="md-note">Filter aktiv:</span>${others.map(([k]) =>
      `<span class="dyn-mappill"><button type="button" class="dyn-mappill__go" data-map-view="${k}" title="Karte zeigen">${esc(MAPS[k].label)}</button><button type="button" class="dyn-mappill__x" data-map-clear="${k}" title="Auswahl der ${esc(MAPS[k].label)} aufheben" aria-label="Auswahl der ${esc(MAPS[k].label)} aufheben">×</button></span>`).join('')}</div>` : '';
    if (v === 'eps') return seg + pills + epsCardHtml(setupModel(), setupSel());
    const l = filteredScope(v);
    return seg + pills + filterNote(l, v) + MAPS[v].html(l);
  }
  function dynamicsHtml() {
    if (!base.length) return '<p class="dash-empty">Keine Titel mit TV-Daten – erst TV-Daten laden.</p>';
    const curMega = dyn.path[0];
    const segBtns = MEGA_CLUSTERS.map((m) => {
      const label = megaClusterLabel(m.key);
      const n = base.filter((c) => megaClusterOf(c.sector) === m.key).length;
      const act = curMega === label;
      const tip = act ? `${label} (${n}) · nochmal tippen: alle` : `Nur ${label} (${n}) – gilt für alle Grafiken`;
      return `<button type="button" class="subnav-alert${act ? ' is-active' : ''}" data-dyn-seg="${esc(label)}" aria-pressed="${act}" title="${esc(tip)}" aria-label="${esc(tip)}"${n ? '' : ' disabled'}>${icons[MEGA_ICONS[m.key]] ?? ''}</button>`;
    }).join('');
    const crumbs = ['Alle', ...dyn.path].map((name, i) => `${i ? `<span class="md-bc__sep">${icons.chevronRight}</span>` : ''}<button type="button" class="md-bc__btn${i === dyn.path.length ? ' is-current' : ''}" data-dyn-bc="${i}">${esc(name)}</button>`).join('');
    const model = setupModel(), sel = setupSel();
    const open = state.side;
    const toggle = `<button type="button" class="dyn-side__toggle" data-dyn-side aria-expanded="${open}"
      title="${open ? 'Liste einklappen' : 'Liste ausklappen'}" aria-label="${open ? 'Liste einklappen' : 'Liste ausklappen'}">${open ? icons.chevronRight : icons.chevronLeft}</button>`;
    const rail = `<button type="button" class="dyn-side__rail" data-dyn-side aria-expanded="false" title="Liste ausklappen" aria-label="Liste ausklappen">
      ${icons.chevronLeft}<b>${setupHitCount(model, sel)}</b><span>${hasSetupFilter(sel) ? 'Treffer' : 'Titel'}</span></button>`;
    return `<div class="dyn-layout${open ? '' : ' is-collapsed'}">
      <div class="dyn-main">
        <div class="md-ctl dyn-filter"><div class="lv-filter" role="group" aria-label="Mega-Sektor-Filter">${segBtns}</div></div>
        <nav class="md-bc" aria-label="Ausschnitt">${crumbs}</nav>
        ${mapCardHtml()}
        ${ruleOf ? (() => { const g = ruleGroups(filteredScope('rule')); return ruleListHtml(g, state.rule, regimeKnown); })() : ''}
        ${signalMatrixHtml(sigView())}
        ${setupMatrixHtml(model, sel, state.rev)}
        ${subsectorHeatHtml(scopeOf(base, 'cluster', dyn.path), state.heat, all)}
        <div class="dash-pulse">${pulseBody()}</div>
      </div>
      <aside class="dyn-side" aria-label="Unternehmen">${rail}${setupHitsHtml(model, sel, toggle)}</aside>
    </div>`;
  }

  /* Reiter Rankings: Live-Listen (eine zur Zeit), KI-Wochenranking, Tagessieger. */
  const scope = bucket === 'all' ? 'Watchlist' : (BUCKET_LABELS[bucket] ?? bucket);
  let live = null;
  function liveHtml() {
    live ??= monitorRankings(filtered ? candidates : all, { bucket });
    const list = live.lists.find((l) => l.key === state.rkList) ?? live.lists[0];
    return `<section class="dash-card">
      <header class="dash-card__head"><span class="dash-card__icon">${icons.trophy}</span><h3>Rankings</h3>
        <span class="rk-stand">${list.passed} Titel mit Wert</span></header>
      <div class="dash-card__body">
        <div class="md-rkseg"><div class="dash-seg">${MR_LISTS.map((l) => `<button type="button" class="dash-seg__btn${l.key === list.key ? ' is-active' : ''}" data-md-rk="${l.key}">${esc(l.label)}</button>`).join('')}</div></div>
        ${live.pool ? monitorListHtml(list, RK_SHORT) : '<p class="dash-muted">Keine Titel mit TV-Daten – erst TV-Daten laden.</p>'}
        <p class="rk-stand">Live · ${esc(scope)}${filtered ? ' · gefiltert' : ''} (${live.pool} Titel) · höchstens 3 je Sektor · ohne KI</p>
      </div>
    </section>`;
  }
  /* Ranking-Matrix (ganz oben im Reiter): je Titel und bestandener Liste ein Punkt RSI × Score,
     Farbe = Liste. Rechteck ziehen zoomt, die Tabelle darunter zeigt den Ausschnitt. */
  const RK_TONE = { score: '--series-1', substance: '--series-3', entry: '--series-2' };
  const RK_SHORT = Object.fromEntries(MR_LISTS.map((l) => [l.key, l.label]));
  const zs = { rank: { zoom: [], off: new Set() }, trend: state.trend.zs, ath: state.ath.zs, rsm: state.rsm.zs, rev: state.rev.zs, umk: state.umk.zs, pt: state.pt.zs, scr: state.scr.zs, score: state.score.zs };
  let rkPts = null;
  function rankPoints() {
    if (rkPts) return rkPts;
    live ??= monitorRankings(filtered ? candidates : all, { bucket });
    const rows = live.points.filter((m) => m.rsi != null);
    rkPts = [];
    for (const m of rows) for (const l of MR_LISTS) {
      const v = RK_TONE[l.key] ? l.score(m) : null;
      if (v != null) rkPts.push({ id: m.c.id, x: m.rsi, y: v, group: l.key, sym: m.c.symbol, c: m.c, tip: `${m.c.symbol} · ${l.label} ${Math.round(v)} · RSI ${Math.round(m.rsi)}` });
    }
    rkPts.n = rows.length;
    return rkPts;
  }
  const rankTable = (rows) => `<div class="dash-group" data-group="rank.matrix">${rows
    .map((ps) => ({ ps: [...ps].sort((a, b) => b.y - a.y), c: ps[0].c, rsi: ps[0].x }))
    .sort((a, b) => b.ps[0].y - a.ps[0].y)
    .map(({ ps, c, rsi }) => `<button class="dash-row" data-id="${esc(c.id)}">
      <span class="dash-row__sym"><span class="dash-sym">${esc(c.symbol)}</span><span class="dash-ex">${esc(c.name ?? c.exchange ?? '')}</span></span>
      <span class="dash-row__val zs-vals"><span class="zs-chips">${ps.map((p) => `<span class="zs-chip" style="--zs-c:var(${RK_TONE[p.group]})" title="${esc(RK_SHORT[p.group])}">${esc(RK_SHORT[p.group])} <b>${Math.round(p.y)}</b></span>`).join('')}</span>
        <span class="dash-num zs-sub">RSI ${Math.round(rsi)}</span></span></button>`).join('')}</div>`;
  function rankMatrixHtml() {
    const pts = rankPoints();
    if (pts.length < 2) return '';                // ohne TV-Daten keine Matrix
    return zoomScatterHtml({
      key: 'rank', points: pts, full: { x0: 0, x1: 100, y0: 0, y1: 100 }, st: zs.rank,
      groups: MR_LISTS.filter((l) => RK_TONE[l.key]).map((l) => ({ key: l.key, label: l.label, tone: RK_TONE[l.key] })),
      title: 'Ranking-Matrix', xLabel: 'RSI (14)', yLabel: 'Score · Substanz · Einstieg', xShort: 'RSI', yShort: 'Wert',
      refs: [{ axis: 'x', v: 30, label: '30' }, { axis: 'x', v: 70, label: '70' }],
      quads: [{ x: 'r', y: 't', text: 'stark · heiss', cls: 'sm-quad zs-quad--warn' }, { x: 'l', y: 't', text: 'stark · überverkauft' }],
      tableHtml: rankTable,
      note: `${pts.n} Titel · ${scope}${filtered ? ' · gefiltert' : ''} · je Titel ein Punkt für Score, Substanz und Momentum-Einstieg (ab „nahe“)`,
    });
  }
  const RK_SUBS = [['live', 'Live'], ['weekly', 'KI-Ranking'], ['picks', 'Tagessieger']];
  const blobHtml = (what, fn) => (rk.err ? `<p class="dash-muted">${what} konnte nicht geladen werden: ${esc(rk.err)}</p>`
    : rk.data ? fn(rk.data)
    : `<p class="dash-muted"><span class="ls-loading"></span> Lade ${what} …</p>`);
  function rankTabHtml() {
    const body = state.rkSub === 'weekly' ? blobHtml('KI-Wochenranking', weeklyRankingsHtml)
      : state.rkSub === 'picks' ? blobHtml('Tagessieger', dailyPicksHtml)
      : liveHtml();
    return `${rankMatrixHtml()}<div class="md-ctl"><div class="dash-seg">${RK_SUBS.map(([k, l]) => `<button type="button" class="dash-seg__btn${k === state.rkSub ? ' is-active' : ''}" data-rk-sub="${k}">${l}</button>`).join('')}</div></div>
      ${body}`;
  }

  /* ── mount ──────────────────────────────────────────────────────────────── */

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'dashboard-modal-overlay';
  overlay.innerHTML = `
    <div class="modal dash-modal" role="dialog" aria-modal="true" aria-label="Monitor">
      <div class="modal-header">
        <h2 class="dash-title">${icons.activity}<span>Monitor · ${esc(BUCKET_LABELS[bucket] ?? bucket)}${filtered ? ` <small class="dash-filtered" title="${esc(filterNote || 'Die Hauptliste ist gefiltert: alle Grafiken zeigen nur diese Titel')}">${icons.sliders} gefiltert · ${candidates.length} von ${all.length}</small>` : ''}</span></h2>
        <button class="modal-close" id="dash-close" aria-label="Schließen">✕</button>
      </div>
      <div class="tab-bar dash-tabs" role="tablist">
        <button class="tab-btn active" data-dash-tab="dynamics" role="tab" aria-selected="true">Dynamik</button>
        <button class="tab-btn" data-dash-tab="live" role="tab" aria-selected="false">Live</button>
        <button class="tab-btn" data-dash-tab="rankings" role="tab" aria-selected="false">Rankings</button>
        <button class="tab-btn" data-dash-tab="rotation" role="tab" aria-selected="false">Rotation</button>
        <button class="tab-btn" data-dash-tab="smap" role="tab" aria-selected="false">Sektor-Map</button>
      </div>
      <div class="modal-body dash-body"></div>
      <div class="dash-selbar" hidden></div>
    </div>`;
  document.body.appendChild(overlay);

  const bodyEl = overlay.querySelector('.dash-body');
  const modalEl = overlay.querySelector('.dash-modal');
  const selBar = overlay.querySelector('.dash-selbar');
  // Neue Hypothesen/Trend-Checks: Punkt am Reiter Sektor-Map, bis er geöffnet wird (lib/ai-flag.js).
  const smapStamps = () => aiStampsOf?.() ?? aiStamps(rk.data?.briefings);
  if (aiIsNew(aiStampsOf?.(), 'smap')) overlay.querySelector('[data-dash-tab="smap"]')?.insertAdjacentHTML('beforeend', aiDot());

  /* Reiter Sektor-Map: breit Baum links + Detail rechts, schmal Detail unter der Zeile (WIDE_MQ). */
  const wideMq = window.matchMedia(WIDE_MQ);
  // KI-Scores der Sektor-Map: lokal sofort, Blob-Abgleich einmal je Öffnen im Hintergrund.
  state.smap.runs = loadRuns();
  state.smap.market = cachedSectorMarket();
  /* Neue KI-Scores (Import über Link oder „Antwort einfügen“) bei offenem Monitor: Reiter Sektor-Map zeigen. */
  const onOutlook = (ev) => {
    state.smap.runs = ev.detail ?? loadRuns();
    if (rk.tab !== 'smap') overlay.querySelector('[data-dash-tab="smap"]')?.click();
    else renderSmap();
    const note = bodyEl.querySelector('.smap-paste__msg'); if (note) note.textContent = '';
  };
  window.addEventListener('discovery:sector-outlook', onOutlook);
  let smapSynced = false;
  let smapTimer = null;
  const renderSmapSoon = () => { clearTimeout(smapTimer); smapTimer = setTimeout(renderSmap, 250); };
  /* Marktdaten (TV, Cache 12 h) und ETF-Kurse (Branchen-ETFs + MSCI World) für die Sektor-Map. */
  function loadSmapMarket(force = false) {
    if (!marketAuth || (!force && isFresh(state.smap.market))) return;
    state.smap.mktErr = null;
    state.smap.mktProg = { done: 0, total: 14 };
    loadSectorMarket(marketAuth, { force, onProgress: (done, total) => { state.smap.mktProg = { done, total }; renderSmapSoon(); } })
      .then((m) => { if (m) state.smap.market = m; })
      .catch((err) => { state.smap.mktErr = err.message; })
      .finally(() => { state.smap.mktProg = null; renderSmap(); loadSmapEtfs(); });
  }
  function loadSmapEtfs() {
    if (!marketAuth || !state.smap._tree) return;
    const syms = state.smap._tree.flatMap((s) => [s, ...s.subs]).map(etfOfNode).filter(Boolean).map((e) => e.sym);
    loadEtfs(syms, marketAuth, renderSmapSoon).catch(() => {});
  }
  /* Best Performer des gewählten Knotens (TradingView, lib/sector-best.js): ein Abruf je Knoten, Bestand aus allen Buckets. */
  function ensureBest() {
    const b = state.smap.best, key = state.smap.panel;
    if (!key || b.key === key) return;
    Object.assign(b, { key, data: null, err: null, more: false });
    b.sel.clear();
    const [sec, sub] = key.split('\u0001');
    if (!marketAuth) { b.err = 'keine Backend-Verbindung'; return; }
    const node = sub ? { key, level: 'sub', name: sub, sector: sec } : { key, level: 'sector', name: sec };
    Promise.all([loadBest(node, marketAuth), loadKnown?.().catch(() => null)])
      .then(([data, list]) => { if (b.key === key) { b.data = data; b.find = knownFinder(list ?? all); } })
      .catch((err) => { if (b.key === key) b.err = err.message; })
      .finally(() => { if (b.key === key && !closed) renderSmap(); });
  }
  function renderSmap() {
    if (rk.tab !== 'smap') return;
    overlay.querySelector('[data-dash-tab="smap"] .ai-dot')?.remove();
    aiMarkSeen(smapStamps(), 'smap');
    ensureBest();
    const first = !smapSynced;
    if (first) {
      smapSynced = true;
      syncRuns(outlookClient).then((runs) => { state.smap.runs = runs; renderSmap(); }).catch(() => {});
    }
    // Investmenthypothesen (market-Blob, derselbe Abruf wie Rankings); ohne Backend leer statt „Lade …“.
    state.smap.deskErr = outlookClient ? rk.err : null;
    if (!state.smap.desk && (rk.data || !loadRankings || !outlookClient)) state.smap.desk = deskOf(rk.data?.briefings, rk.data?.deskReview);
    state.smap.themes.data = rk.data?.themes ?? null;
    state.smap.themes.greta = gretaThemes(rk.data?.briefings);
    const top = bodyEl.scrollTop, sideKey = state.smap._sideKey, sideTop = bodyEl.querySelector('.smap-side')?.scrollTop ?? 0;
    state.smap._sideKey = state.smap.panel;
    bodyEl.innerHTML = sectorMapHtml(candidates, state.smap, { wide: wideMq.matches, known: all, extra: clusterRadialHtml(base, state.crad) });
    bodyEl.scrollTop = top;
    const side = bodyEl.querySelector('.smap-side');
    if (side && sideKey === state.smap.panel) side.scrollTop = sideTop;
    if (smapJump) (bodyEl.querySelector('.smap-detail .shy') ?? bodyEl.querySelector('.smap-row.is-sel'))?.scrollIntoView({ block: 'center' });
    if (first) { loadSmapMarket(); loadSmapEtfs(); loadData(); }
  }
  for (const ev of ['pointerdown', 'wheel', 'keydown']) overlay.addEventListener(ev, () => { smapJump = false; }, { passive: true });
  const onWide = () => renderSmap();
  wideMq.addEventListener?.('change', onWide);
  // Auf-/Zuklappen der Titelliste merken, damit eine Neuzeichnung sie nicht zurücksetzt.
  bodyEl.addEventListener('toggle', (e) => { if (e.target.matches?.('.smap-list')) state.smap.listOpen = e.target.open; }, true);

  /* Gruppen-Auswahl: jede Gruppe (Abschnitt, Signal-Chips, Ranking-Liste) bekommt eine
     Checkbox „alle N“. Sie erfasst nur die SICHTBAREN Zeilen – eingeklappte hinter
     „+N mehr“ nie; klappt man eine markierte Gruppe auf, wächst die Auswahl mit.
     Gezählt werden nur Titel, die im aktiven Bucket liegen (sonst kann die Liste sie
     nicht zeigen). „In Liste zeigen“ übergibt die Vereinigung an die App. */
  const sel = new Map();                         // Gruppen-Schlüssel → sichtbare IDs
  const inBucket = new Set(candidates.map((c) => c.id));
  const rowIds = (g) => [...new Set([...g.querySelectorAll('[data-id],[data-rk-live],[data-rk-id]')]
    .map((el) => el.dataset.id ?? el.dataset.rkLive ?? el.dataset.rkId)
    .filter((id) => id && inBucket.has(id)))];
  const union = () => new Set([...sel.values()].flat());
  function renderSelBar() {
    const n = union().size;
    selBar.hidden = n === 0;
    selBar.innerHTML = n ? `<span><b>${n}</b> markiert</span>
      <button type="button" class="btn btn-sm btn-secondary" data-sel-clear>Aufheben</button>
      <button type="button" class="btn btn-sm btn-primary" data-sel-show>In Liste zeigen</button>` : '';
  }
  function decorate() {
    const groups = [...bodyEl.querySelectorAll('[data-group], .rk-list')];
    let i = 0;
    for (const g of groups) {
      const key = g.dataset.group ?? `${rk.tab}:${i++}`;
      if (g.dataset.grpDone) continue;           // schon beschriftet (Teil-Neuzeichnung)
      g.dataset.grpDone = '1';
      g.dataset.grpKey = key;
      const ids = rowIds(g);
      if (!ids.length) { sel.delete(key); continue; }
      if (sel.has(key)) sel.set(key, ids);
      const label = document.createElement('label');
      label.className = 'grp-sel';
      label.innerHTML = `<input type="checkbox" data-grp="${esc(key)}"${sel.has(key) ? ' checked' : ''}> alle ${ids.length}`;
      // In eine vorhandene Zwischenzeile (Bullish, Weit darüber …) setzen, sonst eigene Zeile.
      const prev = g.previousElementSibling;
      if (prev?.matches('.dash-sub, .dash-sig__label')) { prev.classList.add('has-grp-sel'); prev.appendChild(label); }
      else g.before(label);
    }
    renderSelBar();
  }
  bodyEl.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-grp]');
    if (!cb) return;
    const g = [...bodyEl.querySelectorAll('[data-grp-key]')].find((x) => x.dataset.grpKey === cb.dataset.grp);
    if (cb.checked && g) sel.set(cb.dataset.grp, rowIds(g)); else sel.delete(cb.dataset.grp);
    renderSelBar();
  });
  selBar.addEventListener('click', (e) => {
    if (e.target.closest('[data-sel-clear]')) {
      sel.clear();
      bodyEl.querySelectorAll('[data-grp]').forEach((cb) => { cb.checked = false; });
      renderSelBar();
    } else if (e.target.closest('[data-sel-show]')) {
      const ids = [...union()];
      ctrl.close();
      onSelectInList?.(ids);
    }
  });
  // Jede Neuzeichnung des Inhalts bekommt die Checkboxen neu.
  new MutationObserver(() => {
    if (bodyEl.querySelector('.grp-sel')) return;
    decorate();
  }).observe(bodyEl, { childList: true });
  decorate();

  /* Jeder Reiter setzt den ganzen Inhalt neu; die Gruppen-Checkboxen kommen über den
     MutationObserver dazu. KI-Ranking, Tagessieger und Rotation teilen einen Abruf des
     market-Blobs (`loadData`). */
  const renderDynamics = () => {
    if (rk.tab !== 'dynamics') return;
    modalEl.classList.add('has-dyn');           // Desktop: breiteres Modal für das Seitenpanel
    const top = bodyEl.scrollTop;                // Setup-Filter zeichnen den Reiter neu, die Stelle bleibt
    bodyEl.innerHTML = dynamicsHtml();
    bodyEl.scrollTop = top;
  };
  const renderRankings = () => {
    if (rk.tab !== 'rankings') return;
    const top = bodyEl.scrollTop;                // Zoom und Legende zeichnen neu, die Stelle bleibt
    bodyEl.innerHTML = rankTabHtml();
    bodyEl.scrollTop = top;
  };
  const renderTab = () => (rk.tab === 'dynamics' ? renderDynamics() : renderRankings());
  async function loadData() {
    if (rk.data || rk.loading || !loadRankings) return;
    rk.loading = true;
    try { rk.data = await loadRankings(); } catch (err) { rk.err = err.message; }
    rk.loading = false;
    renderRankings();
    renderRotation();
    renderSmap();
  }
  function showRankings() {
    renderRankings();
    if (state.rkSub !== 'live') loadData();
  }
  /* Reiter Rotation: Tagesbericht der Auto-Rotation (`auto_rotation` im market-Blob,
     derselbe Abruf wie die Rankings). Der Schalter Probelauf/Scharf gilt ab dem nächsten Lauf. */
  rk.log = { ...LOG_START };
  const renderRotation = () => {
    if (rk.tab !== 'rotation') return;
    const top = bodyEl.scrollTop;                // Filter im Protokoll zeichnen neu, die Stelle bleibt
    bodyEl.innerHTML = rk.err ? `<p class="dash-muted">Rotation konnte nicht geladen werden: ${esc(rk.err)}</p>`
      : rk.data ? rotationTabHtml({ auto: rk.data.auto, find: rk.data.find, day: rk.rotDay, running: rk.rotating, trash: rk.trash, trashOpen: rk.trashOpen, log: rk.log })
      : '<p class="dash-muted"><span class="ls-loading"></span> Lade Rotation …</p>';
    bodyEl.scrollTop = top;
  };
  /* Papierkorb: erst beim Aufklappen laden (eigener Blob). */
  async function openTrash() {
    if (rk.trash?.loading || !loadTrash) return;
    rk.trash = { loading: true };
    try { rk.trash = { items: await loadTrash() }; } catch (err) { rk.trash = { err: err.message }; }
    renderRotation();
  }
  bodyEl.addEventListener('toggle', (e) => {
    if (!e.target.matches?.('[data-rot-trash]') || e.target.open === !!rk.trashOpen) return;
    rk.trashOpen = e.target.open;
    if (rk.trashOpen && !rk.trash?.items) openTrash();
  }, true);
  /* „Jetzt rotieren“: Die Action braucht ein bis drei Minuten. Alle 20 s nach einem neuen Bericht sehen, höchstens 8 min. */
  async function watchRotation(since) {
    for (let i = 0; i < 24 && overlay.isConnected; i++) {
      await new Promise((r) => setTimeout(r, 20e3));
      const data = await loadRankings().catch(() => null);
      const at = data?.auto?.reports?.[0]?.at;
      if (!at || at === since) continue;
      rk.data = data; rk.rotDay = null; rk.trash = null; rk.rotating = false;
      if (rk.trashOpen) openTrash();
      renderRotation();
      onRotated?.(data.auto.reports[0]);
      return;
    }
    rk.rotating = false;
    renderRotation();
  }
  function showRotation() {
    renderRotation();
    loadData();
  }
  overlay.querySelectorAll('[data-dash-tab]').forEach((b) => b.addEventListener('click', () => {
    rk.tab = b.dataset.dashTab;
    modalEl.classList.toggle('has-dyn', rk.tab === 'dynamics');
    overlay.querySelectorAll('[data-dash-tab]').forEach((t) => {
      const on = t === b;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    bodyEl.scrollTop = 0;
    if (rk.tab === 'rankings') showRankings();
    else if (rk.tab === 'rotation') showRotation();
    else if (rk.tab === 'dynamics') renderDynamics();
    else if (rk.tab === 'smap') renderSmap();
    else showLive();
  }));
  bindZoomScatter(bodyEl, {
    onZoom: (key, box) => { if (zs[key]) { zs[key].zoom.push(box); renderTab(); } },
    onTap: (key, id) => { const cand = candidates.find((c) => c.id === id); if (cand) onOpenDetail?.(cand, ctrl); },
  });
  bindClusterRadial(bodyEl, {
    st: state.crad,
    render: () => renderSmap(),
    open: (id) => { const cand = candidates.find((c) => c.id === id); if (cand) onOpenDetail?.(cand, ctrl); },
  });
  bindSetupBrush(bodyEl, (brush) => {
    if (!brush && !state.setup.brush) return;
    state.setup.brush = brush;
    renderDynamics();
  });
  // click statt pointerup: ein Wisch beim Scrollen soll kein Detail öffnen.
  bodyEl.addEventListener('click', async (e) => {
    if (e.target.closest('.grp-sel')) return;
    if (rk.tab === 'smap') {
      if (e.target.closest('.crad:not(.smap-outcard)')) {   // die Outlook-Leiste nutzt nur den Look des Cluster-Rads
        const r = clusterRadialClick(e, state.crad);
        if (r === 'render') renderSmap();
        else if (r?.list) { const ids = r.list.filter((id) => inBucket.has(id)); if (ids.length) { ctrl.close(); onSelectInList?.(ids); } }
        return;
      }
      const r = sectorMapClick(e, state.smap);
      if (r === 'render') renderSmap();
      else if (r?.jump) { renderSmap(); (bodyEl.querySelector('.smap-detail .shy') ?? bodyEl.querySelector('.smap-row.is-sel'))?.scrollIntoView({ block: 'center' }); }
      else if (r?.bestOpen) onOpenHit?.(state.smap.best.find.byId(r.bestOpen), ctrl);
      else if (r?.bestImport) { if (r.bestImport.length) { ctrl.close(); onImportTitles?.(r.bestImport, state.smap.panel.split('\u0001').pop()); } }
      else if (r?.reload) { loadSmapMarket(true); renderSmap(); }
      else if (r?.paste != null) {
        let text = r.paste;
        if (!text && navigator.clipboard?.readText) { try { text = await navigator.clipboard.readText(); } catch { /* keine Freigabe */ } }
        const note = bodyEl.querySelector('.smap-paste__msg');
        if (!text) { if (note) note.textContent = 'Zwischenablage nicht lesbar – Link oder Antwort ins Feld einfügen.'; return; }
        if (!onImportScores?.(text) && note) note.textContent = 'Kein Score-Code gefunden. Einfügen: den Link „Scores in Discovery übernehmen“ (lange drücken → Link kopieren) oder den Codeblock mit #sscore=… am Ende der Antwort.';
        else if (note) note.textContent = 'Wird übernommen …';
      }
      else if (r?.open) { const cand = all.find((c) => c.id === r.open); if (cand) onOpenDetail?.(cand, ctrl); }
      else if (r?.list) {
        const ids = r.list.filter((id) => inBucket.has(id));
        if (!ids.length) return;
        ctrl.close();
        onSelectInList?.(ids);
      }
      else if (r?.copy) {
        const btn = e.target.closest('[data-sm-copy]');
        try { await navigator.clipboard.writeText(state.smap._prompts?.[r.copy] ?? ''); btn.querySelector('span').textContent = 'Kopiert'; }
        catch { btn.querySelector('span').textContent = 'Nicht möglich'; }
      }
      return;
    }
    /* Ranking-Matrix: Zoom zurück, Legende, „In Tabelle öffnen“ (Titel im Ausschnitt). */
    if (zsClick(e, zs)) { renderTab(); return; }
    /* Trend Map: Filter Score/Markt/Größe, Scanner-Sortierung, „In Tabelle öffnen“. */
    if (trendMapClick(e, state.trend)) { renderDynamics(); return; }
    if (athMapClick(e, state.ath)) { renderDynamics(); return; }
    if (umkMapClick(e, state.umk)) { renderDynamics(); return; }
    if (ptMapClick(e, state.pt)) { renderDynamics(); return; }
    if (scrMapClick(e, state.scr)) { renderDynamics(); return; }
    const rl = e.target.closest('[data-rule]');
    if (rl) { state.rule = state.rule === rl.dataset.rule ? null : rl.dataset.rule; renderDynamics(); return; }
    const mapClr = e.target.closest('[data-map-clear]');
    if (mapClr) { MAPS[mapClr.dataset.mapClear]?.clear(); renderDynamics(); return; }
    const mapBtn = e.target.closest('[data-map-view]');
    if (mapBtn) {
      const v = mapBtn.dataset.mapView;
      if (v === state.mapView) return;
      state.mapView = v;                         // Auswahl der bisherigen Karte bleibt als Filter stehen
      try { localStorage.setItem(MAP_VIEW_KEY, v); } catch { /* egal */ }
      renderDynamics();
      return;
    }
    const revWin = e.target.closest('[data-rev-win]');
    if (revWin) { state.rev.win = Number(revWin.dataset.revWin); state.rev.zs.zoom = []; renderDynamics(); return; }
    const zsShow = e.target.closest('[data-zs-show]');
    if (zsShow?.dataset.zsShow === 'rev') {
      const ids = revVisibleIds(setupModel(), setupSel(), state.rev).filter((id) => inBucket.has(id));
      if (!ids.length) return;
      ctrl.close();
      onSelectInList?.(ids);
      return;
    }
    const zsMap = zsShow && FILTER_MAPS.includes(zsShow.dataset.zsShow) ? zsShow.dataset.zsShow : null;
    if (zsMap) {
      const ids = MAPS[zsMap].ids(filteredScope(zsMap)).filter((id) => inBucket.has(id));
      if (!ids.length) return;
      ctrl.close();
      onSelectInList?.(ids);
      return;
    }
    if (zsShow) {
      const ids = [...new Set(zsVisible(rankPoints(), { x0: 0, x1: 100, y0: 0, y1: 100 }, zs.rank).map((p) => p.id))].filter((id) => inBucket.has(id));
      if (!ids.length) return;
      ctrl.close();
      onSelectInList?.(ids);
      return;
    }
    /* Live: Cluster-Filter und Aktualisieren. */
    const lvSeg = e.target.closest('[data-lv-seg]');
    if (lvSeg) { lv.seg = lv.seg === lvSeg.dataset.lvSeg ? '' : lvSeg.dataset.lvSeg; lv.note = ''; renderLive(); return; }
    if (e.target.closest('[data-lv-refresh]')) { refreshLive(false); return; }
    const lvTick = e.target.closest('[data-lv-tick]');
    if (lvTick) {
      lv.tick = Number(lvTick.dataset.lvTick);
      try { localStorage.setItem(LIVE_TICK_KEY, String(lv.tick)); } catch { /* egal */ }
      scheduleNext();
      renderLive();
      return;
    }
    /* Dynamik: Zelle wählen (Titel stehen in der Trefferliste unten), Zeile aufklappen, Brotkrumen. */
    const sigCell = e.target.closest('[data-sig-col]');
    if (sigCell) {
      const { sigRow: row, sigCol: col } = sigCell.dataset;
      state.sig = state.sig && state.sig.row === row && state.sig.col === col ? null : { row, col };
      renderDynamics();
      return;
    }
    /* Setup-Matrix: Zelle, Quintil, Spider-Legende, Zurücksetzen, „In Tabelle öffnen“. */
    const smCell = e.target.closest('[data-sm-cell]');
    if (smCell) {
      const [type, col] = smCell.dataset.smCell.split('|');
      const c = state.setup.cell;
      state.setup.cell = c && c.type === type && c.col === col ? null : { type, col };
      state.rev.zs.zoom = [];                    // Umkehr-Zeitleiste: neuer Ausschnitt
      renderDynamics();
      return;
    }
    const smQ = e.target.closest('[data-sm-q]');
    if (smQ) { const q = Number(smQ.dataset.smQ); state.setup.q = state.setup.q === q ? null : q; renderDynamics(); return; }
    if (e.target.closest('[data-dyn-side]')) {
      state.side = !state.side;
      try { localStorage.setItem(DYN_SIDE_KEY, state.side ? '1' : '0'); } catch { /* egal */ }
      renderDynamics();
      return;
    }
    if (e.target.closest('[data-sm-reset]')) {
      state.setup = { cell: null, q: null, brush: null }; state.sig = null;
      for (const k of FILTER_MAPS) MAPS[k].clear();
      renderDynamics(); return;
    }
    if (e.target.closest('[data-sm-show]')) {
      const ids = setupHits(setupModel(), setupSel()).map((m) => m.c.id).filter((id) => inBucket.has(id));
      if (!ids.length) return;
      ctrl.close();
      onSelectInList?.([...new Set(ids)]);
      return;
    }
    /* Sub-Sektor-Heatmap: Horizont/Sortierung, Filter, Zeile wählen, „In Tabelle öffnen“.
       Die KI-Knöpfe sind normale Links (neuer Tab) und laufen hier nicht durch. */
    const hm = state.heat;
    const hmHz = e.target.closest('[data-hm-hz]');
    if (hmHz) {
      const k = hmHz.dataset.hmHz;
      if (hm.sort === 'perf' && hm.hz === k) hm.asc = !hm.asc; else { hm.sort = 'perf'; hm.hz = k; hm.asc = false; }
      renderDynamics();
      return;
    }
    const hmSort = e.target.closest('[data-hm-sort]');
    if (hmSort) {
      const k = hmSort.dataset.hmSort;
      if (hm.sort === k) hm.asc = !hm.asc; else { hm.sort = k; hm.asc = k === 'name'; }
      renderDynamics();
      return;
    }
    const hmDir = e.target.closest('[data-hm-dir]');
    if (hmDir) { hm.dir = hmDir.dataset.hmDir; renderDynamics(); return; }
    const hmMin = e.target.closest('[data-hm-min]');
    if (hmMin) { hm.min = Number(hmMin.dataset.hmMin); renderDynamics(); return; }
    if (e.target.closest('[data-hm-more]')) { hm.more = !hm.more; renderDynamics(); return; }
    const hmRow = e.target.closest('[data-hm-row]');
    if (hmRow) { hm.sel = hm.sel === hmRow.dataset.hmRow ? null : hmRow.dataset.hmRow; renderDynamics(); return; }
    if (e.target.closest('[data-hm-show]')) {
      const ids = heatSelIds(scopeOf(base, 'cluster', dyn.path), hm).filter((id) => inBucket.has(id));
      if (!ids.length) return;
      ctrl.close();
      onSelectInList?.(ids);
      return;
    }
    const drill = e.target.closest('[data-sig-drill]');
    const crumb = e.target.closest('[data-dyn-bc]');
    const seg = e.target.closest('[data-dyn-seg]');
    if (drill || crumb || seg) {
      dyn.path = seg ? (dyn.path[0] === seg.dataset.dynSeg ? [] : [seg.dataset.dynSeg])
        : drill ? [...dyn.path, drill.dataset.sigDrill] : dyn.path.slice(0, Number(crumb.dataset.dynBc));
      state.sig = null;                          // Zeilen der Matrix ändern sich
      state.setup = { cell: null, q: null, brush: null };   // Quintile und Achsen hängen am Ausschnitt
      for (const k of FILTER_MAPS) state[k].zs.zoom = [];   // Karten: Achsen hängen am Ausschnitt
      renderDynamics();
      return;
    }
    /* Rankings: Unterreiter und Liste. */
    const rkSub = e.target.closest('[data-rk-sub]');
    if (rkSub) { state.rkSub = rkSub.dataset.rkSub; showRankings(); return; }
    const rkBtn = e.target.closest('[data-md-rk]');
    if (rkBtn) { state.rkList = rkBtn.dataset.mdRk; renderRankings(); return; }
    /* Rotation: Lauf wählen und Modus umschalten. */
    const rotDay = e.target.closest('[data-rot-day]');
    if (rotDay) { rk.rotDay = rotDay.dataset.rotDay; rk.log = { ...LOG_START }; renderRotation(); return; }
    if (rk.tab === 'rotation' && rotationLogClick(e, rk.log)) { renderRotation(); return; }
    if (e.target.closest('[data-rot-now]')) {
      if (rk.rotating || !onRotateNow) return;
      const isLive = rk.data?.auto?.mode === 'live';
      if (!confirm(isLive ? 'Jetzt rotieren? Der Lauf ist scharf und verschiebt Titel. Aussortierte landen im Papierkorb.' : 'Probelauf jetzt starten? Es wird nichts verschoben.')) return;
      rk.rotating = true;
      renderRotation();
      if (await onRotateNow().catch(() => false)) watchRotation(rk.data?.auto?.reports?.[0]?.at);
      else { rk.rotating = false; renderRotation(); }
      return;
    }
    if (e.target.closest('[data-trash-all]')) { rk.trash.all = true; renderRotation(); return; }
    const back = e.target.closest('[data-trash-back]');
    if (back) {
      back.disabled = true;
      if (await onRestoreTrash?.(back.dataset.trashBack).catch(() => false)) rk.trash.items = rk.trash.items.filter((c) => c.id !== back.dataset.trashBack);
      renderRotation();
      return;
    }
    const rotMode = e.target.closest('[data-rot-mode]');
    if (rotMode) {
      const mode = rotMode.dataset.rotMode;
      const auto = rk.data?.auto;
      if (rotMode.disabled || !onSetRotationMode || (auto?.mode === 'live' ? 'live' : 'dry') === mode) return;
      if (mode === 'live') {
        const last = auto?.reports?.[0];
        const n = last ? `Der letzte Lauf hätte ${last.enter?.length ?? 0} Titel in die Watchlist und ${last.leave?.length ?? 0} ins Archiv verschoben. ` : '';
        if (!confirm(`${n}Scharf schalten? Ab dem nächsten Lauf wird automatisch verschoben, Aussortierte landen im Papierkorb.`)) return;
      }
      rotMode.disabled = true;
      const ok = await onSetRotationMode(mode).catch(() => false);
      if (ok && rk.data) rk.data.auto = { ...(rk.data.auto ?? {}), mode };
      renderRotation();
      return;
    }
    const live = e.target.closest('[data-rk-live]');
    if (live) {
      const cand = candidates.find((c) => c.id === live.dataset.rkLive);
      if (cand) onOpenDetail?.(cand, ctrl);
      return;
    }
    const row = e.target.closest('[data-rk-id]');
    if (row) onOpenHit?.(rk.data?.byId?.get(row.dataset.rkId), ctrl);
  });

  const hidden = () => overlay.style.display === 'none';
  const ctrl = {
    overlay,
    hide:  () => { overlay.style.display = 'none'; },
    show:  () => { overlay.style.display = ''; },
    close: () => { closed = true; clearInterval(lv.timer); wideMq.removeEventListener?.('change', onWide); window.removeEventListener('discovery:sector-outlook', onOutlook); overlay.remove(); document.removeEventListener('keydown', onKey); },
  };

  const onKey = (e) => { if (e.key === 'Escape' && !hidden()) ctrl.close(); };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('#dash-close').addEventListener('pointerup', ctrl.close);

  overlay.addEventListener('pointerup', (e) => {
    if (e.target === overlay) { ctrl.close(); return; }
    if (e.target.closest('.grp-sel, .dash-selbar')) return;

    const hit = e.target.closest('[data-id]');
    if (hit) {
      const cand = candidates.find((c) => c.id === hit.dataset.id);
      if (cand) onOpenDetail?.(cand, ctrl);
    }
  });

  renderDynamics();                // Dynamik ist der erste Reiter und erscheint beim Öffnen
  // Marktlage für Regel 1 (höchstens alle 6 h, drei Proxy-Runden); mit neuem Stand Urteile neu rechnen.
  loadRegime?.().then((fresh) => { if (fresh && !closed) { ruleCache = new Map(); renderDynamics(); } }).catch(() => {});
  if (tab !== 'dynamics') overlay.querySelector(`[data-dash-tab="${tab}"]`)?.click();   // z. B. nach Übernahme von KI-Scores

  return ctrl;
}
