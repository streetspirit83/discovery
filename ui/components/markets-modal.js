/**
 * Markets modal.
 *
 * Kopfzeile mit den Leitindizes, darunter vier Reiter (seit 27.12.2026, David): „Markt“ (Treemap mit Drill-down, Quelle „Markt“ =
 * market-tv-map.js oder „Bestand“ = market-dashboard.js; darunter zugeklappt Größte Unternehmen bzw. Top/Flop und die Indizes, indices-panel.js,
 * gesteuert vom selben Schalter Sektoren | Länder) · „Sektoren“ (sector-panel.js, vorher Monitor › Sektor-Map) · „Live“ (live-panel.js, vorher Monitor) ·
 * „News“ (index-news.js). Markt und News gelten für den ganzen Markt bzw. Bucket, Sektoren und Live für den Ausschnitt `scope` (gefilterte Liste).
 * Opened from the "Markets" slot in the bottom navigation.
 *
 * Returns a controller { overlay, show, hide, close }: the app hides the modal while a
 * detail sheet opened from the Markt tab is showing and restores it afterwards.
 */

import { icons } from '../lib/icons.js?v=20261103f';
import { createSectorPanel } from './sector-panel.js?v=20261230s';
import { createLivePanel } from './live-panel.js?v=20261228f';
import { mountGroupSelect } from './group-select.js?v=20261228f';
import { aiIsNew, aiDot } from '../lib/ai-flag.js?v=20261228f';
import { renderIndicesPanel } from './indices-panel.js?v=20261228f';
import { createMarketDashboard } from './market-dashboard.js?v=20261230s';
import { normalizeExchange } from '../lib/exchange-map.js?v=20260701b';
import { createTvMarketMap } from './market-tv-map.js?v=20261230s';
import { mountIndexNews } from './index-news.js?v=20261228g';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const DEFAULT_INDICATORS = [
  { label: 'DAX',    value: null, change: null, perf1m: null },
  { label: 'NASDAQ', value: null, change: null, perf1m: null },
  { label: 'SOX',    value: null, change: null, perf1m: null },
  { label: 'NIKKEI', value: null, change: null, perf1m: null },
  { label: 'VIX',    value: null, change: null, perf1m: null },
];

const PREMARKETS_URL = 'https://edition.cnn.com/markets/premarkets';

const INDICATOR_LINKS = {
  DAX:    'https://www.tradingview.com/symbols/XETR-DAX/?utm_source=androidapp&utm_medium=share',
  NASDAQ: 'https://www.tradingview.com/symbols/TVC-NDQ/?utm_source=androidapp&utm_medium=share',
  SOX:    'https://www.tradingview.com/symbols/NASDAQ-SOX/',
  NIKKEI: 'https://www.tradingview.com/symbols/TVC-NI225/?utm_source=androidapp&utm_medium=share',
  VIX:    'https://www.tradingview.com/symbols/CBOE-VIX/?utm_source=androidapp&utm_medium=share',
};

const fmtPct = (v, dec = 2) => (v == null || Number.isNaN(v) ? '–' : `${v >= 0 ? '+' : ''}${Number(v).toFixed(dec)}%`);
const posNeg = (v) => (v == null ? '' : v >= 0 ? 'pos' : 'neg');

function indicatorChip(i) {
  const href = INDICATOR_LINKS[i.label];
  const tip = `${i.label}${i.value != null ? ` ${i.value.toLocaleString('de-DE')}` : ''} · heute ${fmtPct(i.change)} · 1M ${fmtPct(i.perf1m)} – auf TradingView öffnen`;
  // Narrow stacked chip (STYLEGUIDE.md §5): label / today / 1M, each on its own
  // short line so four equal blocks fit in ONE non-wrapping row; the 1M line is
  // one font-step smaller (§2).
  const inner = `<span class="id-ind__label">${i.label}</span>
    <span class="id-ind__val ${posNeg(i.change)}">${i.change != null ? fmtPct(i.change, 1) : '–'}</span>
    <span class="id-ind__m1 ${posNeg(i.perf1m)}">${i.perf1m != null ? fmtPct(i.perf1m, 1) : '–'}<span class="id-ind__m1tag">1M</span></span>`;
  return href
    ? `<a class="id-ind id-ind--link" href="${href}" target="_blank" rel="noopener" title="${tip}">${inner}</a>`
    : `<div class="id-ind" title="${tip}">${inner}</div>`;
}

