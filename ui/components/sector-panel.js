/**
 * Märkte › Sektoren (seit 27.12.2026, vorher Monitor › Sektor-Map, David): Steuerung um components/sector-map.js.
 *
 *   Sektor-Map – (seit 14.12.2026, components/sector-map.js) Baum Sektor → Sub-Sektor über den Ausschnitt;
 *               ein Sub-Sektor zeigt KI-Outlook (Import-Link → Inbox) und Titelliste – breit rechts neben dem Baum,
 *               schmal direkt unter der Zeile.
 *
 * `createSectorPanel` zeichnet in `host` (zugleich der Scroll-Bereich) und bindet seine Klicks selbst. `ctrl` = Modal, das beim Öffnen eines Titels verdeckt wird.
 */
import { aiStamps, aiMarkSeen } from '../lib/ai-flag.js?v=20261228f';
import { withData } from '../lib/market-scope.js?v=20261116d';
import { sectorMapHtml, sectorMapClick, defaultSmapState, WIDE_MQ } from './sector-map.js?v=20261229b';
import { deskOf } from '../lib/sector-desk.js?v=20261221c';
import { loadBest, knownFinder } from '../lib/sector-best.js?v=20261222e';
import { loadRuns, syncRuns } from '../lib/sector-outlook.js?v=20261220g';
import { loadSectorMarket, cachedSectorMarket, isFresh, loadEtfs, etfOfNode } from '../lib/sector-market.js?v=20261220g';
import { loadMarketRegime } from '../lib/market-regime.js?v=20261226h';
import { clusterRadialHtml, clusterRadialClick, defaultRadialState, bindClusterRadial } from './cluster-radial.js?v=20261215d';

/* Gretas Einordnung der Prüfliste (seit 27.12.2026): Feld `themes` ihres jüngsten Sonntagseintrags (kind hypo) → { day, by: key → {verdict, text} }. */
function gretaThemes(briefings) {
  const b = (briefings ?? []).filter((x) => x?.kind === 'hypo' && Array.isArray(x.themes) && x.themes.length)
    .sort((a, c) => (a.day < c.day ? 1 : a.day > c.day ? -1 : String(c.saved_at ?? '').localeCompare(String(a.saved_at ?? ''))))[0];
  return b ? { day: b.day, by: new Map(b.themes.filter((t) => t?.key).map((t) => [t.key, t])) } : null;
}


export function createSectorPanel({ host, ctrl, candidates = [], universe = null, scopeNote = '', visible = () => true, onWant = null, focus: smapFocus = null, loadRankings = null, outlookClient = null, marketAuth = null,
  onImportScores = null, loadKnown = null, onImportTitles = null, aiStampsOf = null, onOpenDetail = null, onOpenHit = null, onSelectInList = null }) {
  const all = universe ?? candidates, base = withData(candidates), inBucket = new Set(candidates.map((c) => c.id));
  const state = { smap: defaultSmapState(), crad: defaultRadialState() };
  const rk = { data: null, err: null, loading: false };
  let closed = false;
  // Sprung aus dem Detail-Sheet: Knoten der Sektor-Map vorwählen; bis zur ersten Berührung bleibt seine Hypothese im Bild,
  // auch wenn Marktdaten und Hypothesen nachladen und der Baum sich umsortiert.
  let smapJump = !!smapFocus;
  if (smapFocus) { state.smap.panel = smapFocus; state.smap.open.add(smapFocus.split('\u0001')[0]); }

  // Neue Hypothesen/Trend-Checks: Punkt am Reiter Sektoren, bis er geöffnet wird (lib/ai-flag.js).
  const smapStamps = () => aiStampsOf?.() ?? aiStamps(rk.data?.briefings);

  /* Reiter Sektor-Map: breit Baum links + Detail rechts, schmal Detail unter der Zeile (WIDE_MQ). */
  const wideMq = window.matchMedia(WIDE_MQ);
  // KI-Scores der Sektor-Map: lokal sofort, Blob-Abgleich einmal je Öffnen im Hintergrund.
  state.smap.runs = loadRuns();
  state.smap.market = cachedSectorMarket();
  /* Neue KI-Scores (Import über Link oder „Antwort einfügen“) bei offenem Märkte-Modal: Reiter Sektoren zeigen. */
  const onOutlook = (ev) => {
    state.smap.runs = ev.detail ?? loadRuns();
    if (!visible()) onWant?.();
    renderSmap();
    const note = host.querySelector('.smap-paste__msg'); if (note) note.textContent = '';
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
    if (closed || !visible()) return;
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
    const top = host.scrollTop, sideKey = state.smap._sideKey, sideTop = host.querySelector('.smap-side')?.scrollTop ?? 0;
    state.smap._sideKey = state.smap.panel;
    host.innerHTML = scopeNote + sectorMapHtml(candidates, state.smap, { wide: wideMq.matches, known: all, extra: clusterRadialHtml(base, state.crad) });
    host.scrollTop = top;
    const side = host.querySelector('.smap-side');
    if (side && sideKey === state.smap.panel) side.scrollTop = sideTop;
    if (smapJump) (host.querySelector('.smap-detail .shy') ?? host.querySelector('.smap-row.is-sel'))?.scrollIntoView({ block: 'center' });
    if (first) loadMarketRegime(marketAuth).then((fresh) => { if (fresh) renderSmapSoon(); });   // Rückenwind/Gegenwind, höchstens alle 6 h
    if (first) { loadSmapMarket(); loadSmapEtfs(); loadData(); }
  }
  for (const ev of ['pointerdown', 'wheel', 'keydown']) host.addEventListener(ev, () => { smapJump = false; }, { passive: true });
  const onWide = () => renderSmap();
  wideMq.addEventListener?.('change', onWide);
  // Auf-/Zuklappen der Titelliste merken, damit eine Neuzeichnung sie nicht zurücksetzt.
  host.addEventListener('toggle', (e) => { if (e.target.matches?.('.smap-list')) state.smap.listOpen = e.target.open; }, true);


  async function loadData() {
    if (rk.data || rk.loading || !loadRankings) return;
    rk.loading = true;
    try { rk.data = await loadRankings(); } catch (err) { rk.err = err.message; }
    rk.loading = false;
    if (!closed) renderSmap();
  }
  bindClusterRadial(host, {
    st: state.crad,
    render: () => renderSmap(),
    open: (id) => { const cand = candidates.find((c) => c.id === id); if (cand) onOpenDetail?.(cand, ctrl); },
  });

  // click statt pointerup: ein Wisch beim Scrollen soll kein Detail öffnen.
  host.addEventListener('click', async (e) => {
      if (e.target.closest('.crad:not(.smap-outcard)')) {   // die Outlook-Leiste nutzt nur den Look des Cluster-Rads
        const r = clusterRadialClick(e, state.crad);
        if (r === 'render') renderSmap();
        else if (r?.list) { const ids = r.list.filter((id) => inBucket.has(id)); if (ids.length) { ctrl.close(); onSelectInList?.(ids); } }
        return;
      }
      const r = sectorMapClick(e, state.smap);
      if (r === 'render') renderSmap();
      else if (r?.jump) { renderSmap(); (host.querySelector('.smap-detail .shy') ?? host.querySelector('.smap-row.is-sel'))?.scrollIntoView({ block: 'center' }); }
      else if (r?.bestOpen) onOpenHit?.(state.smap.best.find.byId(r.bestOpen), ctrl);
      else if (r?.bestImport) { if (r.bestImport.length) { ctrl.close(); onImportTitles?.(r.bestImport, state.smap.panel.split('\u0001').pop()); } }
      else if (r?.reload) { loadSmapMarket(true); renderSmap(); }
      else if (r?.paste != null) {
        let text = r.paste;
        if (!text && navigator.clipboard?.readText) { try { text = await navigator.clipboard.readText(); } catch { /* keine Freigabe */ } }
        const note = host.querySelector('.smap-paste__msg');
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
  });
  return { show: renderSmap, destroy: () => { closed = true; clearTimeout(smapTimer); wideMq.removeEventListener?.('change', onWide); window.removeEventListener('discovery:sector-outlook', onOutlook); } };
}