export function renderMarketsModal({ indicators, onFetchIndicators, onFetchIndexRows, onFetchHeadlines = null, scope = null, sectorOpts = null, liveOpts = null,
  candidates = [], bucketLabel = '', onOpenDetail, onSelectInList, onLoadTvMarket = null, getTvMarketCached = null, onImportTitles = null, start = null } = {}) {
  if (document.getElementById('markets-modal-overlay')) return null;
  let inds = indicators?.length ? indicators : DEFAULT_INDICATORS;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'markets-modal-overlay';
  overlay.innerHTML = `
    <div class="modal markets-modal" role="dialog" aria-modal="true" aria-label="Märkte">
      <div class="modal-header">
        <h2>${icons.barChart2} Märkte</h2>
        <div class="modal-header-actions">
          <a class="link-chip" href="${PREMARKETS_URL}" target="_blank" rel="noopener" title="CNN Pre-Markets öffnen" aria-label="CNN Pre-Markets öffnen">${icons.trendingUp}</a>
          <button class="icon-btn" id="mk-close" aria-label="Schließen">${icons.xMark}</button>
        </div>
      </div>
      <div class="modal-body">
        <div class="id-indicators" id="mk-indicators">${inds.map(indicatorChip).join('')}</div>
        <div class="tab-bar mk-tabs" role="tablist">
          <button class="tab-btn active" data-mktab="market" role="tab" aria-selected="true">Markt</button>
          <button class="tab-btn" data-mktab="sectors" role="tab" aria-selected="false">Sektoren</button>
          <button class="tab-btn" data-mktab="live" role="tab" aria-selected="false">Live</button>
          <button class="tab-btn" data-mktab="news" role="tab" aria-selected="false">News</button>
        </div>
        <div class="mk-tabpanes">
          <div class="tab-panel active" data-mkpane="market" role="tabpanel"><div class="md-main" id="mk-market"></div><div id="mk-indices"></div></div>
          <div class="tab-panel mk-dash" data-mkpane="sectors" role="tabpanel"></div>
          <div class="tab-panel mk-dash" data-mkpane="live" role="tabpanel"></div>
          <div class="tab-panel" data-mkpane="news" role="tabpanel"></div>
        </div>
        <div class="dash-selbar" hidden>        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  /* Reiter „Markt“: Dashboard über die Kandidaten des aktiven Buckets. Jede Änderung
     (Perspektive, Horizont, Farbe, Kachel, Brotkrumen) zeichnet den Reiter neu. */
  const md = createMarketDashboard({ candidates });
  /* Seit 21.12.2026 zwei Quellen: „Markt“ (ganzer Markt, 14 Märkte, components/market-tv-map.js) und „Bestand“
     (aktiver Bucket, market-dashboard.js). Gemerkt in localStorage `discovery_md_src`. */
  const candKey = (sym, ex) => `${String(ex ?? '').toUpperCase()}:${String(sym ?? '').toUpperCase()}`;
  const byKey = new Map(candidates.map((c) => [candKey(c.symbol, normalizeExchange(c.exchange)), c]));
  const tm = createTvMarketMap({
    loadData: onLoadTvMarket, getCached: getTvMarketCached,
    findCandidate: (sym, ex) => byKey.get(candKey(sym, ex)) ?? null,
  });
  let src = 'market';
  try { src = localStorage.getItem('discovery_md_src') === 'own' ? 'own' : 'market'; } catch {}
  if (start?.src === 'market') src = 'market';      // Sprung aus dem Briefing, ohne die gemerkte Quelle zu ändern
  if (!onLoadTvMarket) src = 'own';
  const marketEl = overlay.querySelector('#mk-market');
  const srcBar = () => (onLoadTvMarket ? `<div class="md-ctl md-ctl--src"><span class="md-ctl__label">Quelle</span><div class="dash-seg">${[['market', 'Markt'], ['own', 'Bestand']]
    .map(([k, l]) => `<button type="button" class="dash-seg__btn${k === src ? ' is-active' : ''}" data-md-src="${k}">${l}</button>`).join('')}</div></div>` : '');
  /* Indizes unter der Treemap: eigener Block, der beim Neuzeichnen der Treemap stehen bleibt; Branchen oder Länder nach dem Schalter oben. */
  const idxPanel = renderIndicesPanel(overlay.querySelector('#mk-indices'), { onFetchIndexRows });
  const pane = (key) => overlay.querySelector(`[data-mkpane="${key}"]`);
  const renderMarket = () => {
    idxPanel.setGroup((src === 'market' ? tm : md).st.view === 'country' ? 'laender' : 'branchen');
    if (src === 'market') {
      marketEl.innerHTML = srcBar() + tm.topHtml();
      tm.draw(marketEl);
      tm.ensure(renderMarket);
      return;
    }
    marketEl.innerHTML = srcBar() + (bucketLabel && md.hasData() ? `<p class="md-note">Basis: ${bucketLabel} · ${candidates.length} Titel</p>` : '') + md.topHtml();
    md.draw(marketEl);
  };
  marketEl.addEventListener('toggle', (e) => { const f = e.target.dataset?.mkFold; if (f) (f === 'tm' ? tm : md).st.open = e.target.open; }, true);
  marketEl.addEventListener('change', (e) => { if (src === 'market' && tm.handleChange(e)) renderMarket(); });
  // Vollbild der Treemap (lib/fullscreen.js): Kacheln in der neuen Grösse zeichnen.
  const onFs = (e) => { if (marketEl.contains(e.detail?.el)) (src === 'market' ? tm : md).draw(marketEl); };
  window.addEventListener('discovery:fs', onFs);
  // click statt pointerup: ein Wisch beim Scrollen soll nichts auslösen.
  marketEl.addEventListener('click', (e) => {
    const sb = e.target.closest('[data-md-src]');
    if (sb) {
      if (sb.dataset.mdSrc !== src) { src = sb.dataset.mdSrc; try { localStorage.setItem('discovery_md_src', src); } catch {} renderMarket(); }
      return;
    }
    if (src === 'market') {
      const ta = tm.handleClick(e);
      if (ta?.import) { tm.clearSel(); ctrl.close(); onImportTitles?.(ta.import); return; }
      if (ta?.changed) {
        const y = pane('market')?.scrollTop;
        renderMarket();
        if (e.target.closest('[data-tm-tile],[data-tm-bc],[data-tm-view]')) marketEl.querySelector('.md-bc')?.scrollIntoView({ block: 'nearest' });
        else if (y != null) pane('market').scrollTop = y;
        return;
      }
      const hit = e.target.closest('[data-id]');
      const cand = hit && candidates.find((c) => c.id === hit.dataset.id);
      if (cand) onOpenDetail?.(cand, ctrl);
      return;
    }
    const act = md.handleClick(e);
    if (act?.show) {
      if (!act.show.length) return;
      ctrl.close();
      onSelectInList?.(act.show);
      return;
    }
    if (act?.changed) {
      renderMarket();
      if (e.target.closest('[data-md-tile],[data-md-bc],[data-md-view]')) marketEl.querySelector('.md-bc')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const hit = e.target.closest('[data-id]');
    if (hit) {
      const cand = candidates.find((c) => c.id === hit.dataset.id);
      if (cand) onOpenDetail?.(cand, ctrl);
    }
  });

  /* Reiterwechsel; Sektoren, Live und News entstehen beim ersten Öffnen. */
  let tab = 'market', sectors = null, live = null, newsMounted = false;
  const shown = (key) => tab === key && overlay.isConnected && !hidden();
  const list = scope?.candidates ?? candidates, whole = scope?.universe ?? list;
  const scopeNote = `<p class="md-note mk-scope">${esc(bucketLabel)}${list.length < whole.length ? ` · gefilterte Liste: ${list.length} von ${whole.length} Titeln` : ` · ${whole.length} Titel`}</p>`;
  const openDetail = (cand) => onOpenDetail?.(cand, ctrl);
  function mountPanel(key) {
    if (key === 'sectors') sectors ??= createSectorPanel({ ...(sectorOpts ?? {}), host: pane('sectors'), ctrl, candidates: list, universe: whole, scopeNote, visible: () => shown('sectors'),
      onWant: () => { ctrl.show(); showTab('sectors'); }, onOpenDetail: openDetail, onSelectInList });
    if (key === 'live' && !live) {
      live = createLivePanel({ ...(liveOpts ?? {}), host: pane('live'), candidates: list, scopeNote, visible: () => shown('live'), onOpen: openDetail });
      mountGroupSelect({ bodyEl: pane('live'), selBar: overlay.querySelector('.dash-selbar'), inBucket: new Set(list.map((c) => c.id)), tabKey: () => 'live', onShow: (ids) => { ctrl.close(); onSelectInList?.(ids); } });
    }
  }
  function showTab(key) {
    tab = key;
    overlay.querySelectorAll('[data-mktab]').forEach((b) => {
      const on = b.dataset.mktab === key;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    overlay.querySelectorAll('[data-mkpane]').forEach((p) => p.classList.toggle('active', p.dataset.mkpane === key));
    overlay.querySelector('.markets-modal').classList.toggle('is-live', key === 'live');   // Auswahl-Leiste nur im Reiter Live
    if (key === 'news' && !newsMounted) { newsMounted = true; mountIndexNews(pane('news'), { onFetch: onFetchHeadlines, initial: start?.index }); }
    mountPanel(key);
    if (key === 'sectors') { overlay.querySelector('[data-mktab="sectors"] .ai-dot')?.remove(); sectors.show(); }
    if (key === 'live') live.show();
    if (key === 'market') renderMarket();   // Treemap braucht die Breite des sichtbaren Reiters
  }
  overlay.querySelectorAll('[data-mktab]').forEach((btn) => btn.addEventListener('click', () => { if (btn.dataset.mktab !== tab) showTab(btn.dataset.mktab); }));
  // Neue KI-Scores (Import) bei offenem Modal, Reiter Sektoren noch nie geöffnet; danach hört das Panel selbst zu.
  const onOutlook = () => { if (!sectors) showTab('sectors'); };
  window.addEventListener('discovery:sector-outlook', onOutlook);
  if (aiIsNew(sectorOpts?.aiStampsOf?.(), 'smap')) overlay.querySelector('[data-mktab="sectors"]')?.insertAdjacentHTML('beforeend', aiDot());

  const close = () => {
    sectors?.destroy(); live?.destroy();
    window.removeEventListener('discovery:sector-outlook', onOutlook);
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('discovery:fs', onFs);
  };
  const hidden = () => overlay.style.display === 'none';
  const ctrl = {
    overlay,
    hide: () => { overlay.style.display = 'none'; },
    show: () => { overlay.style.display = ''; },
    close,
  };
  const onKey = (e) => { if (e.key === 'Escape' && !hidden()) close(); };
  overlay.querySelector('#mk-close').addEventListener('pointerup', close);
  overlay.addEventListener('pointerup', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);

  // Fetch live indices (best-effort) and refresh the chips.
  (async () => {
    if (!onFetchIndicators) return;
    try {
      const r = await onFetchIndicators();
      if (Array.isArray(r) && r.length) {
        inds = r;
        const el = overlay.querySelector('#mk-indicators');
        if (el) el.innerHTML = inds.map(indicatorChip).join('');
      }
    } catch { /* keep placeholders */ }
  })();

  renderMarket();
  if (start?.tab && start.tab !== 'market') showTab(start.tab);

  return ctrl;
}
