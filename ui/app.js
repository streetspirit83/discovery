/**
 * Discovery Workspace – Main App
 */

import { COLUMN_FILTERS } from './components/column-filter.js?v=20261231zc';
import { openGlossary } from './components/glossary-modal.js?v=20270102c';
import { CandidateList, glossaryColumns, dupKey, segmentOf, ptUpsidePct, fairUpsidePct } from './components/candidate-list.js?v=20270102d';
import { openCompareBoard } from './components/compare-board.js?v=20261231w';
import { colorFilter } from './components/color-filter.js?v=20261209c';
import { setItemSafe, tidyStorage } from './lib/safe-storage.js?v=20261225b';
import { openColumnEditor } from './components/column-editor.js?v=20270102d';
import { COLOR_TAGS } from './lib/color-tags.js?v=20261206h';
import { CandidateDetail, prognoseOf, coneOf, cardZone, linkChips, nativeCur } from './components/candidate-detail.js?v=20270102b';
import { renderSettingsModal, isConfigured, loadSettings } from './components/settings-modal.js?v=20260814m';
import { renderUploadModal } from './components/upload-modal.js';
import { renderScreenerModal } from './components/screener-modal.js?v=20261123a';
import { renderExportModal } from './components/export-modal.js';
import { renderAlertModal } from './components/alert-modal.js?v=20261231w';
import { openTriggerEditor } from './components/trigger-modal.js?v=20261231w';
import { openNachkaufModal } from './components/nachkauf-modal.js?v=20261222b';
import { openAiPromptModal } from './components/ai-prompt-modal.js?v=20261103f';
import { openPeerImportModal } from './components/peer-import-modal.js?v=20261231w';
import { triggeredCount } from './lib/alerts.js?v=20261231w';
import { renderMarketsModal } from './components/markets-modal.js?v=20261231w';
import { loadTvMarket, tvMarketCached } from './lib/tv-market-data.js?v=20261221g';
import { sma200DistPct } from './lib/sma200-extremes.js?v=20261106b';
import { renderDashboardModal } from './components/dashboard-modal.js?v=20270102d';
import { graveList, revive } from './lib/graveyard.js?v=20270102a';
import { latestPickKeys } from './components/daily-picks-panel.js?v=20261230a';
import { deskOf } from './lib/sector-desk.js?v=20261221c';
import { loadMarketRegime, marketRegime, regimeStale } from './lib/market-regime.js?v=20261226h';
import { setMomentumContext, invalidateMomentumContext, momentumEntry } from './lib/momentum-entry.js?v=20261231w';
import { computeLiveDay, usSession, LIVE_EVERY_MS, berlinDay } from './lib/market-day-live.js?v=20261231w';
import { loadCharts } from './lib/lwc-loader.js?v=20261107b';
import { cacheGet, cachePut } from './lib/blob-cache.js?v=20261107f';
import { attachBars, packBars } from './lib/bars-store.js?v=20261231w';
import { renderMarketBriefingModal } from './components/market-briefing-modal.js?v=20261231a';
import { fetchTrends, fetchMarketRows } from './lib/market-day-data.js?v=20261229c';
import { marketBreadthOf } from './lib/market-day.js?v=20261229c';
import { newsMood } from './lib/market-world.js?v=20261222b';
import { fetchBulletData, fetchBulletQuotes } from './lib/market-bullets.js?v=20261231a';
import { THEME_FEEDS, feedItems, mergeFeeds, customThemes } from './lib/news-themes.js?v=20261230n';
import { packStand, addStand, timeLabel, posIn, hasChange, currentOnly } from './lib/dyn-stands.js?v=20261226e';
import { businessFocus } from './lib/business-focus.js?v=20261229f';
import { tradeRule } from './lib/trade-rules.js?v=20261230k';
import { regionOf } from './lib/score-neu.js?v=20261225d';
import { loadOrder, withPosition, isStale, readMemory, nextMemory, saveMemory, beforeOf, fetchQuotes } from './lib/ls-dynamics.js?v=20261228f';
import { sectorRowOf } from './lib/dyn-groups.js?v=20261229f';
import { mcapUsd } from './lib/compare-data.js?v=20261231w';
import { loadDynamics, dynOf, dynKey } from './lib/live-dynamics.js?v=20261230a';
import { isEtf } from './lib/instrument-type.js?v=20260831a';
import { openRangesModal } from './components/ranges-modal.js?v=20261214a';
import { fetchEurBasis, needsEurBasis, eurBasisFresh, eurBasisFactor } from './lib/eur-basis.js?v=20261103h';
import { fairValue } from './lib/tv-reverse-dcf.js?v=20260814o';
import { rangeInputs, rangeView, rangeOverride, resolveLevels } from './lib/range-levels.js?v=20261104a';
import { rangeAlarmPatch, rangeAlarmOn } from './lib/range-alarm.js?v=20261104b';
import { renderControlModal, criteriaNote } from './components/control-modal.js?v=20270102d';
import { renderCompareModal } from './components/compare-modal.js?v=20261231w';
import { loadStorageClient } from './lib/storage-client.js?v=20261225h';
import { enrichBulk } from './lib/claude-api.js';
import { fetchTVEnrichment, fetchFxRate, fetchMarketIndicators, EXCHANGE_CURRENCY } from './lib/tv-enrichment.js?v=20261226b';
import { fetchIndexRows } from './lib/tv-indices.js?v=20261226b';
import { trackSignals } from './lib/signal-tracker.js?v=20261230t';
import { fetchCompanyProfile, fetchCompanyNews, fetchLatestTranscript, compactProfile, cachedCompanyProfile } from './lib/company-profile.js?v=20261101b';
import { fetchTvNews, buildTvNews, mergeNews } from './lib/tv-news.js?v=20261226b';
import { netBalance } from './lib/analyst-events.js?v=20261226b';
import { fetchStocktwitsSentiment } from './lib/stocktwits-sentiment.js?v=20261231w';
import { fetchFmpValuation } from './lib/fmp-valuation.js?v=20261231w';
import { fetchYahooTargets, yahooSymbol, yahooFresh } from './lib/analyst-targets.js?v=20260819g';
import { fetchLsQuote } from './lib/ls-intraday.js?v=20261026a';
import { fetchLsHistory, cachedLsHistory } from './lib/ls-history.js?v=20261213a';
import { isMarketWeekend } from './lib/market-hours.js?v=20261201a';
import { checkTradeRepublic } from './lib/tr-check.js?v=20260807a';
import { autoFetchPlan } from './lib/detail-autofetch.js?v=20260918a';
import { buildResearchPrompt, PROMPT_TEMPLATES } from './lib/research-prompt.js?v=20261026b';
import { promptUrl } from './lib/quick-take-prompt.js?v=20261204a';
import { resolvePrimaryByIsin } from './lib/symbol-search.js?v=20260807a';
import { parsePeerHash, candidateKey } from './lib/peer-import.js?v=20261231w';
import { parseScoreHash, sectorCode, addRun } from './lib/sector-outlook.js?v=20261231w';
import { cachedSectorMarket } from './lib/sector-market.js?v=20261231w';
import { buildSectorTree } from './lib/sector-tree.js?v=20261231w';
import { buildLinks } from './lib/link-builder.js';
import { normalizeExchange } from './lib/exchange-map.js';
import { MOCK_INBOX, MOCK_ARCHIVE, MOCK_EXPORT, MOCK_WATCH } from './lib/schema.js';
import { icons } from './lib/icons.js?v=20261204b';
import { NEWS_FEEDS, newsRegions, newsBySchedule } from './lib/market-schedule.js?v=20261230d';
import { translateCached } from './lib/translate.js?v=20261229f';
import { marketStatus } from './lib/market-open.js?v=20261230a';
import { aiStamps, aiIsNew, BRIEFING_SLOTS } from './lib/ai-flag.js?v=20261228f';
import { initTapGuard } from './lib/tap-guard.js?v=20261228i';
import { fullRefresh, refreshNotice } from './lib/full-refresh.js?v=20261229a';
import { initFullscreen } from './lib/fullscreen.js?v=20261223a';
import { MEGA_CLUSTERS } from './lib/sector-clusters.js?v=20260807a';
import { newScores } from './lib/new-scores.js?v=20261225d';
import { ADAPTERS, triggerAdapter, hasGithubPat } from './lib/adapter-trigger.js?v=20261123a';
import { fetchMerklisteEntries, applyMerklisteEntries, normCompanyName, nameToken, uniqueTokenMap } from './lib/merkliste-import.js?v=20261202g';
import { openPortfolioModal } from './components/portfolio-modal.js?v=20261231w';
import { viewStart, viewEnd, STALE_DAYS, initViewSync } from './lib/view-tracker.js?v=20261208c';
import { computeBias, biasRingSVG, biasLabel } from './lib/tv-sentiment.js?v=20260807a';
import { fetchSwingAnalysis, isUsTicker, swingErrorText } from './lib/tv-swings.js?v=20261231w';
import { peerStats, etfRelation, sectorEtf } from './lib/sector-context.js?v=20261220g';
import { fetchEtfBars } from './lib/sector-etf-fetch.js?v=20261231w';
import { loadSectorEtfs } from './lib/sector-corr.js?v=20261231w';

// ── Inline Lucide SVG for shell icons ─────────────────────────────────────────
const luc = (d, s = 20) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

const L = {
  filter:   luc('<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>'),
  refresh:  luc('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  zap:      luc('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
  upload:   luc('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
  scope:    luc('<circle cx="17" cy="3" r="2"/><path d="M2 22 13 11"/><path d="m10.3 10.3 10.7-7 2.7 2.7-7 10.7"/><path d="m5.3 15.3 3.4 3.4"/>'),
  briefing: luc('<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>'),
  ranges:   luc('<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>'),
  sun:      luc('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'),
  moon:     luc('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
  download: luc('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
  settings: luc('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  home:     luc('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
  intraday: luc('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'),
  bell:     luc('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),
  inbox:    luc('<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'),
  portfolio:luc('<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),
  markets:  luc('<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>'),
  archive:  luc('<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
  checkSq:  luc('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m9 12 2 2 4-4"/>'),
  layers:   luc('<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>'),
  bookmark: luc('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>'),
  activity: luc('<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>', 16),
};

// ── UI state (persisted) ───────────────────────────────────────────────────────
const UI_KEY = 'discovery.ui.v1';
const uiState = (() => {
  // Dropdown-Filter (fCap/fSector/fScore/fTr/fLsTrend) sind Mehrfachauswahl →
  // Arrays. fBroker/fAlerts/fDup bleiben Toggles (String).
  const def = { view: 'standard', bucket: 'inbox', theme: 'light', fState: '', fCap: [], fSector: [], fMega: [], fBroker: '', fScore: [], fTr: [], fAlerts: '', fLsTrend: [], fDup: '', fSeg: '', currency: 'USD', liveCols: false, cards: false, fColor: [], fType: '' };
  let s;
  try { s = { ...def, ...JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') }; }
  catch { s = { ...def }; }
  // Migrate persisted view modes from the old 3-view layout
  if (!['standard', 'trade', 'score', 'meta', 'price', 'fundamentals'].includes(s.view)) s.view = 'standard';
  // Migrate the multi-select filters from the old single-value strings to arrays.
  const toArr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  s.fCap = toArr(s.fCap); s.fSector = toArr(s.fSector); s.fMega = toArr(s.fMega); s.fScore = toArr(s.fScore);
  s.fTr = toArr(s.fTr); s.fLsTrend = toArr(s.fLsTrend);
  // Seit 06.12.2026 ohne Dropdowns Score · Size · TR · LS-Trend: alte gespeicherte Auswahl darf nicht unsichtbar weiterfiltern.
  s.fScore = []; s.fCap = []; s.fTr = []; s.fLsTrend = []; s.fMega = []; s.fSector = [];
  // Start immer mit der ★-Liste (Portfolio); abschalten gilt nur für die laufende Sitzung.
  s.fBroker = 'star';
  return s;
})();
function saveUiState() {
  setItemSafe(UI_KEY, JSON.stringify(uiState));
}

// ── App globals ────────────────────────────────────────────────────────────────
let useMock = !isConfigured();
let currentBlobType = uiState.bucket ?? 'inbox';
let allBlobs = { inbox: null, archive: null, export: null, watch: null, all: null };
let candidateList = null;
let candidateDetail = null;
let storageClient = null;
let merklisteMaps = null; // { bySym } of entry_price_manual from merkliste "main"

// Sheet open-state tracking (avoids querying class lists in conditionals)
let detailSheetOpen = false;
let returnToMonitor = null; // set when a detail sheet is opened from the Monitor dashboard
let returnClose = null;     // schliesst dieses Modal ganz (Sektor-Badge im Detail-Sheet → Tabelle)
let bucketSheetOpen = false;
let runSheetOpen = false;

// ── Toast ──────────────────────────────────────────────────────────────────────
function toast(msg, type = 'info', duration = 3000) {
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), duration);
}

// ── EUR/USD exchange rate ──────────────────────────────────────────────────────
// Live rate (cached from the TV forex scanner) takes precedence over the
// manual value from the settings modal.
function resolveFxRate() {
  const live = parseFloat(localStorage.getItem('discovery_fx_eurusd_live') ?? '');
  if (Number.isFinite(live) && live > 0) return live;
  const manual = parseFloat((localStorage.getItem('discovery_fx_eurusd') ?? '').replace(',', '.'));
  return Number.isFinite(manual) && manual > 0 ? manual : null;
}

async function refreshFxRate() {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return;
  const rate = await fetchFxRate({ backendUrl, secret });
  if (rate) {
    localStorage.setItem('discovery_fx_eurusd_live', String(rate));
    candidateList?.setFxRate(rate);
  }
}

// ── Momentum-Check für ausgewählte Ticker ──────────────────────────────────────
async function runMomentumCheckForSelection() {
  if (!candidateList) return;
  const ids = [...candidateList.selected];
  if (ids.length === 0) {
    toast('Ticker per Checkbox auswählen, dann Momentum-Check starten', 'info', 3500);
    return;
  }
  const updates = candidateList.runMomentumCheck(ids);
  const verdicts = updates.map((u) => u.updates.momentum_check?.verdict);
  const g = verdicts.filter((v) => v === 'green').length;
  const y = verdicts.filter((v) => v === 'yellow').length;
  const r = verdicts.filter((v) => v === 'red').length;
  const n = verdicts.filter((v) => v == null).length;
  toast(`Momentum-Check: 🟢 ${g} · 🟡 ${y} · 🔴 ${r}${n ? ` · ${n}× zu wenig Daten` : ''}`, 'success', 5000);

  if (!useMock) {
    try {
      await storageClient.bulkUpdateCandidates(currentBlobType, updates);
    } catch (err) {
      toast(`Speichern fehlgeschlagen (UI bleibt aktuell): ${err.message}`, 'error');
    }
  }
}

// ── Trade Republic check für ausgewählte Ticker ─────────────────────────────────
async function runTrCheckForSelection(idsArg) {
  if (!candidateList) return;
  const ids = idsArg ?? [...candidateList.selected];
  if (ids.length === 0) {
    toast('Ticker per Checkbox auswählen, dann TR-Check starten', 'info', 3500);
    return;
  }
  if (useMock) { toast('TR-Check nicht im Mock-Modus verfügbar (Backend nötig)', 'error'); return; }
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }

  // LS matching needs an ISIN. Backfill missing ISINs via the TV scanner first
  // so a single TR-Check works without a separate "TV Daten" run.
  const blob = allBlobs[currentBlobType];
  const isISIN = (v) => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(v ?? '').toUpperCase());
  const missing = (blob?.candidates ?? []).filter((c) => ids.includes(c.id) && !isISIN(c.isin));
  if (missing.length) {
    toast(`🔍 Lade ISIN via TV für ${missing.length} Ticker…`, 'info', 10000);
    try {
      const enr = await fetchTVEnrichment(missing, { backendUrl, secret });
      const tvUpdates = [];
      for (const [cid, upd] of enr) {
        const c = missing.find((x) => x.id === cid);
        if (c) { Object.assign(c, upd); tvUpdates.push({ candidate_id: cid, updates: upd }); }
      }
      if (tvUpdates.length) await storageClient.bulkUpdateCandidates(currentBlobType, tvUpdates).catch(() => {});
    } catch (err) {
      console.warn('[TR] ISIN backfill failed:', err.message);
    }
  }

  toast(`🛒 Prüfe Trade-Republic-Handelbarkeit für ${ids.length} Ticker…`, 'info', 12000);
  let updates;
  try {
    updates = await candidateList.runTrCheck(ids, { backendUrl, secret });
  } catch (err) {
    toast(`TR-Check fehlgeschlagen: ${err.message}`, 'error');
    return;
  }
  const yes = updates.filter((u) => u.updates.tr_check?.tradable === true).length;
  const no  = updates.filter((u) => u.updates.tr_check?.tradable === false).length;
  const unk = updates.length - yes - no;
  toast(`TR-Check: ✓ ${yes} handelbar · ✗ ${no} nicht · ${unk ? `? ${unk} unklar` : ''}`.trim(), 'success', 6000);

  try {
    await storageClient.bulkUpdateCandidates(currentBlobType, updates);
  } catch (err) {
    toast(`Speichern fehlgeschlagen (UI bleibt aktuell): ${err.message}`, 'error');
  }
}

// ── Lang & Schwarz Echtzeitkurs für ausgewählte Ticker ──────────────────────────
async function runLsQuoteForSelection(idsArg) {
  if (!candidateList) return;
  const ids = idsArg ?? [...candidateList.selected];
  if (ids.length === 0) {
    toast('Ticker per Checkbox auswählen, dann LS-Kurs starten', 'info', 3500);
    return;
  }
  if (useMock) { toast('LS-Kurs nicht im Mock-Modus verfügbar (Backend nötig)', 'error'); return; }
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }

  // LS resolves via the cached ls_id (from a prior TR-Check) or, failing that, the
  // ISIN. Backfill missing ISINs via TV so the lookup can succeed in one click.
  const blob = allBlobs[currentBlobType];
  const isISIN = (v) => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(v ?? '').toUpperCase());
  const missing = (blob?.candidates ?? []).filter(
    (c) => ids.includes(c.id) && c.tr_check?.ls_id == null && !isISIN(c.isin),
  );
  if (missing.length) {
    toast(`🔍 Lade ISIN via TV für ${missing.length} Ticker…`, 'info', 10000);
    try {
      const enr = await fetchTVEnrichment(missing, { backendUrl, secret });
      const tvUpdates = [];
      for (const [cid, upd] of enr) {
        const c = missing.find((x) => x.id === cid);
        if (c) { Object.assign(c, upd); tvUpdates.push({ candidate_id: cid, updates: upd }); }
      }
      if (tvUpdates.length) await storageClient.bulkUpdateCandidates(currentBlobType, tvUpdates).catch(() => {});
    } catch (err) { console.warn('[LS] ISIN backfill failed:', err.message); }
  }

  toast(`📈 Lade LS-Echtzeitkurse für ${ids.length} Ticker…`, 'info', 12000);
  let updates;
  try {
    updates = await candidateList.runLsQuote(ids, { backendUrl, secret });
  } catch (err) {
    toast(`LS-Kurs fehlgeschlagen: ${err.message}`, 'error');
    return;
  }
  const ok   = updates.filter((u) => u.updates.ls_quote?.price != null).length;
  const fail = updates.length - ok;
  toast(`LS-Kurs: 📈 ${ok} geladen${fail ? ` · ${fail} ohne Kurs` : ''} · Spalte „LS“ in der Preis-Ansicht`, 'success', 6000);

  try {
    await storageClient.bulkUpdateCandidates(currentBlobType, updates);
  } catch (err) {
    toast(`Speichern fehlgeschlagen (UI bleibt aktuell): ${err.message}`, 'error');
  }
}

/* Gefilterte Liste → frische LS-Kurse (seit 25.11.2026, ersetzt die reine ★-Startaktualisierung).
   Nach jeder Zeichnung der Tabelle (`onAfterRender`) prüft die App mit 0,9 s Verzögerung: Ist die Liste
   gefiltert (weniger Titel als der Bucket – Filter, Suche, ★/Auge, Trefferliste) und hat sich die
   Auswahl seit dem letzten Abruf geändert, holt `refreshLsFor` still die LS-Kurse dieser Titel
   (nur Kurse älter als 2 min, älteste zuerst, höchstens 120 je Runde). Fehlversuche behalten den alten
   Kurs, gespeichert werden nur Treffer. Wartet, bis der Blob-Abgleich (`revalidating`) durch ist. */
const LS_FILTER_FRESH_MS = 2 * 60e3;
const LS_FILTER_MAX = 120;
let lsFilterTimer = null;
let lsFilterSig = '';
let lsFilterBusy = false;
function scheduleFilteredLs() {
  if (useMock || !candidateList) return;
  if (!uiState.liveCols) return;                 // Live-Schalter aus: nie automatisch LS holen
  if (isMarketWeekend()) return;                 // Sa/So: Börsen zu, kein automatischer Abruf
  clearTimeout(lsFilterTimer);
  lsFilterTimer = setTimeout(runFilteredLs, 900);
}
let lsFilterWait = 0;
/* Dezentes Status-Label unten links: was gerade geholt wird, danach kurz das Ergebnis. */
function lsStatus(text, { busy = false, hideIn = 0 } = {}) {
  let el = document.getElementById('ls-status');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ls-status';
    el.className = 'ls-status';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  clearTimeout(el._hide);
  if (!text) { el.classList.remove('is-on'); return; }
  el.innerHTML = `<span class="ls-status__ic${busy ? ' is-spin' : ''}">${icons.refreshCw}</span><span>${text}</span>`;
  el.classList.add('is-on');
  if (hideIn) el._hide = setTimeout(() => el.classList.remove('is-on'), hideIn);
}
/* Nicht-aufzählbare Marken am Kurs-Objekt (landen nie im Blob): `_fetching` pulsiert den Wert,
   `_flash` lässt einen frisch geholten Kurs kurz aufleuchten. */
const lsMark = (q, key, on) => { if (q && typeof q === 'object') Object.defineProperty(q, key, { value: on, configurable: true, enumerable: false, writable: true }); };
async function runFilteredLs() {
  // Blob-Abgleich abwarten, aber höchstens ~15 s (sonst blieb der Abruf bei einem hängenden Abgleich ganz aus).
  if ((revalidating > 0 && lsFilterWait < 15) || lsFilterBusy) {
    if (revalidating > 0) lsFilterWait++;
    clearTimeout(lsFilterTimer); lsFilterTimer = setTimeout(runFilteredLs, 1000); return;
  }
  lsFilterWait = 0;
  const total = allBlobs[currentBlobType]?.candidates?.length ?? 0;
  const rows = candidateList.getFiltered();
  if (!rows.length || rows.length >= total) { lsFilterSig = ''; return; }
  const sig = `${currentBlobType}|${rows.map((c) => c.id).sort().join(',')}`;
  if (sig === lsFilterSig) return;
  lsFilterSig = sig;
  const age = (c) => { const t = Date.parse(c.ls_quote?.checked_at ?? ''); return Number.isFinite(t) ? Date.now() - t : Infinity; };
  const targets = rows.filter((c) => age(c) > LS_FILTER_FRESH_MS)
    .sort((a, b) => age(b) - age(a)).slice(0, LS_FILTER_MAX);
  if (!targets.length) return;
  lsFilterBusy = true;
  let done = 0, okN = 0;
  const n = targets.length;
  targets.forEach((c) => lsMark(c.ls_quote, '_fetching', true));
  candidateList.renderRowsSoon(0);
  lsStatus(`LS-Kurse · 0/${n}`, { busy: true });
  const byId = new Map(targets.map((c) => [c.id, c]));
  try {
    const r = await refreshLsFor(targets.map((c) => c.id), {
      onProgress: ({ id, ok, retry }) => {
        if (retry) return;
        done++;
        if (ok) { okN++; const c = byId.get(id); lsMark(c?.ls_quote, '_flash', true); setTimeout(() => lsMark(c?.ls_quote, '_flash', false), 1600); }
        lsStatus(`LS-Kurse · ${Math.min(done, n)}/${n}`, { busy: true });
        candidateList.renderRowsSoon(250);
      },
    });
    if (r == null) { lsStatus(''); return; }
    lsStatus(`LS aktualisiert · ${r.ok}/${n}${r.fail ? ` · ${r.fail} ohne Kurs` : ''}`, { hideIn: 2500 });
  } catch (err) {
    console.warn('[LS] Filter-Aktualisierung fehlgeschlagen:', err.message);
    lsStatus('LS-Kurse: Abruf fehlgeschlagen', { hideIn: 3500 });
  } finally {
    targets.forEach((c) => lsMark(c.ls_quote, '_fetching', false));   // Fehlversuche behalten den alten Kurs
    candidateList.renderRowsSoon(0);
    lsFilterBusy = false;
  }
}

/* Monitor-Reiter „Live“: LS-Kurse der übergebenen Titel neu holen (Reihenfolge wie übergeben,
   Wellen von 6). Ein Fehlversuch behält den alten Kurs und wird im Hintergrund bis zu zweimal
   nachgeladen; gespeichert werden nur Treffer, einmal am Ende. Titel ohne ISIN/LS-ID bekommen
   die ISIN einmal je Sitzung über TV. `onProgress({id, ok, reason})` je Titel,
   `onProgress({id, retry:true})` vor einem zweiten Anlauf. null = kein Backend (Demo-Modus). */
const lsIsinTried = new Set();
const LS_WAVE = 6;                              // wie NET_BATCH in candidate-list.js
/* Aufgeklappte Karte: LS-Historie einmal je Sitzung und heutiger Verlauf (höchstens alle 5 min), unabhängig vom Live-Schalter. */
async function loadCardData(c) {
  const auth = { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') };
  if (!auth.backendUrl || !auth.secret) return;
  const age = Date.now() - Date.parse(c.ls_quote?.checked_at ?? 0);
  const due = !(c.ls_quote?.series?.length > 1 && (age < 5 * 60e3 || (isMarketWeekend() && age < 12 * 3600e3)));
  await Promise.all([fetchLsHistory(c, auth), due ? refreshLsFor([c.id]) : null]);
}

async function refreshLsFor(ids, { onProgress, cancelled } = {}) {
  if (useMock || !storageClient || !candidateList) return null;
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return null;
  const auth = { backendUrl, secret };
  const bucket = currentBlobType;
  const byId = new Map((allBlobs[bucket]?.candidates ?? []).map((c) => [c.id, c]));
  const targets = ids.map((id) => byId.get(id)).filter(Boolean);

  const isISIN = (v) => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(v ?? '').toUpperCase());
  const missing = targets.filter((c) => c.tr_check?.ls_id == null && c.ls_quote?.instrument_id == null
    && !isISIN(c.isin) && !lsIsinTried.has(c.id));
  if (missing.length) {
    missing.forEach((c) => lsIsinTried.add(c.id));
    try {
      const enr = await fetchTVEnrichment(missing, auth);
      const tvUpdates = [];
      for (const [cid, upd] of enr) {
        const c = byId.get(cid);
        if (c) { Object.assign(c, upd); tvUpdates.push({ candidate_id: cid, updates: upd }); }
      }
      if (tvUpdates.length) await storageClient.bulkUpdateCandidates(bucket, tvUpdates).catch(() => {});
    } catch (err) { console.warn('[LS] ISIN-Nachschlag fehlgeschlagen:', err.message); }
  }

  const ok = [];
  const gone = [];                               // ohne ISIN: Nachladen zwecklos
  const pass = async (list) => {
    const failed = [];
    for (let i = 0; i < list.length; i += LS_WAVE) {
      if (cancelled?.()) { failed.push(...list.slice(i)); break; }
      await Promise.all(list.slice(i, i + LS_WAVE).map(async (c) => {
        let q;
        try { q = await fetchLsQuote(c, auth); } catch (err) { q = { error: err.message }; }
        if (q?.price != null) {
          const old = c.ls_quote;
          c.ls_quote = q;
          if (old?.price != null) lsMark(q, '_from', { price: old.price, chg: old.change_pct, at: performance.now() });   // Karten zählen vom alten zum neuen Kurs
          ok.push({ candidate_id: c.id, updates: { ls_quote: q } });
          onProgress?.({ id: c.id, ok: true });
        } else if (q?.no_isin) {
          gone.push(c);
          onProgress?.({ id: c.id, ok: false, reason: 'keine ISIN' });
        } else {
          failed.push(c);
          onProgress?.({ id: c.id, ok: false, reason: q?.error ?? 'kein Kurs' });
        }
      }));
    }
    return failed;
  };
  let failed = await pass(targets);
  for (let attempt = 1; attempt <= 2 && failed.length && !cancelled?.(); attempt++) {
    await new Promise((r) => setTimeout(r, 1500 * attempt));
    failed.forEach((c) => onProgress?.({ id: c.id, retry: true }));
    failed = await pass(failed);
  }
  candidateList.renderRowsSoon();
  if (ok.length && currentBlobType === bucket) {
    storageClient.bulkUpdateCandidates(bucket, ok).catch((err) => console.warn('[LS] Speichern:', err.message));
  }
  return { ok: ok.length, fail: failed.length + gone.length };
}

/* TradingView-Headlines zu einem Index-Symbol (Markets › News). Gleicher Feed und gleiche Aufbereitung
   wie der News-Tab im Detail-Sheet, 30 min Cache je Symbol und Sprache, Fehler werden nicht gecacht. */
async function fetchIndexHeadlines(ticker, lang, { force = false } = {}) {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return null;
  const key = `discovery_idxnews1_${lang}_${ticker}`;
  if (!force) {
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      if (raw && Date.now() - (raw.at ?? 0) < 30 * 60e3) return raw.news;
    } catch { /* ignore */ }
  }
  const url = `https://news-headlines.tradingview.com/v2/headlines?client=web&lang=${lang}&symbol=${encodeURIComponent(ticker)}`;
  const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({ url, method: 'GET', headers: {} }),
  });
  if (!res.ok) throw new Error(`Proxy HTTP ${res.status}`);
  const wrapper = await res.json();
  if (!wrapper.ok) throw new Error(`Proxy: ${wrapper.error}`);
  if (wrapper.status !== 200) throw new Error(`TV-News HTTP ${wrapper.status}`);
  const news = { items: buildTvNews(JSON.parse(wrapper.body)), fetched_at: new Date().toISOString() };
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), news })); } catch { /* Quota */ }
  return news;
}

// ── Alert-Overview modal (Home nav slot) ────────────────────────────────────────
// Replaces the former Intra-Day modal: lists every candidate that has alerts,
// with a global mute and per-alert enable/disable. Persists enabled-changes.
function persistAlerts(id, alerts, extra = {}) {
  if (useMock || !storageClient) return Promise.resolve();
  return storageClient.updateCandidate(currentBlobType, id, { alerts, ...extra });
}

/* Levels eines Titels für das Alert-Fenster (EUR). null = keine Range rechenbar. */
function rangeLevelInfo(c) {
  try {
    const { it, ov, lp, hist } = rangeInputs(c, resolveFxRate());
    const p = lp ?? it.p;
    if (!(p > 0)) return null;
    const v = rangeView(it, ov, { p }, hist);
    return { sup: v.sup, res: v.res, supM: v.supM, resM: v.resM, autoSup: it.as, autoRes: it.ar };
  } catch (err) {
    console.warn('[range]', c.symbol, err.message);
    return null;
  }
}

/* Manuelle Levels speichern. `arm` schaltet den Range-Alarm ein, `meta` gibt der Seite `side`
   Art und Notiz aus dem Alert-Fenster. Ein aktiver Alarm zieht immer mit. */
async function applyRangeLevels(candidate, sup, res, { arm = false, side = null, meta = null } = {}) {
  const bucket = currentBlobType === 'all' ? bucketOfId(candidate.id) : currentBlobType;
  const fx = resolveFxRate();
  const before = { range_override: candidate.range_override, alerts: candidate.alerts, range_alarm: candidate.range_alarm };
  const refresh = () => { candidateDetail.render(); candidateList.renderRows(); updateAlertBadge(); };
  const patch = { range_override: rangeOverride(rangeInputs(candidate, fx).it, sup, res) };
  candidate.range_override = patch.range_override;
  if (bucket !== 'archive' && (arm || rangeAlarmOn(candidate))) {
    const { it, ov, lp, hist } = rangeInputs(candidate, fx);
    Object.assign(patch, rangeAlarmPatch(candidate, rangeView(it, ov, { p: lp ?? it.p }, hist), true).patch);
    const al = side && meta ? patch.alerts.find((a) => a.id === `wr_${side}_${candidate.id}`) : null;
    if (al) { al.kind = meta.kind; al.dir = meta.dir; if (meta.note) al.note = meta.note; }
  }
  Object.assign(candidate, patch);
  refresh();
  try {
    if (!useMock && storageClient) await storageClient.updateCandidate(bucket, candidate.id, patch);
    toast(patch.range_override ? 'Levels gespeichert.' : 'Zurück auf auto.', 'success', 2000);
  } catch (e) {
    Object.assign(candidate, before);
    refresh();
    toast(`Levels nicht gespeichert: ${e.message}`, 'error', 4000);
  }
}

/* Eine Seite aus dem Alert-Fenster setzen, `value` null = zurück auf auto. Die andere bleibt. */
async function saveRangeLevel(c, side, value, meta) {
  const { it, ov, lp, hist } = rangeInputs(c, resolveFxRate());
  const v = rangeView(it, ov, { p: lp ?? it.p }, hist);
  const keep = (s) => (s === 'sup' ? (v.supM ? v.bSup : null) : (v.resM ? v.bRes : null));
  const sup = side === 'sup' ? value : keep('sup'), res = side === 'res' ? value : keep('res');
  const fmt = (x) => `${x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const lv = resolveLevels(v, sup, res, fmt);
  if (lv.err) return lv;
  await applyRangeLevels(c, lv.sup, lv.res, { arm: true, side, meta });
  return {};
}

const rangeEditorOpts = { info: rangeLevelInfo, save: saveRangeLevel };

function openAlertModal() {
  const blob = allBlobs[currentBlobType];
  const candidates = candidateList ? candidateList.candidates : (blob?.candidates ?? []);
  renderAlertModal({
    candidates,
    toast,
    onSaveAlerts: (id, alerts) => { const p = persistAlerts(id, alerts); candidateList?.renderRows(); updateAlertBadge(); return p; },
    onSetMute: (m) => (useMock || !storageClient ? Promise.resolve() : storageClient.writeConfig({ alerts_muted: m })),
    // Tap a row → open the alert editor (add / modify alerts).
    onOpenEditor: (candidate) => {
      openTriggerEditor(candidate, {
        range: rangeEditorOpts,
        onSaveAlerts: (id, alerts, extra) => { const p = persistAlerts(id, alerts, extra); candidateList?.renderRows(); updateAlertBadge(); return p; },
        onSaved: () => { candidateList?.renderRows(); updateAlertBadge(); },
        toast,
      });
    },
  });
}

// Red sub-nav badge: number of currently-triggered alerts (hidden when 0).
function updateAlertBadge() {
  const badge = document.getElementById('alert-badge-count');
  if (!badge) return;
  const n = candidateList ? triggeredCount(candidateList.candidates) : 0;
  badge.textContent = String(n);
  badge.hidden = n === 0;
}

// ── LS snapshot history (Trade view: Breakout/Breakdown/Bottom signals) ────────
// The nightly snapshot-ls function keeps a 10-day rolling history per
// watch-bucket ticker. Loaded once per session (single blob read), attached to
// the candidates as `c.ls_history` (snapshot array) for the Trade-view signals.
let lsHistoryMap = null;

let analystEventMap = null;
let analystSecMap = {};        // SEC-Pflichtmeldungen je Titel (Monitor-Lauf, Feld `sec` im analyst-Blob)
/* Laufende Abrufe teilen: init() startet die Zusatzdaten parallel zum Bucket-Blob,
   switchBlob() fragt sie erneut an – ohne diese Sperre gingen sie doppelt raus. */
const inflight = new Map();
function shared(key, fn, force = false) {
  if (force) inflight.delete(key);
  if (!inflight.has(key)) inflight.set(key, Promise.resolve().then(fn).finally(() => setTimeout(() => inflight.delete(key), 0)));
  return inflight.get(key);
}

async function loadLsHistory(force = false) {
  if (useMock || !storageClient) return;
  if (force || !lsHistoryMap) {
    try {
      const doc = await shared('ls_history', () => storageClient.readLsHistory(), force);
      lsHistoryMap = doc?.history ?? {};
    } catch (err) {
      console.warn('[ls-history] load failed:', err.message);
      return;
    }
  }
  const blob = allBlobs[currentBlobType];
  if (!blob?.candidates || !candidateList) return;
  for (const c of blob.candidates) c.ls_history = lsHistoryMap[c.id]?.snapshots ?? null;
  candidateList.renderRowsSoon();
}

// ── Analysten-Spalte: Blob `analyst`, gefüllt vom Monitor-Lauf ───────────────
function attachAnalystEvents(candidates) {
  for (const c of candidates) {
    const key = `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange || ''}`;
    // Nicht-aufzählbar: abgeleitet, gehört in keinen Blob-Schreibvorgang.
    Object.defineProperty(c, 'analyst_30d', { value: netBalance(analystEventMap[key]), enumerable: false, writable: true, configurable: true });
    Object.defineProperty(c, 'sec_filings', { value: analystSecMap[key] ?? null, enumerable: false, writable: true, configurable: true });
  }
}

/* EUR-Basis für Titel in Fremdwährung (SEK, GBX, …): im Hintergrund, in Wellen von 6,
   je Titel höchstens ein Versuch pro Sitzung. Ohne Basis rechnet die App über LS/TV-Schluss. */
const eurBasisTried = new Set();
async function loadEurBasis(cands, blobType) {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (useMock || !storageClient || !backendUrl || !secret) return;
  const due = cands.filter((c) => needsEurBasis(c) && !eurBasisFresh(c) && !eurBasisTried.has(c.id));
  if (!due.length) return;
  for (let i = 0; i < due.length; i += 6) {
    await Promise.allSettled(due.slice(i, i + 6).map(async (c) => {
      eurBasisTried.add(c.id);
      const r = await fetchEurBasis(c, { backendUrl, secret });
      if (r?.error) return;
      c.eur_basis = r;
      await storageClient.updateCandidate(blobType, c.id, { eur_basis: r }).catch((e) => console.warn('[eur-basis] speichern:', e.message));
    }));
  }
  candidateList.renderRowsSoon();
  if (candidateDetail.candidate && due.includes(candidateDetail.candidate)) candidateDetail.render();
}

/* Sektor-Korrelation (lib/sector-corr.js): ETF-Kurse im Hintergrund, eine Proxy-Runde je ETF und Sitzung. */
async function loadSectorCorr(cands) {
  if (useMock) return;
  const backendUrl = localStorage.getItem('discovery_backend_url'), secret = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return;
  try { if (await loadSectorEtfs(cands, { backendUrl, secret })) candidateList.renderRowsSoon(); }
  catch (err) { console.warn('[sector-corr]', err.message); }
}

// ── Tagessieger-Abzeichen: neueste Einträge `picks` im market-Blob ───────────
let dailyPickMap = null;
let themeSignal = null;  // Themen-Radar (Block `theme_signal`), für Regel 1 der Handelsregel
let sectorDesk = null;   // Sektor-Hypothesen (Greta) und Trend-Check (Viktor) aus dem market-Blob, fürs Detail-Sheet
function attachDailyPicks(candidates) {
  for (const c of candidates) {
    const key = `${String(c.symbol ?? '').toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`;
    // Nicht-aufzählbar: abgeleitet, gehört in keinen Blob-Schreibvorgang. Nur Watchlist.
    const hit = c._bucket === 'archive' || (currentBlobType !== 'watch' && currentBlobType !== 'all') ? null : dailyPickMap?.get(key) ?? null;
    Object.defineProperty(c, 'daily_pick', { value: hit, enumerable: false, writable: true, configurable: true });
  }
}
/* Ampelpunkt am Briefing-Knopf (seit 21.12.2026): nur, wenn die Markttag-Ampel von heute (Berliner Datum) ist. */
function setBriefingDot(md) {
  const btn = document.getElementById('nav-briefing');
  if (!btn) return;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const light = md?.day === today && md.light ? md.light : null;
  let dot = btn.querySelector('.nav-ampel');
  if (!light) { dot?.remove(); return; }
  if (!dot) { dot = document.createElement('span'); dot.className = 'nav-ampel'; btn.querySelector('#nav-briefing-icon')?.after(dot); }
  dot.className = `nav-ampel nav-ampel--${light}`;
  btn.title = `Markttag: ${({ green: 'Einstiegstag', yellow: 'selektiv', red: 'abwarten' })[light]}`;
}

/* Punkt in KI-Farbe an Briefing, Monitor (Scout) und Märkte (Sektoren) (seit 27.12.2026): ein neuer KI-Eintrag, dessen Reiter noch nicht geöffnet wurde (lib/ai-flag.js). */
let aiStampsNow = null;
function setAiDots(briefings) {
  if (briefings) aiStampsNow = aiStamps(briefings);
  if (!aiStampsNow) return;
  const put = (id, iconId, on) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    let dot = btn.querySelector('.nav-ai');
    if (!on) { dot?.remove(); return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'nav-ai'; dot.title = 'Neue KI-Inhalte'; btn.querySelector(`#${iconId}`)?.after(dot); }
  };
  put('nav-briefing', 'nav-briefing-icon', BRIEFING_SLOTS.some((k) => aiIsNew(aiStampsNow, k)));
  put('nav-monitor', 'nav-monitor-icon', aiIsNew(aiStampsNow, 'scout'));
  put('nav-markets', 'nav-markets-icon', aiIsNew(aiStampsNow, 'smap'));
}
window.addEventListener('discovery:ai-seen', () => setAiDots());

async function loadDailyPicks(force = false) {
  if (useMock || !storageClient) return;
  if (force || !dailyPickMap) {
    try {
      const market = await shared('market', () => storageClient.readBlob('market'), force);
      const briefings = market?.briefings ?? [];
      setBriefingDot(market?.market_day?.days?.[0]);
      setAiDots(market?.briefings);
      dailyPickMap = latestPickKeys(briefings);
      sectorDesk = deskOf(briefings, market?.desk_review ?? null);
      themeSignal = market?.theme_signal ?? null;
      invalidateMomentumContext();
      if (candidateDetail?.candidate) candidateDetail.render();
    }
    catch (err) { console.warn('[daily-picks] load failed:', err.message); return; }
  }
  const blob = allBlobs[currentBlobType];
  if (!blob?.candidates || !candidateList) return;
  attachDailyPicks(blob.candidates);
  candidateList.renderRowsSoon();
}

async function loadAnalystEvents(force = false) {
  if (useMock || !storageClient) return;
  if (force || !analystEventMap) {
    try {
      const ab = await shared('analyst', () => storageClient.readBlob('analyst'), force);
      analystEventMap = ab?.events ?? {};
      analystSecMap = ab?.sec?.by_key ?? {};
    } catch (err) {
      console.warn('[analyst] load failed:', err.message);
      return;
    }
  }
  const blob = allBlobs[currentBlobType];
  if (!blob?.candidates || !candidateList) return;
  attachAnalystEvents(blob.candidates);
  candidateList.renderRowsSoon();
}

// ── Merkliste portfolio import (Einstand column) ────────────────────────────────
// Pull entry_price_manual from the merkliste "main" blob and attach it to the
// matching candidates as `mk_entry` (matched by symbol). Held in memory only
// (merkliste stays the source of truth); re-fetched on load and manual refresh.
async function loadMerklisteEntries(force = false) {
  if (useMock) return;
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return;
  if (force || !merklisteMaps) {
    try {
      merklisteMaps = await shared('merkliste', () => fetchMerklisteEntries({ backendUrl, secret }), force);
    } catch (err) {
      console.warn('[merkliste] entry import failed:', err.message);
      return;
    }
  }
  const blob = allBlobs[currentBlobType];
  if (!merklisteMaps || !blob?.candidates || !candidateList) return;
  applyMerklisteEntries(blob.candidates, merklisteMaps);
  candidateList.renderRowsSoon(); // mutate-in-place re-render; keeps selection intact
}

/* Analysten Ø und fairer Kurs eines Discovery-Titels in EUR, für die Portfolio-Karten.
   Kursziel: TV `pt_average` (Instrumentwährung), sonst Yahoo in seiner Währung; EUR über die EUR-Basis
   (Fremdwährungen), sonst EUR = 1 bzw. USD / EUR-USD-Kurs. Fairer Kurs: Reverse-DCF mit dem EUR-Kurs der
   Position als Referenz (liefert den Kurs in derselben Währung). Nicht umrechenbar → null. */
function portfolioTargetsEur(c, priceEur) {
  if (!c) return {};
  const tv = c.tv_data, fx = resolveFxRate();
  const native = EXCHANGE_CURRENCY[normalizeExchange(c.exchange)] ?? 'USD';
  const curF = (cur) => cur === 'EUR' ? 1 : cur === 'USD' && fx ? 1 / fx : null;
  const f = eurBasisFactor(c) ?? curF(native);
  let an = null;
  if (tv?.pt_average > 0 && f) an = tv.pt_average * f;
  else if (c.yh_targets?.mean > 0) {
    const y = c.yh_targets;
    const fy = y.currency && y.currency !== native ? curF(y.currency) : f;
    if (fy) an = y.mean * fy;
  }
  let fair = null;
  if (tv && priceEur > 0) {
    const r = fairValue(tv, { price: priceEur });
    if (!r?.error && r?.fair_price > 0) fair = r.fair_price;
  }
  return { an, fair };
}

/* Portfolio-Fenster: Merkliste-Tagebuch lesen, LS-Kurse aus den geladenen Buckets zuordnen,
   Symbole öffnen das Detail-Sheet (Watch/Archiv → „Watch + Archiv“, wie im Briefing). */
async function openPortfolio() {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (useMock || !backendUrl || !secret) {
    toast('Portfolio braucht das Backend (Einstellungen), um die Merkliste zu lesen.', 'error', 4000);
    return;
  }
  const blobs = await Promise.all(['watch', 'archive', 'export', 'inbox'].map((b) => ensureBlob(b).catch(() => null)));
  const lsBy = new Map();
  const candBy = new Map();   // Schlüssel → Kandidat mit TV-Daten (für Analysten Ø und fairen Kurs)
  const nameBy = new Map();   // normierter Firmenname → bester Kandidat (anderes Listing desselben Titels)
  const anyBy = new Map();    // Schlüssel → bester Kandidat, auch ohne TV-Daten
  /* Datenlage eines Discovery-Titels: LS-Kurs, Analystenziel, TV-Daten, EUR-Basis. Hat ein Merkliste-Titel mehrere
     Listings im Workspace (2DG München neben SIVE Stockholm), gewinnt das mit den besten Daten. */
  const quality = (c) => (c?.ls_quote?.price != null ? 4 : 0) + (c?.tv_data?.pt_average > 0 ? 2 : 0)
    + (c?.tv_data ? 1 : 0) + (c?.eur_basis?.f > 0 ? 1 : 0);
  const better = (a, b) => (!b || quality(a) > quality(b) ? a : b);
  for (const c of blobs.flatMap((b) => b?.candidates ?? [])) {
    const nk = normCompanyName(c.name ?? c.tv_data?.description);
    if (nk) nameBy.set(nk, better(c, nameBy.get(nk)));
    for (const k of [c.symbol, c.yahoo_symbol, c.merkliste_symbol].map((v) => String(v ?? '').trim().toUpperCase()).filter(Boolean)) {
      anyBy.set(k, better(c, anyBy.get(k)));
    }
    if (c.tv_data) for (const k of [c.symbol, c.yahoo_symbol, c.merkliste_symbol].map((v) => String(v ?? '').trim().toUpperCase()).filter(Boolean)) {
      if (!candBy.has(k)) candBy.set(k, c);
    }
    const q = c.ls_quote;
    if (q?.price == null) continue;
    for (const k of [c.symbol, c.yahoo_symbol, c.merkliste_symbol].map((v) => String(v ?? '').trim().toUpperCase()).filter(Boolean)) {
      const prev = lsBy.get(k);
      if (!prev || String(q.checked_at ?? '') > String(prev.checked_at ?? '')) lsBy.set(k, q);
    }
  }
  // discovery_symbol zuerst: gesetzt, gewinnt es bei Kurs, Analysten Ø, Fair und Detail-Sheet.
  const keysOf = (t) => [t.stamm?.discovery_symbol, t.stamm?.symbol, t.stamm?.yahoo_symbol, t.stamm?.twelvedata_symbol].map((v) => String(v ?? '').trim().toUpperCase()).filter(Boolean);
  /* Merkliste-Titel über den Firmennamen einem anderen Discovery-Listing zuordnen, wenn kein Symbol passt oder das
     Listing mit passendem Symbol schlechtere Daten hat (2DG ohne LS-Kurs/Kursziel → SIVE). Die Kopie trägt dann
     `stamm.discovery_symbol`; die Merkliste selbst bleibt unberührt. */
  // Rückfall über das erste Namenswort, nur wenn es genau einem Discovery-Symbol gehört (SIVE ↔ 2DG,
  // auch wenn eine Quelle noch den alten Firmennamen trägt).
  const allCands = blobs.flatMap((b) => b?.candidates ?? []);
  const tokBy = uniqueTokenMap(allCands, (c) => c.name ?? c.tv_data?.description, (c) => String(c.symbol ?? '').toUpperCase());
  for (const [tok, c0] of tokBy) {   // bestes Listing desselben Symbols
    const same = allCands.filter((c) => c.symbol === c0.symbol);
    tokBy.set(tok, same.reduce((a, c) => better(c, a), null));
  }
  const linkByName = (tickers) => tickers.map((t) => {
    const byKey = keysOf(t).map((k) => anyBy.get(k)).find(Boolean) ?? null;
    const byName = nameBy.get(normCompanyName(t.stamm?.name)) ?? (byKey ? null : tokBy.get(nameToken(t.stamm?.name))) ?? null;
    if (!byName || byName === byKey || quality(byName) <= quality(byKey)) return t;
    return { ...t, stamm: { ...t.stamm, discovery_symbol: byName.symbol } };
  });
  openPortfolioModal({
    loadTickers: async (force) => {
      if (force || !merklisteMaps) merklisteMaps = await shared('merkliste', () => fetchMerklisteEntries({ backendUrl, secret }), force);
      if (force) loadMerklisteEntries();          // ★-Einstand in der Tabelle gleich mitziehen
      return merklisteMaps ? { tickers: linkByName(merklisteMaps.tickers ?? []), savedAt: merklisteMaps.savedAt } : null;
    },
    live: (t) => { for (const k of keysOf(t)) { const q = lsBy.get(k); if (q) return { price: q.price, at: q.checked_at }; } return null; },
    getFx: resolveFxRate,
    toast,
    // Reiter Info (seit 07.12.2026): Kandidat je Position, News wie im Detail-Sheet (ROIC + TV, gleiche Caches/Felder).
    infoItems: (rows) => rows.map((r) => ({
      sym: r.symbol, name: r.name,
      c: r.keys.map((k) => candBy.get(k) ?? anyBy.get(k)).find(Boolean) ?? null,
    })),
    loadNews: async (c, force) => {
      const auth = { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') };
      const keep = (field, value) => Object.defineProperty(c, field, { value, enumerable: false, writable: true, configurable: true });
      const get = async (field, fetcher) => {
        if (!force && c[field] && !c[field].error) return;
        try { keep(field, await fetcher(c, auth, { force })); }
        catch (err) { keep(field, { error: true, message: err.message }); }
      };
      await Promise.all([get('company_news', fetchCompanyNews), get('tv_news', fetchTvNews)]);
      if (c.company_news?.error && c.tv_news?.error) throw new Error(c.tv_news.message);
      return mergeNews(c.company_news?.items, c.tv_news?.items, 15);
    },
    extra: (row) => {
      const c = row.keys.map((k) => candBy.get(k)).find(Boolean);
      const out = portfolioTargetsEur(c, row.price);
      out.dayChg = c?.ls_quote?.change_pct ?? null;  // Tages-% neben dem LS-Kurs (seit 06.12.2026)
      const b = c ? computeBias(c.tv_data) : null;   // kleiner Bias-Ring neben dem Symbol
      if (b) Object.assign(out, {
        biasSvg: biasRingSVG(b, { size: 24, icon: b.sign > 0 ? icons.bull : icons.bear }),
        biasTip: `Bias ${b.score > 0 ? '+' : ''}${b.score} · ${biasLabel(b.score)}`,
      });
      return out;
    },
    onCalc: (row, { pct }) => openNachkaufModal({
      symbol: row.symbol, mk_entry: row.entry_price_manual, mk_shares: row.entry_shares,
      ls_quote: row.price != null ? { price: row.price } : null,
    }, { pct, layer: 1200 }),
    onOpenSymbol: async (row, ctrl) => {
      const list = await briefingCandidates();
      const order = { watch: 0, archive: 1, export: 2, inbox: 3 };
      const sym = (c) => String(c.symbol ?? '').toUpperCase();
      const byBucket = (a, b) => (order[a.bucket] ?? 9) - (order[b.bucket] ?? 9);
      // Erster Schlüssel zuerst (bei Namenszuordnung das Discovery-Listing), dann die übrigen.
      let hit = row.keys.map((k) => list.filter((c) => sym(c) === k).sort(byBucket)[0]).find(Boolean);
      if (!hit) {   // Rückfall über den Firmennamen (anderes Listing, z. B. 2DG → SIVE)
        const nk = normCompanyName(row.name), tk = nameToken(row.name);
        hit = list.filter((c) => nk && normCompanyName(c.name) === nk).sort(byBucket)[0]
          ?? (tk ? list.filter((c) => nameToken(c.name) === tk) : []).sort(byBucket).find((c, _, arr) => arr.every((x) => sym(x) === sym(c)));
      }
      if (!hit) { toast(`${row.symbol} liegt nicht im Workspace`, 'info', 3500); return; }
      openBriefingHit(hit, ctrl);
    },
  });
}

// ── Mode badge ─────────────────────────────────────────────────────────────────
function updateMockBadge() {
  const badge = document.getElementById('mode-badge');
  if (!badge) return;
  // Seit 06.12.2026 ein Schalter: blendet in der Standard-Ansicht LS · LSΔ · ATRP ein.
  const on = !!uiState.liveCols;
  badge.textContent = useMock ? 'Mock' : 'Live';
  badge.className = `mode-badge ${useMock ? 'mode-badge--mock' : 'mode-badge--live'}${on ? ' is-active' : ''}`;
  badge.setAttribute('aria-pressed', String(on));
  badge.title = on ? 'Live-Werte ausblenden' : 'Live-Werte einblenden: LS-Kurs, LSΔ und ATRP, in der Standard-Tabelle und auf den Karten';
  candidateList?.setLiveCols(on);
  if (!badge.dataset.bound) {
    badge.dataset.bound = '1';
    badge.addEventListener('click', () => {
      uiState.liveCols = !uiState.liveCols;
      saveUiState();
      if (uiState.liveCols && !uiState.cards && uiState.view !== 'standard') toast('Live-Spalten erscheinen in der Standard-Ansicht', 'info', 2500);
      updateMockBadge();
      if (uiState.liveCols) scheduleFilteredLs();   // eingeschaltet: gefilterte Liste gleich holen
    });
  }
}

// ── Theme ──────────────────────────────────────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', uiState.theme);
  const btn = document.getElementById('btn-theme');
  if (btn) btn.innerHTML = uiState.theme === 'dark' ? L.sun : L.moon;
}

function toggleTheme() {
  uiState.theme = uiState.theme === 'dark' ? 'light' : 'dark';
  saveUiState();
  applyTheme();
}

// ── Shell rendering ────────────────────────────────────────────────────────────
function renderTopbar() {
  document.getElementById('topbar-search-icon').innerHTML = icons.search;
  document.getElementById('btn-refresh').innerHTML  = L.refresh;
  document.getElementById('btn-run').innerHTML      = L.zap;
  document.getElementById('btn-screener').innerHTML = L.scope;
  document.getElementById('btn-ranges').innerHTML   = L.ranges;
  document.getElementById('btn-upload').innerHTML   = L.upload;
  document.getElementById('btn-theme').innerHTML    = uiState.theme === 'dark' ? L.sun : L.moon;
  document.getElementById('btn-export').innerHTML   = L.download;
  document.getElementById('btn-glossary').innerHTML = icons.info;
  document.getElementById('btn-settings').innerHTML = L.settings;
}

// Lucide „table“ und „layout-list“ (lokal, damit icons.js samt Import-Kaskade unverändert bleibt).
const lucide = (d) => `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LAYOUT_TABLE = lucide('<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>');
const LAYOUT_CARDS = lucide('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/><path d="M14 4h7"/><path d="M14 9h7"/><path d="M14 15h7"/><path d="M14 20h7"/>');

function renderSubbar() {
  const tabs = [
    { key: 'standard',     label: 'Standard' },
    { key: 'trade',        label: 'Trade' },
    { key: 'score',        label: 'Score' },
    { key: 'meta',         label: 'Meta' },
    { key: 'price',        label: 'Preis' },
    { key: 'fundamentals', label: 'Fundamental' },
  ];
  // Ansichten seit 06.12.2026 als Dropdown rechts neben dem Live-Schalter (#view-select); die Leiste trägt nur noch €/$.
  const vs = document.getElementById('view-switch');
  const sel = document.getElementById('view-select');
  if (sel) {
    sel.innerHTML = tabs.map(({ key, label }) => `<option value="${key}"${uiState.view === key ? ' selected' : ''}>${label}</option>`).join('');
    sel.value = uiState.view;
    if (!sel.dataset.wired) {
      sel.dataset.wired = '1';
      sel.addEventListener('change', () => {
        uiState.view = sel.value;
        saveUiState();
        candidateList.setViewMode(uiState.view);
        const cb = document.getElementById('cols-btn');
        if (cb) cb.hidden = uiState.view !== 'standard' && !uiState.cards;
      });
    }
  }
  // Spalten-Editor (seit 07.12.2026): nur für die Standard-Ansicht, öffnet im Layout des Live-Schalters.
  const colsBtn = document.getElementById('cols-btn');
  if (colsBtn) {
    colsBtn.hidden = uiState.view !== 'standard' && !uiState.cards;
    if (!colsBtn.dataset.wired) {
      colsBtn.dataset.wired = '1';
      colsBtn.innerHTML = icons.sliders;
      colsBtn.addEventListener('click', () => openColumnEditor({
        layout: uiState.cards ? (uiState.liveCols ? 'cards_live' : 'cards') : uiState.liveCols ? 'live' : 'standard',
        onChange: () => candidateList.refreshColumns(),
      }));
    }
  }
  // Tabelle | Karten (seit 30.12.2026, David), gemerkt je Gerät; in den Karten ruht die Tabellenansicht.
  const ls = document.getElementById('layout-switch');
  if (ls) {
    ls.innerHTML = [['table', 'Tabelle', LAYOUT_TABLE], ['cards', 'Karten', LAYOUT_CARDS]].map(([k, l, svg]) =>
      `<button type="button" data-layout="${k}" aria-label="${l}" title="${l}" aria-pressed="${(k === 'cards') === !!uiState.cards}">${svg}</button>`).join('');
    if (sel) sel.hidden = !!uiState.cards;
    if (!ls.dataset.wired) {
      ls.dataset.wired = '1';
      ls.addEventListener('click', (e) => {
        const b = e.target.closest('[data-layout]');
        if (!b || (b.dataset.layout === 'cards') === !!uiState.cards) return;
        uiState.cards = b.dataset.layout === 'cards';
        saveUiState();
        candidateList.setCards(uiState.cards);
        renderSubbar();
        ls.querySelector(`[data-layout="${b.dataset.layout}"]`)?.focus();
      });
    }
  }
  vs.innerHTML =
    `<button class="seg-btn seg-btn--currency" id="currency-toggle" title="Preisanzeige USD/EUR umschalten (nur USD↔EUR wird umgerechnet)">${uiState.currency === 'EUR' ? '€ EUR' : '$ USD'}</button>`;
  vs.querySelector('#currency-toggle').addEventListener('click', () => {
    uiState.currency = uiState.currency === 'EUR' ? 'USD' : 'EUR';
    saveUiState();
    document.getElementById('currency-toggle').textContent = uiState.currency === 'EUR' ? '€ EUR' : '$ USD';
    if (!candidateList.hasFxRate() && resolveFxRate() == null) {
      toast('Kein EUR/USD-Kurs verfügbar – Kurs in Einstellungen eintragen oder TV Daten laden', 'error', 4500);
    }
    candidateList.setDisplayCurrency(uiState.currency);
  });

  // Sub-nav alert button (static element) — wire once.
  const alertBtn = document.getElementById('subnav-alert');
  if (alertBtn && !alertBtn.dataset.wired) {
    alertBtn.dataset.wired = '1';
    document.getElementById('subnav-alert-icon').innerHTML = L.bell;
    alertBtn.addEventListener('pointerup', openAlertModal);
  }

  // Kontroll-Center: Kandidaten des aktiven Buckets nach Kriterien auswählen
  // (Score-Slider + Multi-Selects) → Selektion setzen → Bulk-Bar erscheint.
  const controlBtn = document.getElementById('subnav-control');
  if (controlBtn && !controlBtn.dataset.wired) {
    controlBtn.dataset.wired = '1';
    // Lucide „funnel“ (lokal, damit icons.js samt Import-Kaskade unverändert bleibt).
    document.getElementById('subnav-control-icon').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/></svg>';
    controlBtn.addEventListener('pointerup', () => {
      renderControlModal({
        candidates: allBlobs[currentBlobType]?.candidates ?? [],
        bucket: currentBlobType,
        // „Neu seit“, Bias-Ebene, ME oder PerfW gesetzt → Treffer als Trefferliste zeigen (filtert die Tabelle) und markieren.
        onApply: (ids, crit) => {
          const note = criteriaNote(crit);
          if (note) showPinnedInList(ids, ` · ${note}`);
          candidateList.setSelection(ids);
        },
      });
    });
  }

  // Watch-Filter (nur Watch-Bucket): schaltet die Liste auf Watch-Label-Ticker.
  const watchBtn = document.getElementById('subnav-watch');
  if (watchBtn && !watchBtn.dataset.wired) {
    watchBtn.dataset.wired = '1';
    document.getElementById('subnav-watch-icon').innerHTML = icons.eye;
    watchBtn.addEventListener('pointerup', () => {
      const on = candidateList.filters.watch !== 'yes';
      candidateList.setWatchOnly(on);
      watchBtn.classList.toggle('is-active', on);
      renderSegbar();
    });
  }
  updateWatchSubnav();
  updateAlertBadge();
}

// Auge (Watch-Filter) und Kontrolle wohnen seit 06.12.2026 in der Filterleiste; die Elemente bleiben dieselben
// (Listener aus renderSubbar), renderFilterbar hängt sie nach jedem Neuaufbau wieder ein.
let fbMoved = null;
function renderFilterbar() {
  const fb = document.getElementById('filterbar');
  fbMoved ??= { watch: document.getElementById('subnav-watch'), control: document.getElementById('subnav-control') };

  // Reihenfolge seit 06.12.2026, rechtsbündig: 🔔 · Ungesehen · ⧉ · Auge · ★ · Filter-Trichter (Kontrolle) ganz rechts
  // Aktien/ETF-Schalter ganz links (seit 08.12.2026): Einfachauswahl, nochmal tippen = alle.
  const fType = uiState.fType ?? '';
  fb.innerHTML = `
    <span class="type-switch" role="group" aria-label="Instrumenttyp">
      <button type="button" class="type-switch__btn${fType === 'stock' ? ' is-active' : ''}" data-type="stock" aria-pressed="${fType === 'stock'}" title="Nur Aktien (nochmal tippen = alle)">Aktien</button>
      <button type="button" class="type-switch__btn${fType === 'etf' ? ' is-active' : ''}" data-type="etf" aria-pressed="${fType === 'etf'}" title="Nur ETFs (nochmal tippen = alle)">ETF</button>
    </span>
    <span id="pill-selected-wrap"></span>
    <span id="fb-color-slot"></span>
    <button class="filter-star${uiState.fAlerts === 'active' ? ' is-active' : ''}" id="alerts-toggle" aria-pressed="${uiState.fAlerts === 'active'}" title="Nur Ticker mit aktiven Alerts anzeigen">🔔</button>
    <button class="filter-star filter-unseen${candidateList?.filters.unseen === 'yes' ? ' is-active' : ''}" id="unseen-toggle" aria-pressed="${candidateList?.filters.unseen === 'yes'}" title="Nur Titel, die du noch nie oder seit über ${STALE_DAYS} Tagen nicht im Detail angesehen hast">${icons.eyeOff}</button>
    ${(currentBlobType === 'inbox' || currentBlobType === 'archive')
      ? `<button class="filter-star filter-dup${uiState.fDup === 'yes' ? ' is-active' : ''}" id="dup-toggle" aria-pressed="${uiState.fDup === 'yes'}" title="Nur Werte, die bereits in einem anderen Bucket liegen (Dubletten) – wählt sie direkt für Bulk-Aktionen aus">⧉</button>`
      : ''}
    <span id="fb-watch-slot"></span>
    <button class="filter-star${uiState.fBroker === 'star' ? ' is-active' : ''}" id="portfolio-toggle" aria-pressed="${uiState.fBroker === 'star'}" title="Nur Portfolio-Ticker (★) anzeigen">★</button>
    <span id="fb-control-slot"></span>`;

  // Farbfilter (seit 07.12.2026): Punkt statt Dropdown, Auswahl über Ring an den Farbtupfern.
  fb.querySelector('#fb-color-slot').replaceWith(colorFilter({
    selected: uiState.fColor ?? [],
    onChange: (vals) => { uiState.fColor = vals; saveUiState(); candidateList.setFilter('color', vals); },
    onSort: () => candidateList?.toggleColorSort?.(),
    sorted: candidateList?.isColorSorted?.() ?? false,
  }));

  for (const [id, el] of [['#fb-watch-slot', fbMoved.watch], ['#fb-control-slot', fbMoved.control]]) {
    const slot = fb.querySelector(id);
    if (el) slot.before(el);
    slot.remove();
  }


  fb.querySelectorAll('.type-switch__btn').forEach((btn) => btn.addEventListener('click', () => {
    const v = uiState.fType === btn.dataset.type ? '' : btn.dataset.type;
    uiState.fType = v;
    saveUiState();
    candidateList.setFilter('type', v);
    fb.querySelectorAll('.type-switch__btn').forEach((b) => {
      const on = b.dataset.type === v;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }));

  fb.querySelector('#dup-toggle')?.addEventListener('click', () => {
    const on = uiState.fDup !== 'yes';
    uiState.fDup = on ? 'yes' : '';
    saveUiState();
    candidateList.setFilter('dup', uiState.fDup);
    const btn = fb.querySelector('#dup-toggle');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  fb.querySelector('#portfolio-toggle').addEventListener('click', () => {
    const on = uiState.fBroker !== 'star';
    uiState.fBroker = on ? 'star' : '';
    saveUiState();
    candidateList.setFilter('broker', uiState.fBroker);
    renderSegbar();
    const btn = fb.querySelector('#portfolio-toggle');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  fb.querySelector('#unseen-toggle')?.addEventListener('click', () => {
    const on = candidateList.filters.unseen !== 'yes';
    candidateList.setFilter('unseen', on ? 'yes' : '');   // bewusst nicht gemerkt (transient wie Dubletten)
    const btn = fb.querySelector('#unseen-toggle');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  fb.querySelector('#alerts-toggle').addEventListener('click', () => {
    const on = uiState.fAlerts !== 'active';
    uiState.fAlerts = on ? 'active' : '';
    saveUiState();
    candidateList.setFilter('alerts', uiState.fAlerts);
    const btn = fb.querySelector('#alerts-toggle');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  renderSelectedPill();
}

/**
 * "Nur ausgewählte" filter pill — auto-appears in the filterbar when the
 * selection is non-empty. Body click toggles the filter; the × clears it.
 */
function renderSelectedPill() {
  const wrap = document.getElementById('pill-selected-wrap');
  if (!wrap || !candidateList) return;
  const count = candidateList.selected.size;
  const pinned = candidateList.pinIds?.size ?? 0;
  // Geöffnete Trefferliste (Monitor/Markets/Scout): eigene Pille, × zeigt wieder alle.
  // Spaltenfilter (lange auf Setup/Land drücken): je Filter eine Pille, Tippen öffnet die Auswahl, × hebt ihn auf.
  const colPills = Object.entries(COLUMN_FILTERS).filter(([k]) => candidateList.filters[k]?.length).map(([k, f]) => `<button class="pill pill--active" data-colf="${k}" title="Spaltenfilter ${f.label} – tippen ändert die Auswahl">
        <span>${L.filter} ${f.label} (${candidateList.filters[k].length})</span>
        <span class="pill__x" role="button" aria-label="Filter ${f.label} aufheben">×</span>
      </button>`).join('');
  const bindCol = () => wrap.querySelectorAll('[data-colf]').forEach((b) => b.addEventListener('click', (e) => {
    if (e.target.closest('.pill__x')) { candidateList.setColumnFilter(b.dataset.colf, []); return; }
    const box = b.getBoundingClientRect();
    candidateList.openColumnFilter(b.dataset.colf, box.left + box.width / 2, box.bottom - 8);
  }));
  const pinPill = colPills + (pinned
    ? `<button class="pill pill--active" id="pill-pinned" title="Geöffnete Trefferliste – × zeigt wieder alle Titel">
        <span>${L.filter} ${pinned} Titel</span>
        <span class="pill__x" role="button" aria-label="Trefferliste schliessen">×</span>
      </button>`
    : '');
  if (count === 0) {
    wrap.innerHTML = pinPill;
    document.getElementById('pill-pinned')?.addEventListener('click', () => { candidateList.clearPinned(); renderSelectedPill(); });
    bindCol();
    return;
  }

  const active = candidateList.showSelectedOnly;
  wrap.innerHTML = pinPill +
    `<button class="pill pill--select${active ? ' pill--active' : ''}" id="pill-selected" title="Nur ausgewählte anzeigen">
      <span>✔️ (${count})</span>
      <span class="pill__x" id="pill-selected-clear" role="button" aria-label="Auswahl leeren">×</span>
    </button>`;
  document.getElementById('pill-pinned')?.addEventListener('click', () => { candidateList.clearPinned(); renderSelectedPill(); });
  bindCol();

  document.getElementById('pill-selected').addEventListener('click', (e) => {
    if (e.target.closest('#pill-selected-clear')) {
      candidateList.clearSelection(); // fires onSelectionChange → re-renders this pill
      return;
    }
    candidateList.setShowSelectedOnly(!candidateList.showSelectedOnly);
    renderSelectedPill();
  });
}

function renderBotnav() {
  const bucketIcons  = { inbox: L.inbox, archive: L.archive, export: L.checkSq, watch: L.bookmark, all: L.layers };
  const bucketLabels = { inbox: 'Inbox', archive: 'Archiv', export: 'Export', watch: 'Watch', all: 'All' };
  document.getElementById('nav-home-icon').innerHTML   = L.bell;
  document.getElementById('nav-bucket-icon').innerHTML = bucketIcons[currentBlobType] ?? L.inbox;
  document.getElementById('nav-bucket-label').textContent = bucketLabels[currentBlobType] ?? 'Inbox';
  document.getElementById('nav-portfolio-icon').innerHTML = L.portfolio;
  document.getElementById('nav-markets-icon').innerHTML   = L.markets;
  document.getElementById('nav-monitor-icon').innerHTML   = L.activity;
  document.getElementById('nav-briefing-icon').innerHTML  = L.briefing;
}

// ── Sheet management ───────────────────────────────────────────────────────────
function updateScrim() {
  document.getElementById('scrim').classList.toggle('is-open', detailSheetOpen || bucketSheetOpen || runSheetOpen);
}

function openDetailSheet() {
  detailSheetOpen = true;
  // Auch beim erneuten Öffnen desselben Titels zählen (detailOpened feuert nur beim Titelwechsel).
  if (candidateDetail?.candidate) viewStart(candidateDetail.candidate, () => candidateList?.renderRowsSoon());
  document.getElementById('detail-sheet').classList.add('is-open');
  updateScrim();
}

function closeDetailSheet(id) {
  detailSheetOpen = false;
  viewEnd();
  document.getElementById('detail-sheet').classList.remove('is-open');
  updateScrim();
  // If the sheet was opened from the Monitor dashboard, restore it (X or scrim).
  returnClose = null;
  if (returnToMonitor) { const back = returnToMonitor; returnToMonitor = null; back(); }
  else candidateList?.revealRow(id);   // Tabelle steht beim zuletzt gezeigten Titel (auch nach Zurück/Weiter)
}

function renderBucketSheet() {
  const buckets = [
    { key: 'inbox',   label: 'Inbox',  icon: L.inbox },
    { key: 'watch',   label: 'Watch',  icon: L.bookmark },
    { key: 'archive', label: 'Archiv', icon: L.archive },
    { key: 'export',  label: 'Export', icon: L.checkSq },
    { key: 'all',     label: 'Watch + Archiv', icon: L.layers },
  ];
  const bs = document.getElementById('bucket-sheet');
  bs.innerHTML = `
    <h2 class="bucket-sheet__title">Bucket wählen</h2>
    ${buckets.map(({ key, label, icon }) =>
      `<button class="bucket-opt${currentBlobType === key ? ' bucket-opt--active' : ''}" data-bucket="${key}">
        ${icon}<span>${label}</span>
      </button>`
    ).join('')}`;
  bs.querySelectorAll('.bucket-opt[data-bucket]').forEach((btn) => {
    btn.addEventListener('pointerup', async () => {
      closeBucketSheet();
      await switchBlob(btn.dataset.bucket);
    });
  });
}

function openBucketSheet() {
  bucketSheetOpen = true;
  renderBucketSheet();
  document.getElementById('bucket-sheet').classList.add('is-open');
  updateScrim();
}

function closeBucketSheet() {
  bucketSheetOpen = false;
  document.getElementById('bucket-sheet').classList.remove('is-open');
  updateScrim();
}

// ── Run-adapter sheet ────────────────────────────────────────────────────────
// Manually dispatch an adapter's GitHub Action. Requires a GitHub PAT in
// Settings; the scrape itself runs on GitHub's runners and lands in the inbox.
function renderRunSheet() {
  const rs = document.getElementById('run-sheet');
  rs.innerHTML = `
    <h2 class="bucket-sheet__title">Adapter ausführen</h2>
    ${ADAPTERS.map(({ workflow, label }) =>
      `<button class="bucket-opt" data-wf="${workflow}" data-label="${label}">
        ${L.zap}<span>${label}</span>
      </button>`
    ).join('')}`;
  rs.querySelectorAll('.bucket-opt[data-wf]').forEach((btn) => {
    btn.addEventListener('pointerup', async () => {
      const { wf, label } = btn.dataset;
      closeRunSheet();

      if (!hasGithubPat()) {
        toast('GitHub PAT nicht konfiguriert (Einstellungen → GitHub PAT)', 'error', 4500);
        return;
      }

      toast(`⏳ Starte „${label}"…`, 'info', 4000);
      try {
        await triggerAdapter(wf);
        toast(`🚀 „${label}" gestartet – läuft via GitHub Actions. Später „Aktualisieren".`, 'success', 5000);
      } catch (err) {
        toast(`Start fehlgeschlagen: ${err.message}`, 'error', 6000);
      }
    });
  });
}

function openRunSheet() {
  runSheetOpen = true;
  renderRunSheet();
  document.getElementById('run-sheet').classList.add('is-open');
  updateScrim();
}

function closeRunSheet() {
  runSheetOpen = false;
  document.getElementById('run-sheet').classList.remove('is-open');
  updateScrim();
}

// ── Data loading ───────────────────────────────────────────────────────────────
/* Schneller Start: beim ERSTEN Laden eines Buckets in dieser Sitzung den letzten Stand
   aus IndexedDB zeigen (lib/blob-cache.js) und den frischen im Hintergrund holen.
   Jedes spätere Laden (nach Verschieben, Löschen, Aktualisieren) geht direkt an den
   Server – sonst blitzte nach einer Aktion kurz der alte Stand auf. */
const blobSeen = new Set();
/* Kerzen liegen seit 31.12.2026 in einem eigenen Blob (lib/bars-store.js). Die Liste zeichnet ohne sie, sie kommen danach dazu. */
let barsDoc = null, barsJob = null;
function loadBars() {
  return (barsJob ??= (async () => {
    if (useMock || !storageClient) return;
    const cached = await cacheGet(backendBase(), 'bars');
    if (cached?.blob?.bars) useBars(cached.blob);
    try {
      const r = await storageClient.readBlobIfChanged('bars', cached?.etag ?? null);
      performance.mark(`bars:${r.unchanged ? 'unchanged' : 'fetched'}`);
      if (r.data?.bars) { useBars(r.data); idle(() => cachePut(backendBase(), 'bars', r.data, r.etag)); }
    } catch (err) { console.warn('[bars] nicht geladen:', err.message); }
  })());
}
function useBars(doc) {
  barsDoc = doc;
  let n = 0;
  for (const b of ['watch', 'archive', 'inbox', 'export']) n += attachBars(allBlobs[b]?.candidates, doc);
  if (!n) return;
  invalidateMomentumContext();
  candidateList?.renderRowsSoon(0);
  if (candidateDetail?.candidate) candidateDetail.render();
}
const backendBase = () => localStorage.getItem('discovery_backend_url') ?? '';

/* Liest frisch vom Server. Mit `etag` (aus dem Cache) nur, wenn sich der Blob
   geändert hat – dann kommt `null` zurück und es gibt nichts zu tun. Kam während
   des Lesens ein Schreibvorgang dazwischen, wird nach dessen Ende nachgelesen. */
async function fetchBlob(blobType, etag = null) {
  const seq = storageClient.writeSeq;
  let r = await storageClient.readBlobIfChanged(blobType, etag);
  if (storageClient.writeSeq !== seq || storageClient.pending) {
    await storageClient.writesSettled?.();
    r = await storageClient.readBlobIfChanged(blobType, null);
  }
  if (r.unchanged) return null;
  const blob = r.data;
  attachBars(blob?.candidates, barsDoc);
  idle(() => cachePut(backendBase(), blobType, blob, r.etag));
  return blob;
}
const idle = (f) => (window.requestIdleCallback ?? ((g) => setTimeout(g, 300)))(f);

async function loadBlob(blobType) {
  if (useMock) {
    const map = { inbox: MOCK_INBOX, archive: MOCK_ARCHIVE, export: MOCK_EXPORT, watch: MOCK_WATCH };
    return structuredClone(map[blobType] ?? { schema_version: 'discovery-1.0', blob_type: blobType, updated_at: new Date().toISOString(), candidates: [] });
  }
  const first = !blobSeen.has(blobType);
  blobSeen.add(blobType);
  if (first) {
    performance.mark(`blob:${blobType}:cache-start`);
    const cached = await cacheGet(backendBase(), blobType);
    performance.mark(`blob:${blobType}:cache-${cached ? 'hit' : 'miss'}`);
    if (cached?.blob?.candidates) {
      attachBars(cached.blob.candidates, barsDoc);
      revalidateBlob(blobType, cached.blob, cached.etag);
      return cached.blob;
    }
  }
  try {
    const b = await fetchBlob(blobType);
    performance.mark(`blob:${blobType}:fetched`);
    return b;
  } catch (err) {
    toast(`Fehler beim Laden: ${err.message}`, 'error');
    return { schema_version: 'discovery-1.0', blob_type: blobType, updated_at: new Date().toISOString(), candidates: [] };
  }
}

/* Frischen Stand nachladen und die Sicht damit neu aufbauen, wenn der Bucket
   (oder „Watch + Archiv“ für watch/archive) gerade angezeigt wird. */
let revalidating = 0, revalidated = false;
async function revalidateBlob(blobType, shown, etag = null) {
  revalidating++;
  try {
    const fresh = await fetchBlob(blobType, etag);
    performance.mark(`blob:${blobType}:${fresh ? 'revalidated' : 'unchanged'}`);
    // Unverändert (Server oder Zeitstempel) oder inzwischen anders geladen → nichts tun.
    if (fresh && allBlobs[blobType] === shown && fresh.updated_at !== shown?.updated_at) {
      allBlobs[blobType] = fresh;
      invalidateMomentumContext();
      revalidated = true;
    }
  } catch (err) {
    console.warn(`[cache] ${blobType} nicht aktualisiert:`, err.message);
  } finally {
    // Erst neu zeichnen, wenn alle gleichzeitig angestossenen Buckets da sind
    // (bei „Watch + Archiv“ beide) – eine Neuzeichnung statt zwei.
    if (--revalidating === 0 && revalidated) { revalidated = false; scheduleViewRefresh(); }
  }
}
let viewRefreshT = 0;
function scheduleViewRefresh() {
  clearTimeout(viewRefreshT);
  viewRefreshT = setTimeout(async () => {
    const b = currentBlobType;
    const inView = (t) => t === b || (b === 'all' && (t === 'watch' || t === 'archive'));
    if (!['inbox', 'archive', 'export', 'watch'].some((t) => inView(t) && allBlobs[t])) return;
    const openId = candidateDetail?.candidate?.id;
    const sel = new Set(candidateList.selected);
    await switchBlob(b);
    for (const id of sel) candidateList.selected.add(id);
    if (sel.size) { candidateList.renderRows(); }
    if (openId) {
      const c = allBlobs[b]?.candidates?.find((x) => x.id === openId);
      if (c && candidateDetail.candidate?.id === openId) { candidateDetail.candidate = c; candidateDetail.render(); }
    }
  }, 60);
}

// ── Watch + Archiv (Bucket „all") ──────────────────────────────────────────────
// Kein eigener Blob: eine gemeinsame Sicht auf die geladenen Watch- und Archiv-
// Kandidaten (dieselben Objekte, Änderungen wirken in beiden Buckets). Dubletten
// nach Symbol+Börse zeigt sie einmal, Watch gewinnt. Die Herkunft trägt jedes
// Objekt als nicht-aufzählbares `_bucket` — es landet so nie im Blob.
async function buildAllBlob() {
  const archiveJob = ensureBlob('archive'), watch = await ensureBlob('watch');
  // Beim Start nicht aufs Archiv warten: erst die Watchlist zeigen, das Archiv kommt mit der nächsten Zeichnung dazu.
  let archive = allBlobs.archive ?? null;
  if (!archive && !allBlobs.all) archive = await Promise.race([archiveJob, new Promise((r) => setTimeout(r, 60, null))]);
  else archive = await archiveJob;
  if (!archive) archiveJob.then(() => { if (currentBlobType === 'all') scheduleViewRefresh(); });
  const seen = new Set(), candidates = [];
  for (const [bucket, blob] of [['watch', watch], ['archive', archive]]) {
    for (const c of blob?.candidates ?? []) {
      const k = dupKey(c);
      if (seen.has(k)) continue;
      seen.add(k);
      Object.defineProperty(c, '_bucket', { value: bucket, writable: true, configurable: true, enumerable: false });
      candidates.push(c);
    }
  }
  return { schema_version: 'discovery-1.0', blob_type: 'all', updated_at: new Date().toISOString(), candidates };
}

const bucketOfId = (id) => (allBlobs.all?.candidates ?? []).find((c) => c.id === id)?._bucket ?? 'watch';

// Nach Verschieben/Löschen in „Watch + Archiv" beide Blobs frisch lesen und die Sicht neu bauen.
function rebuildAllView() {
  allBlobs.watch = null; allBlobs.archive = null; allBlobs.all = null;
  if (currentBlobType === 'all') switchBlob('all');
}

/* Schreibzugriffe auf den Pseudo-Bucket „all" gehen an den echten Bucket des
 * jeweiligen Titels — so bleiben alle Aktionen (Notiz, Alarm, Stern, Promote,
 * Dismiss, Bulk …) unverändert `storageClient.x(currentBlobType, …)`. */
function routeAll(sc) {
  if (!sc) return sc;
  const group = (ids) => {
    const m = new Map();
    for (const id of ids) { const b = bucketOfId(id); if (!m.has(b)) m.set(b, []); m.get(b).push(id); }
    return m;
  };
  const after = () => setTimeout(rebuildAllView, 0);
  const route = {
    updateCandidate: (b, id, u) => {
      if (u?.swing_analysis && barsDoc?.bars) barsDoc.bars[id] = packBars(u.swing_analysis);   // frisch geladene Kerzen überstehen ein Neuladen der Liste
      return sc.updateCandidate(b === 'all' ? bucketOfId(id) : b, id, u);
    },
    bulkUpdateCandidates: async (b, ups) => {
      if (b !== 'all') return sc.bulkUpdateCandidates(b, ups);
      for (const [bk, ids] of group(ups.map((u) => u.candidate_id))) {
        await sc.bulkUpdateCandidates(bk, ups.filter((u) => ids.includes(u.candidate_id)));
      }
    },
    moveCandidate: async (id, from, to) => {
      if (from !== 'all') return sc.moveCandidate(id, from, to);
      const fb = bucketOfId(id);
      if (fb !== to) await sc.moveCandidate(id, fb, to);
      after();
    },
    moveCandidates: async (ids, from, to) => {
      if (from !== 'all') return sc.moveCandidates(ids, from, to);
      for (const [fb, part] of group(ids)) if (fb !== to) await sc.moveCandidates(part, fb, to);
      after();
    },
    deleteCandidate: async (b, id) => {
      if (b !== 'all') return sc.deleteCandidate(b, id);
      await sc.deleteCandidate(bucketOfId(id), id); after();
    },
    deleteCandidates: async (b, ids) => {
      if (b !== 'all') return sc.deleteCandidates(b, ids);
      for (const [bk, part] of group(ids)) await sc.deleteCandidates(bk, part);
      after();
    },
  };
  route.trashCandidates = async (b, items) => {
    if (b !== 'all') return sc.trashCandidates(b, items);
    for (const [bk, part] of group(items.map((i) => i.id))) await sc.trashCandidates(bk, items.filter((i) => part.includes(i.id)));
    after();
  };
  return new Proxy(sc, {
    get(t, k) {
      if (k in route) return route[k];
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

const blobJobs = {};
async function ensureBlob(blobType) {
  if (blobType === 'all') {
    allBlobs.all = await buildAllBlob();
    invalidateMomentumContext();
    return allBlobs.all;
  }
  if (!allBlobs[blobType]) {
    // Mehrere Stellen fragen beim Start zugleich: ein Abruf für alle. Veraltet kann er nicht sein, `fetchBlob` liest nach jedem Schreibvorgang neu.
    const job = (blobJobs[blobType] ??= loadBlob(blobType));
    const blob = await job;
    if (blobJobs[blobType] === job) delete blobJobs[blobType];
    if (!allBlobs[blobType]) { allBlobs[blobType] = blob; invalidateMomentumContext(); }
  }
  return allBlobs[blobType];
}

async function switchBlob(blobType) {
  currentBlobType = blobType;
  uiState.bucket = blobType;
  // Dubletten-Filter gilt nur in Inbox/Archiv — beim Verlassen zurücksetzen,
  // sonst filtert er (mit dann leerer dupMap) alle Zeilen weg.
  if (blobType !== 'inbox' && blobType !== 'archive' && uiState.fDup) {
    uiState.fDup = '';
    candidateList.filters.dup = '';
  }
  // Watch-Label-Feature gilt nur im Watch-Bucket (und in Watch + Archiv) — Filter beim Verlassen lösen.
  if (blobType !== 'watch' && blobType !== 'all') candidateList.filters.watch = '';
  // Mega/Sectors (Mehrfachauswahl) ruhen in Watch + Archiv, die Sektor-Leiste ersetzt sie.
  candidateList.filters.mega   = blobType === 'all' ? [] : (uiState.fMega ?? []);
  candidateList.filters.sector = blobType === 'all' ? [] : (uiState.fSector ?? []);
  candidateDetail.bucket = blobType;
  saveUiState();
  await ensureBlob(blobType);
  // Carry merkliste entry prices onto this bucket's candidates before first render.
  if (merklisteMaps) applyMerklisteEntries(allBlobs[blobType].candidates, merklisteMaps);
  // Attach the 10-day LS history (Trade-view signals) before first render;
  // if it isn't loaded yet, fetch it once in the background (re-renders rows).
  if (lsHistoryMap) {
    for (const c of allBlobs[blobType].candidates) c.ls_history = lsHistoryMap[c.id]?.snapshots ?? null;
  } else {
    loadLsHistory();
  }
  if (analystEventMap) attachAnalystEvents(allBlobs[blobType].candidates);
  else loadAnalystEvents();
  if (dailyPickMap) attachDailyPicks(allBlobs[blobType].candidates);
  else loadDailyPicks();
  // Daten, Bucket und Sektor-Leiste setzen – gezeichnet wird einmal am Ende.
  candidateList.batch(() => {
    candidateList.setData(allBlobs[blobType].candidates);
    candidateList.setBucket(blobType);               // Watch-Label-Spalte (Meta)
    renderBotnav();
    renderFilterbar();
    updateWatchSubnav();                             // Watch-Filter-Icon nur im Watch-Bucket
    renderSegbar();                                  // Sektor-Buttons nur in Watch + Archiv
    if (blobType !== 'inbox' && blobType !== 'archive') candidateList.setDupMap(null);
  });
  // Beides rechnet mit den Kerzen, deshalb erst danach (ETF-Kurse für Spalte „Sek-r“ und Monitor-Karte).
  const shown = allBlobs[blobType].candidates;
  loadBars().then(() => { loadEurBasis(shown, blobType); loadSectorCorr(shown); });
  refreshDupMarkers();                               // fire & forget
  if (blobType === 'inbox') autoTrCheckNewInbox();   // fire & forget
}

// Watch-Filter-Button (Subbar) nur im Watch-Bucket zeigen; beim Verlassen den
// aktiven Filter/Highlight zurücksetzen.
function updateWatchSubnav() {
  const btn = document.getElementById('subnav-watch');
  if (!btn) return;
  const onWatch = currentBlobType === 'watch' || currentBlobType === 'all';
  btn.hidden = !onWatch;
  btn.classList.toggle('is-active', onWatch && candidateList?.filters?.watch === 'yes');
}

// ── Sektor-Buttons (nur Watch + Archiv) ─────────────────────────────────────────
// Fünf Icon-Buttons in der Subleiste, je Mega-Cluster einer (wie die Sektor-
// Heatmap im Markets-Modal). Einfachauswahl: Tipp wählt den Sektor, nochmal
// tippen = wieder alle. Stern oder Auge aktiv → Buttons treten zurück, die Liste
// zeigt alle markierten Titel ohne Sektor-Trennung.
const SECTOR_ICONS = { tech: 'cpu', health: 'heartPulse', consumer: 'shoppingCart', industry: 'factory', finance: 'landmark' };
function renderSegbar() {
  const box = document.getElementById('sector-btns');
  if (!box) return;
  // Seit 06.12.2026 ausgeblendet: die Sektor-Icons sind aus der Subleiste raus, der Filter ruht.
  const on = false;
  box.hidden = true;
  box.innerHTML = '';
  candidateList.setSegment('');
  if (!on) return;
  const cands = allBlobs.all?.candidates ?? [];
  const overridden = uiState.fBroker === 'star' || candidateList.filters.watch === 'yes';
  const cur = uiState.fSeg ?? '';
  box.classList.toggle('sector-btns--off', overridden);
  box.innerHTML = MEGA_CLUSTERS.map((m) => {
    const n = cands.filter((c) => segmentOf(c) === m.key).length;
    const act = !overridden && m.key === cur;
    const tip = overridden ? `${m.label} (${n}) · Stern/Auge aktiv: alle markierten Titel` : act ? `${m.label} (${n}) · nochmal tippen: alle Sektoren` : `Nur ${m.label} (${n})`;
    return `<button class="subnav-alert${act ? ' is-active' : ''}" data-seg="${m.key}" aria-pressed="${act}" title="${tip}" aria-label="${tip}"${overridden ? ' disabled' : ''}>${icons[SECTOR_ICONS[m.key]]}</button>`;
  }).join('');
  box.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => {
    uiState.fSeg = uiState.fSeg === b.dataset.seg ? '' : b.dataset.seg;
    saveUiState();
    renderSegbar();
  }));
}

// ── Dup-Marker für Inbox/Archiv ─────────────────────────────────────────────────
// Werte, die bereits in einem anderen Bucket liegen, bekommen eine eigene
// Zeilen-Hintergrundfarbe. Gilt nur für die Inbox- und Archiv-Ansicht.
const BUCKET_LABELS = { inbox: 'Inbox', archive: 'Archiv', export: 'Export', watch: 'Watch' };
async function refreshDupMarkers() {
  if (currentBlobType !== 'inbox' && currentBlobType !== 'archive') {
    candidateList.setDupMap(null);
    return;
  }
  const shown  = currentBlobType;
  const others = ['inbox', 'archive', 'export', 'watch'].filter((b) => b !== shown);
  const map = new Map();
  for (const b of others) {
    const blob = await ensureBlob(b).catch(() => null);
    for (const c of blob?.candidates ?? []) {
      const k = dupKey(c);
      if (!map.has(k)) map.set(k, BUCKET_LABELS[b]);
    }
  }
  // Der Nutzer kann während der Blob-Loads den Bucket gewechselt haben.
  if (currentBlobType === shown) candidateList.setDupMap(map);
}

// ── Auto-TR-Check für neue Inbox-Kandidaten ─────────────────────────────────────
// Neuzugänge (state=new, noch kein tr_check) werden automatisch auf LS-Handel-
// barkeit geprüft; explizit NICHT handelbare werden gelöscht (das Archiv bleibt
// dem Wieder-auf-Watch-Setzen vorbehalten). Adapter können Gelöschte beim
// nächsten Lauf re-importieren — der Check greift dann erneut und löscht wieder.
// Unklare Ergebnisse bleiben liegen.
let autoTrRunning = false;
async function autoTrCheckNewInbox() {
  if (useMock || autoTrRunning || currentBlobType !== 'inbox' || !storageClient) return;
  const blob = allBlobs.inbox;
  const targets = (blob?.candidates ?? []).filter((c) => c.workspace_state === 'new' && c.tr_check == null);
  if (!targets.length) return;
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) return;
  autoTrRunning = true;
  try {
    await runTrCheckForSelection(targets.map((c) => c.id));
    const out = targets.filter((c) => c.tr_check?.tradable === false);
    let removed = 0;
    for (const c of out) {
      try {
        await storageClient.trashCandidates('inbox', [trashItem(c, 'Nicht bei Lang & Schwarz handelbar')]);
        blob.candidates = blob.candidates.filter((x) => x.id !== c.id);
        removed++;
      } catch (err) {
        console.warn(`[autoTR] Löschen fehlgeschlagen (${c.symbol}):`, err.message);
      }
    }
    if (removed) {
      candidateList.setData(blob.candidates);
      toast(`🧹 Auto-TR-Check: ${removed} neue ohne LS-Handel in den Papierkorb`, 'success', 5000);
    }
  } finally {
    autoTrRunning = false;
  }
}

/** Dossier-Auftrag an die Netlify-Function dossier-trigger (→ GitHub Action). */
async function postDossierTrigger(payload) {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret     = localStorage.getItem('discovery_secret');
  const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/dossier-trigger`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) throw new Error(json.error ? `${json.error}${json.detail ? ` – ${json.detail}` : ''}` : `HTTP ${res.status}`);
  return json;
}

/* ── AI Research aus der App (Warteschlange) ────────────────────────────────────
 * Prompt-Liste = die Prompts des Artefakts „Dossier Research", die die geplante
 * Aufgabe bei jedem Lauf an /api/research meldet; ohne Meldung die eingebauten
 * Vorlagen (gleiche Schlüssel). Der Auftrag ist ein Feld am Watch-Titel. */
async function loadResearchCatalog() {
  const fallback = PROMPT_TEMPLATES.map(({ key, label }) => ({ key, label }));
  try {
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/research?catalog=1`, { headers: { 'x-discovery-secret': secret } });
    const json = await res.json();
    return json?.ok && json.prompts?.length ? json.prompts : fallback;
  } catch {
    return fallback;
  }
}

async function enqueueResearch(candidate, keys) {
  const keep = new Set([...(candidate.research_request?.keys ?? []), ...keys]);
  const now = new Date().toISOString();
  const updates = { research_request: { keys: [...keep], at: candidate.research_request?.at ?? now } };
  // Noch kein Dossier → mit anlegen; die Ergebnisse landen dann gleich darin.
  const needDoc = !candidate.dossier?.doc_id && !candidate.dossier_flag;
  if (needDoc) Object.assign(updates, { dossier_flag: true, dossier: { ...(candidate.dossier ?? {}), status: 'queued', error: null, queued_at: now } });
  await storageClient.updateCandidate('watch', candidate.id, updates);
  Object.assign(candidate, updates);
  candidateList.renderRows();
  toast(`AI Research ${candidate.symbol}: ${keys.length} Prompt${keys.length === 1 ? '' : 's'} in der Warteschlange (Lauf alle 2 h)`, 'success', 4000);
  if (needDoc) {
    try { await postDossierTrigger({ candidate_id: candidate.id, mode: 'create' }); pollDossiers(); }
    catch (err) { toast(`Dossier-Start fehlgeschlagen (${err.message}) — der tägliche Lauf holt es nach`, 'error', 6000); }
  }
}

/* Nach einem Anstoss den Watch-Blob alle 20 s nachlesen (max. 6 min), bis kein
   Dossier mehr wartet — dann steht der Link am Icon ohne Neuladen. */
let dossierPoll = null;
function pollDossiers() {
  if (dossierPoll) return;
  const until = Date.now() + 6 * 60e3;
  dossierPoll = setInterval(async () => {
    try {
      const fresh = (await storageClient.readBlob('watch'))?.candidates ?? [];
      const local = allBlobs.watch?.candidates ?? [];
      let open = 0, changed = false;
      for (const f of fresh) {
        const c = local.find((x) => x.id === f.id);
        if (!c) continue;
        if (JSON.stringify(c.dossier) !== JSON.stringify(f.dossier) || c.dossier_update !== f.dossier_update) {
          c.dossier = f.dossier; c.dossier_update = f.dossier_update; c.dossier_flag = f.dossier_flag; changed = true;
          if (f.dossier?.status === 'done') toast(`Dossier ${f.symbol} fertig`, 'success', 3000);
          if (f.dossier?.status === 'error') toast(`Dossier ${f.symbol} fehlgeschlagen: ${f.dossier.error ?? ''}`, 'error', 6000);
        }
        if (f.dossier?.status === 'queued' || f.dossier?.status === 'running' || f.dossier_update) open++;
      }
      if (changed && (currentBlobType === 'watch' || currentBlobType === 'all')) candidateList.renderRows();
      if (!open || Date.now() > until) { clearInterval(dossierPoll); dossierPoll = null; }
    } catch { /* nächster Tick */ }
  }, 20e3);
}

/* ── Marktbriefing ─────────────────────────────────────────────────────────── */

/** Schlanke Kandidatenliste über alle Buckets für die Symbol-Auflösung (Watch zuerst). */
async function briefingCandidates() {
  const out = [];
  for (const bucket of ['watch', 'archive', 'export', 'inbox']) {
    const blob = await ensureBlob(bucket).catch(() => null);
    for (const c of blob?.candidates ?? []) {
      // Scout › Analysten-Mapping: %S200 und Konsens-Kursziel als Rückfall, wenn der Bericht sie nicht trägt.
      const t = c.tv_data;
      const s200 = sma200DistPct(t);
      const ptUp = t?.pt_average > 0 && t?.close > 0 ? (t.pt_average / t.close - 1) * 100 : null;
      out.push({ id: c.id, symbol: c.symbol, exchange: normalizeExchange(c.exchange) || c.exchange, bucket,
        name: c.name ?? t?.description ?? null, s200, pt_up: ptUp, cand: c });
    }
  }
  return out;
}

/** Eintrag für den Papierkorb. Von Hand Gelöschtes bringt keine Quelle zurück (`blocked`), nur du selbst. */
function trashItem(c, reason = 'Von Hand gelöscht') {
  const s = newScores(c);
  return { id: c.id, reason, blocked: true, score: s.score?.total ?? null, sub: s.sub?.total ?? null };
}

/** Knopf „Jetzt rotieren“: stösst auto-rotation.yml über dossier-trigger an (Token liegt im Backend). */
async function rotateNow() {
  if (useMock) { toast('Im Demo-Modus nicht möglich', 'info'); return false; }
  try {
    const res = await fetch(`${localStorage.getItem('discovery_backend_url').replace(/\/$/, '')}/api/dossier-trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-discovery-secret': localStorage.getItem('discovery_secret') },
      body: JSON.stringify({ mode: 'rotate' }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.ok) throw new Error(j?.error ?? `HTTP ${res.status}`);
  } catch (err) {
    toast(`Rotation nicht gestartet: ${err.message}`, 'error');
    return false;
  }
  toast('Rotation gestartet, der Bericht erscheint in ein bis drei Minuten', 'success');
  return true;
}

/** Nach Rotation oder Zurückholen: alle Buckets neu lesen. */
async function reloadBuckets() {
  for (const b of ['inbox', 'archive', 'export', 'watch', 'all']) allBlobs[b] = null;
  await switchBlob(currentBlobType);
}

async function restoreTrash(id) {
  try {
    const r = await storageClient.restoreCandidates([id]);
    const to = r?.restored?.[0]?.to;
    if (!to) throw new Error('Titel nicht mehr im Papierkorb');
    toast(`Zurück ${to === 'watch' ? 'in der Watchlist' : 'im Archiv'}`, 'success');
  } catch (err) {
    toast(`Zurückholen fehlgeschlagen: ${err.message}`, 'error');
    return false;
  }
  await reloadBuckets();
  return true;
}

/** Vom Friedhof in die Inbox: erst anlegen, dann den Eintrag löschen (bricht es dazwischen ab, ist der Titel doppelt statt verloren). */
async function restoreGrave(key) {
  if (useMock) return false;
  try {
    const g = (await storageClient.readBlob('graveyard'))?.items?.[key];
    if (!g) throw new Error('Titel nicht mehr auf dem Friedhof');
    const now = new Date().toISOString(), c = revive(key, g, { id: crypto.randomUUID(), now });
    for (const b of ['watch', 'archive', 'inbox', 'export']) {
      if ((await ensureBlob(b))?.candidates?.some((x) => candidateKey(x) === candidateKey(c))) throw new Error('Titel liegt schon in der App');
    }
    c.restored_at = now;
    c.sources = [{ adapter: 'manual', source_url: null, discovered_at: now, signal_type: 'manual', raw_signal: {}, info_snippet: 'Von Hand vom Friedhof geholt' }];
    const tv = await fetchTVEnrichment([c], { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') }).catch(() => null);
    Object.assign(c, tv?.get(c.id) ?? {});
    await storageClient.appendCandidate(c);
    const cur = await storageClient.readBlob('graveyard');
    if (cur?.items) { delete cur.items[key]; await storageClient.writeBlob('graveyard', cur); }
    toast(`${c.symbol} liegt in der Inbox`, 'success');
  } catch (err) {
    toast(`Zurückholen fehlgeschlagen: ${err.message}`, 'error');
    return false;
  }
  await reloadBuckets();
  return true;
}

/**
 * Monitor-Reiter „Rotation“: Modus der Auto-Rotation umschalten (`dry` = Probelauf,
 * `live` = der tägliche Lauf verschiebt). Steht im market-Blob unter `auto_rotation.mode`
 * und gilt ab dem nächsten Lauf (tools/auto-rotation/run.mjs). Liefert true bei Erfolg.
 */
async function setRotationMode(mode) {
  if (mode !== 'live' && mode !== 'dry') return false;
  if (useMock) { toast('Im Demo-Modus nicht möglich', 'info'); return false; }
  try {
    const cur = (await storageClient.readBlob('market')) ?? {};
    await storageClient.writeBlob('market', { ...cur, auto_rotation: { ...(cur.auto_rotation ?? {}), mode, mode_at: new Date().toISOString() } });
  } catch (err) {
    toast(`Umschalten fehlgeschlagen: ${err.message}`, 'error');
    return false;
  }
  toast(mode === 'live' ? 'Auto-Rotation scharf, gilt ab dem nächsten Lauf' : 'Auto-Rotation im Probelauf', 'success');
  return true;
}

/**
 * Detail-Sheet zu einem Treffer der Symbol-Auflösung öffnen. Watch- und
 * Archiv-Titel erscheinen in „Watch + Archiv“, wenn der aktuelle Bucket sie
 * nicht enthält; `ctrl` (optional) ist das aufrufende Modal, das beim
 * Schliessen des Sheets zurückkehrt.
 */
async function openBriefingHit(hit, ctrl = null) {
  if (!hit) return false;
  let target = hit.bucket;
  if (hit.bucket === 'watch' || hit.bucket === 'archive') {
    target = currentBlobType === hit.bucket || currentBlobType === 'all' ? currentBlobType : 'all';
  }
  if (target !== currentBlobType) await switchBlob(target);
  const cand = (allBlobs[currentBlobType]?.candidates ?? []).find((c) => c.id === hit.id);
  if (!cand) { toast('Titel nicht mehr im Workspace', 'info', 3500); return false; }
  if (ctrl) { ctrl.hide(); returnToMonitor = () => ctrl.show(); returnClose = () => ctrl.close?.(); }
  candidateDetail.show(cand);
  openDetailSheet();
  return true;
}

/* Trefferliste in der Tabelle: nur diese Titel, nichts ausgewählt — Häkchen setzt man danach selbst. */
function showPinnedInList(ids, note = '') {
  if (!ids?.length) return;
  parkedModal?.close(); parkedModal = null;      // Tabelle statt Rückkehr ins Briefing
  candidateList.setPinned(ids);
  renderSelectedPill();
  document.getElementById('content').scrollTop = 0;
  toast(`${ids.length} Titel ${uiState.cards ? 'als Karten' : 'in der Tabelle'}${note}`, 'success', note ? 4000 : 2000);
}

/* Scout › „In Tabelle öffnen“: Treffer liegen in verschiedenen Buckets. Watch/Archiv → „Watch + Archiv“
   (oder der aktive der beiden, wenn alle dort liegen), sonst der Bucket mit den meisten Treffern. */
async function showBriefingHitsInList(hits, ctrl = null, label = '', { cards = false } = {}) {
  const list = (hits ?? []).filter(Boolean);
  if (!list.length) { toast('Keiner dieser Titel liegt im Workspace', 'info', 3000); return; }
  const by = (b) => list.filter((h) => h.bucket === b);
  const wa = list.filter((h) => h.bucket === 'watch' || h.bucket === 'archive');
  const counts = ['inbox', 'export'].map((b) => [b, by(b).length]).concat([['wa', wa.length]]).sort((a, b) => b[1] - a[1]);
  let target = counts[0][0];
  if (target === 'wa') {
    target = wa.every((h) => h.bucket === currentBlobType) ? currentBlobType : currentBlobType === 'all' || wa.some((h) => h.bucket !== wa[0].bucket) ? 'all' : wa[0].bucket;
  }
  if (target !== currentBlobType) await switchBlob(target);
  const have = new Set((allBlobs[currentBlobType]?.candidates ?? []).map((c) => c.id));
  const ids = [...new Set(list.map((h) => h.id))].filter((id) => have.has(id));
  const rest = list.length - ids.length;
  ctrl?.close();
  if (cards && ids.length && !uiState.cards) { uiState.cards = true; candidateList.setCards(true); renderSubbar(); }   // Umbrüche öffnet immer Karten (David, 31.12.2026)
  showPinnedInList(ids, `${label ? ` · ${label}` : ''}${rest > 0 ? ` · ${rest} weitere in anderen Buckets` : ''}`);
}

/* Briefing parken, solange ein aus ihm geöffnetes Fenster (Markets, Monitor) offen ist; danach kommt es zurück.
   Öffnet das Fenster die Tabelle, schliesst `showPinnedInList` das geparkte Briefing. */
let parkedModal = null;
function parkModal(ctrl, overlayId) {
  if (!ctrl || !document.getElementById(overlayId)) return;
  ctrl.hide();
  parkedModal = ctrl;
  const mo = new MutationObserver(() => {
    if (document.getElementById(overlayId)) return;
    mo.disconnect();
    // Kurz warten: Geschlossen wird auf pointerup, der folgende Klick soll nicht im Briefing landen.
    setTimeout(() => { if (parkedModal === ctrl) { parkedModal = null; ctrl.show(); } }, 80);
  });
  mo.observe(document.body, { childList: true });
}

/* Marktdaten-Kacheln im Briefing › Ampel (seit 22.12.2026) → passender Bereich der App. */
const OWN_LISTS = { above50: 'über der SMA50', volUp: 'im Plus mit dem höchsten relativen Volumen', setups: 'Momentum-Einstieg stark/gut' };
async function goFromBriefing(target, res, ctrl) {
  const [kind, arg] = String(target).split(':');
  if (kind === 'list') {
    const keys = new Set(res?.own?.[arg] ?? []);
    if (!keys.size) { toast(`Zurzeit keine Titel ${OWN_LISTS[arg] ?? ''}`, 'info', 3000); return; }
    const hits = [];
    for (const bucket of arg === 'setups' ? ['watch'] : ['watch', 'archive']) {
      for (const c of (await ensureBlob(bucket).catch(() => null))?.candidates ?? []) {
        if (keys.delete(`${c.symbol}:${c.exchange}`)) hits.push({ id: c.id, bucket });
      }
    }
    await showBriefingHitsInList(hits, ctrl, OWN_LISTS[arg]);
    return;
  }
  if (kind === 'sectors') { openMarkets({ tab: 'sectors' }); parkModal(ctrl, 'markets-modal-overlay'); return; }
  if (kind === 'scout' || kind === 'rankings') { openMonitor({ tab: target }); parkModal(ctrl, 'dashboard-modal-overlay'); return; }
  if (kind === 'map') {
    // Die Ampel rechnet mit Watchlist + Archiv; aus Inbox/Export dorthin wechseln, sonst wäre die Karte leer.
    if (!['watch', 'archive', 'all'].includes(currentBlobType)) await switchBlob('all');
    openMonitor({ map: arg, unfiltered: true }); parkModal(ctrl, 'dashboard-modal-overlay');
    return;
  }
  openMarkets({ tab: 'market', src: 'market' });
  parkModal(ctrl, 'markets-modal-overlay');
}

const regimeAuth = () => ({ backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') });

/* Handelsregel je Titel für Tabelle und Monitor, gecacht bis sich Kurse, Kerzen, Profil, Marktlage, Thesen oder Themen ändern. */
const ruleMemo = new WeakMap();
function ruleOfCandidate(c) {
  const m = marketRegime(regionOf(c.exchange)), key = [c.tv_data, c.swing_analysis, c.company_profile, m?.at, sectorDesk, themeSignal], hit = ruleMemo.get(c);
  if (hit && hit.key.every((v, i) => v === key[i])) return hit.r;
  const r = tradeRule(c, m, { desk: sectorDesk, themes: themeSignal });
  ruleMemo.set(c, { key, r });
  return r;
}
/** Spalte „Regel“: holt die Marktlage (höchstens alle 6 h, drei Proxy-Runden), nur wenn die Spalte sichtbar ist. */
let ruleTimer = 0;
function scheduleRegime() {
  const score = uiState.view === 'score' && !uiState.cards;   // Ansicht „Score“ zeigt die Regel seit 30.12.2026 statt des ME
  if (useMock || (uiState.view !== 'standard' && !score && !uiState.cards) || !candidateList || !regimeStale()) return;
  clearTimeout(ruleTimer);
  ruleTimer = setTimeout(async () => {
    if ((score || (uiState.cards && candidateList.cardOpen) || candidateList.stdCols().includes('trade_rule')) && await loadMarketRegime(regimeAuth())) { candidateList.renderRowsSoon(0); if (candidateDetail?.candidate) candidateDetail.render(); }
  }, 1200);
}

function openMarketBriefing(kind = null) {
  if (useMock || !storageClient) {
    toast('Das Briefing braucht ein Backend – Einstellungen öffnen.', 'error', 4000);
    return;
  }
  renderMarketBriefingModal({
    loadMarket: async () => {
      const m = await storageClient.readBlob('market');
      setBriefingDot(m?.market_day?.days?.[0]);
      setAiDots(m?.briefings);
      newsThemes = customThemes(m?.briefings);
      return m;
    },
    getDesk: () => sectorDesk,
    onGlossary: (key) => openGlossary({ columns: glossaryColumns(), column: { key } }),
    // Live-Ampel (seit 21.12.2026): nur im Browser, nur während des US-Handels, nichts wird gespeichert.
    liveEveryMs: LIVE_EVERY_MS,
    // Seit 27.12.2026: An US-Feiertagen mit offenen Börsen in Asien oder Europa rechnet die Ampel nur mit diesen (Phase `abroad`).
    liveSession: () => {
      if (useMock) return { open: false, phase: null };
      const s = usSession();
      if (s.phase) return s;
      const st = marketStatus();
      return !st.paused && st.regions.some((r) => r.key !== 'us' && r.trading) ? { open: false, day: st.day, phase: 'abroad' } : s;
    },
    loadLive: (prevLight) => loadLiveDay(prevLight),
    loadLiveNews: (o) => loadLiveIndexNews(o),
    loadRegime: () => loadMarketRegime(regimeAuth()),
    loadCandidates: briefingCandidates,
    onOpenCandidate: (hit, ctrl) => openBriefingHit(hit, ctrl),
    onShowInList: (hits, ctrl) => showBriefingHitsInList(hits, ctrl),
    loadDynamics: loadDynamicsStand,
    loadDynamicsLs: useMock ? null : loadDynamicsLs,
    loadTrends: async (o) => (await Promise.all([loadMarketTrends(o), loadMarketRegime(regimeAuth()).catch(() => false)]))[0],
    getBreadth: (r) => marketRegime(r.toUpperCase())?.breadth ?? null,
    loadBullets: useMock ? null : loadMarketBullets,
    loadQuotes: useMock ? null : () => fetchBulletQuotes(briefingProxy()),   // Indexzeile unter der Ampel, ein Abruf
    savedBullets: () => { try { return JSON.parse(localStorage.getItem(BULLET_KEY)); } catch { return null; } },
    onGo: goFromBriefing,
    kind,
  });
}

/* Monitor › Rankings › Kandidaten (seit 30.12.2026, David): Watchlist-Titel, bei denen die Handelsregel „günstig“ oder „möglich“ sagt, wie im Detail › Entry. */
async function ruleSetups() {
  await loadMarketRegime(regimeAuth());   // höchstens alle 6 h; ohne Marktlage kein Urteil
  const wl = (await ensureBlob('watch'))?.candidates ?? [];
  if (!marketRegime('US') && !marketRegime('EU')) throw new Error('Marktlage nicht verfügbar');
  return wl.map((c) => {
    const x = ruleOfCandidate(c);
    return x?.tone === 'pos' ? { symbol: c.symbol, exchange: c.exchange, level: x.key, score: newScores(c).score?.total ?? null, sector: c.sector ?? null, sub_sector: c.sub_sector ?? null, earn: momentumEntry(c)?.earn != null } : null;
  }).filter(Boolean).sort((a, b) => (a.level === b.level ? (b.score ?? 0) - (a.score ?? 0) : a.level === 'go' ? -1 : 1));
}

/* Momentum-Einstieg stark/gut in der Watchlist, nur noch für die Markttag-Ampel (Baustein „Einstiege“). */
function watchSetups(wl) {
  return wl.map((c) => {
    const m = momentumEntry(c);
    return m && !m.proxy && (m.level === 'strong' || m.level === 'good') ? { symbol: c.symbol, exchange: c.exchange, level: m.level, score: Math.round(m.score),
      sector: c.sector ?? null, sub_sector: c.sub_sector ?? null, earn: m.earn != null, crv: m.crv != null ? Math.floor(m.crv * 10) / 10 : null } : null;
  }).filter(Boolean);
}

/* Live-Ampel: Bestand aus Watchlist + Archiv, ME-Titel der Watchlist wie in der Tabelle, Kurse frisch über den Scanner. */
async function loadLiveDay(prevLight) {
  const backendUrl = localStorage.getItem('discovery_backend_url');
  const secret = localStorage.getItem('discovery_secret');
  if (!backendUrl || !secret) throw new Error('Keine Backend-Verbindung');
  const [watch, archive] = await Promise.all([ensureBlob('watch'), ensureBlob('archive')]);
  const wl = watch?.candidates ?? [];
  const setups = watchSetups(wl);
  // DAX-Nachrichtenlage für die Ampel Asien · Europa (derselbe Feed und Cache wie Markets › News).
  const daxNews = (await fetchIndexHeadlines('XETR:DAX', 'de').catch(() => null))?.items ?? [];
  const res = await computeLiveDay({ daxNews, auth: { backendUrl, secret }, watch: wl, archive: archive?.candidates ?? [], setups, prevLight });
  return res;
}

/* Transport über die scrape-proxy → { status, text } (market-day-data.js). */
function briefingProxy() {
  const auth = dynAuth();
  if (!auth) throw new Error('Keine Backend-Verbindung');
  return async (url, { method = 'GET', headers = {}, body } = {}) => {
    const res = await fetch(`${auth.backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify({ url, method, headers, body }) });
    const w = await res.json().catch(() => null);
    if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
    return { status: w.status, text: w.body ?? '' };
  };
}

/* Dynamik im Briefing: alle Aktien aus Watchlist, Archiv, Export und Inbox (je Titel einmal, Watch gewinnt). Gezeigt wird der jüngste gespeicherte Stand
   (Blob `dynamics`, automatisch 15 und 20 Uhr). `force` = „Aktualisieren“, sonst nur, wenn noch kein Stand Tagesveränderungen trägt: Kurse holen und den Stand
   speichern; ausserhalb des Handels ergibt das keinen neuen. */
const dynHits = async () => [...new Map((await briefingCandidates()).filter((h) => h.cand && !isEtf(h.cand)).reverse().map((h) => [dynKey(h.cand), h])).values()];
const dynBase = (h) => ({ id: h.id, key: dynKey(h.cand), sym: h.symbol, name: h.name, sector: h.cand.sector ?? h.cand.tv_data?.sector ?? null, sub: h.cand.sub_sector ?? null, bucket: h.bucket, focus: businessFocus(h.cand), hit: h });

/* Punktebänder mit LS-Kursen (seit 28.12.2026, Vorgabe David): paketweise über die Netlify-Funktion `ls-quotes`, `onPart` nach jedem Paket. Ausdrücklich unabhängig vom
   Live-Schalter; automatisch nur, wenn der Stand älter als 15 min ist und seitdem gehandelt wurde. Der letzte Stand dieses Geräts steht sofort da (`seed`). */
async function loadDynamicsLs(force, onPart) {
  const auth = dynAuth();
  if (!auth) throw new Error('Keine Backend-Verbindung');
  const mem = readMemory(), dm = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.,', '');
  const all = (await dynHits()).map((h) => ({ ...dynBase(h), ex: h.exchange, atrp: Number(h.cand.tv_data?.atrp) || null, ls: h.cand.tr_check?.ls_id ?? h.cand.ls_quote?.instrument_id ?? null,
    isin: /^[A-Z]{2}[A-Z0-9]{9}\d$/i.test(String(h.cand.isin ?? '')) ? h.cand.isin : null }));
  const got = new Map(Object.entries(mem.cur?.t ?? {}).map(([k, v]) => [k, { chg: v / 100, day: mem.cur.day }]));
  const items = loadOrder(all.filter((p) => p.ls != null || p.isin), (p) => sectorRowOf(p)?.key, (p) => (p.hit.cand.in_portfolio ? 2e15 : p.hit.cand.watch_flag ? 1e15 : 0) + (mcapUsd(p.hit.cand) ?? 0));
  let done = 0;
  const view = (at, extra = {}) => {
    const r = withPosition(all.map((p) => { const q = got.get(p.key); return q ? { ...p, chg: q.chg, day: q.day } : null; }).filter(Boolean)), made = berlinDay(at);
    const none = all.length - r.points.length, head = extra.busy ? `LS-Kurse laden · ${done} von ${items.length}` : `LS-Kurse · ${dm(made)}, ${timeLabel(at)} Uhr`;
    return { ...r, at, share: items.length ? done / items.length : 0, before: r.day ? beforeOf(mem, at, r.day) : null, ...extra,
      note: [head, r.day && r.day !== made ? `Kurse vom ${dm(r.day)}` : '', extra.seed ? `gezeigt: Stand ${timeLabel(mem.cur.at)}` : '', `${r.points.length} Aktien`, !extra.busy && none ? `${none} ohne aktuellen LS-Kurs` : ''].filter(Boolean).join(' · ') };
  };
  if (!force && mem.cur && !isStale(mem.cur.at)) return view(mem.cur.at);
  const at = Date.now();
  if (got.size) onPart(view(at, { busy: true, seed: true }));
  const cand = new Map(all.map((p) => [p.key, p.hit.cand]));
  let hits = 0;
  await fetchQuotes(auth, items, (map) => {
    for (const [k, q] of map) {
      done++;
      if (!q) { got.delete(k); continue; }
      hits++;
      got.set(k, q);
      // Kurs auch in Tabelle und Detail-Sheet zeigen, nur im Speicher (die Blobs schreibt der Bucket-Refresh).
      const c = cand.get(k);
      c.ls_quote = { ...c.ls_quote, price: q.price, prev_close: q.prev, change_pct: q.chg, ts: q.ts, instrument_id: q.ls, checked_at: new Date().toISOString(), error: undefined };
    }
    onPart(view(at, { busy: true }));
  });
  if (!hits) throw new Error('Lang & Schwarz liefert keine Kurse');
  const v = view(at);
  saveMemory(nextMemory(mem, { at, day: v.day, t: Object.fromEntries(v.points.map((p) => [p.key, Math.round(p.chg * 100)])) }));
  candidateList?.renderRowsSoon();
  return v;
}

async function loadDynamicsStand(force = false) {
  const auth = dynAuth();
  if (!auth) throw new Error('Keine Backend-Verbindung');
  const hits = await dynHits(), base = dynBase;
  let stands = (await storageClient.readBlob('dynamics').catch((e) => { console.warn('[dynamics]', e.message); return null; }))?.stands ?? [];
  let shown = !force && hasChange(stands[0]) ? stands[0] : null, points, saved = '';
  if (shown) points = hits.map((h) => ({ ...base(h), ...posIn(shown, dynKey(h.cand)) })).filter((p) => p.chg != null);
  else {
    const r = await loadDynamics(auth, hits.map((h) => h.cand), { force });
    const cur = currentOnly(hits.map((h) => { const d = dynOf(h.cand); return d?.vol == null || d.x == null || d.chg == null ? null : { ...base(h), chg: d.chg, x: d.x, rel: d.vol, day: d.day, pre: d.pre, at: d.at }; }).filter(Boolean));
    points = cur.points;
    if (!points.length) throw r.error ?? new Error('keine Werte vom Scanner');
    shown = packStand(points, new Date(Math.max(...points.map((p) => p.at))).toISOString(), 'app', { day: cur.day, ...(cur.pre ? { pre: cur.pre } : {}), ...(cur.closed ? { closed: cur.closed } : {}) });
    if (force) {
      try {
        const blob = await storageClient.readBlob('dynamics');
        stands = addStand(blob?.stands, shown);
        if (stands.includes(shown)) { await storageClient.writeBlob('dynamics', { ...blob, stands }); saved = 'gespeichert'; } else saved = 'keine neuen Kurse seit dem letzten Stand';
      } catch (e) { saved = `Stand nicht gespeichert: ${e.message}`; }
    }
  }
  const dm = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.,', '');
  const made = berlinDay(shown.at), note = [`${dm(made)}, ${timeLabel(shown.at)} Uhr ${shown.src === 'auto' ? 'automatisch' : 'von Hand'}`, shown.day && shown.day !== made ? `Kurse vom ${dm(shown.day)}` : '',
    shown.pre ? 'USA vorbörslich' : '', `${points.length} Aktien`, shown.closed ? `${shown.closed} ohne Handel weggelassen` : ''].filter(Boolean).join(' · ');
  return { points, stands, saved, at: shown.at, standDay: shown.day ?? null, day: dm(shown.day ?? made), note };
}

/* Marktregime der sieben Indizes, ein Yahoo-Abruf über die scrape-proxy, 3 h je Gerät gemerkt. */
const TREND_KEY = 'discovery_market_trend';
async function loadMarketTrends({ force = false } = {}) {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(TREND_KEY)); } catch { /* leer oder gesperrt */ }
  if (!force && old?.idx && Date.now() - old.at < 3 * 3600e3) return old.idx;
  try {
    const idx = await fetchTrends(briefingProxy());
    if (!Object.keys(idx).length) throw new Error('Yahoo liefert keine Kurse');
    setItemSafe(TREND_KEY, JSON.stringify({ at: Date.now(), idx }));
    return idx;
  } catch (e) { if (old?.idx && !force && Date.now() - old.at < 4 * 864e5) return old.idx; throw e; }
}

/* Marktüberblick im Briefing › Ampel: nur auf Knopfdruck, rund 15 Proxy-Runden; der letzte Stand bleibt auf dem Gerät. */
let newsThemes = [];   // von Greta gepflegte Themen (Feld `news_themes` ihres Sonntagseintrags), gesetzt beim Laden des Briefings
const BULLET_KEY = 'discovery_market_bullets';
async function loadMarketBullets() {
  const proxy = briefingProxy();
  const [d, trends] = await Promise.all([
    fetchBulletData(proxy, { feeds: THEME_FEEDS, feedItems, mergeFeeds, fetchMarketRows, marketBreadthOf, custom: newsThemes }),
    loadMarketTrends().catch(() => ({})),
    loadMarketRegime(regimeAuth()).catch(() => false),
  ]);
  const { items, ...rest } = d, today = berlinDay();
  // „Heute“: englische Meldungen übersetzen; ohne Übersetzung bleibt der Originaltext.
  const en = Object.values(rest.lines ?? {}).flat().filter((l) => l.lang === 'en');
  if (en.length) (await translateCached(en.map((l) => l.text)).catch(() => [])).forEach((t, i) => { if (t) en[i].text = t.replace(/Todeskreuz(?:e[sn]?)?/g, 'Death Cross'); });
  const slim = Object.fromEntries(Object.entries(trends).map(([k, { spark, ...t }]) => [k, t]));
  const data = { ...rest, trends: slim, above200: { ...d.above200, eu: marketRegime('EU')?.breadth ?? null }, usPhase: usSession().phase, news_n: items.length,
    mood: newsMood(items.filter((x) => x.lang === 'de').map((x) => ({ title: x.title, date: new Date(x.at).toISOString() })), today, berlinDay)?.score ?? null };
  setItemSafe(BULLET_KEY, JSON.stringify(data));
  return data;
}
function dynAuth() {
  const backendUrl = localStorage.getItem('discovery_backend_url'), secret = localStorage.getItem('discovery_secret');
  return !useMock && backendUrl && secret ? { backendUrl, secret } : null;
}

/* Spalte „Dyn“: lädt still für den ganzen Bucket, nur wenn sie sichtbar ist und Werte fehlen oder abgelaufen sind. */
let dynTimer = 0, dynBusy = false;
function scheduleDyn() {
  if ((!uiState.liveCols && !uiState.cards) || (uiState.view !== 'standard' && !uiState.cards) || !candidateList || dynBusy || document.visibilityState !== 'visible') return;
  clearTimeout(dynTimer);
  dynTimer = setTimeout(async () => {
    const auth = dynAuth();
    if (dynBusy || !auth || !candidateList.stdCols().includes('dyn')) return;
    dynBusy = true;
    try { if ((await loadDynamics(auth, allBlobs[currentBlobType]?.candidates ?? [])).changed) candidateList.renderRowsSoon(0); }
    finally { dynBusy = false; }
  }, 700);
}

/* Markt-Schlagzeilen im Briefing › Ampel: derselbe Feed wie Markets › News, ohne KI. Seit 30.12.2026 folgen sie dem Zeitplan (lib/market-schedule.js): geladen werden
   die ersten zwei Regionen, die offene zuerst. Die jüngsten der letzten 3 Tage; `force` lädt am 30-min-Zwischenspeicher vorbei (Knopf ⟳ im Briefing). */
async function loadLiveIndexNews({ force = false } = {}) {
  const order = newsRegions(), errs = [], by = {};
  const src = order.flatMap((r) => NEWS_FEEDS[r].map((f) => [r, ...f]));
  await Promise.all(src.map(([r, t, lang, label]) => fetchIndexHeadlines(t, lang, { force })
    .then((n) => (by[r] ??= []).push(...(n?.items ?? []).map((it) => ({ ...it, index: label })))).catch((e) => errs.push(e?.message ?? String(e)))));
  if (errs.length === src.length) throw new Error(errs[0]);
  return newsBySchedule(by, order);
}

/* Neueste Rankings und die Berichte der Auto-Rotation aus dem market-Blob, dazu die Symbol-Auflösung. */
async function loadRankings() {
  const [market, cands] = await Promise.all([storageClient.readBlob('market'), briefingCandidates()]);
  const latest = (kind) => (market?.briefings ?? []).filter((b) => b.kind === kind).sort((a, b) => (a.day < b.day ? 1 : -1))[0] ?? null;
  const byId = new Map(cands.map((c) => [c.id, c]));
  const find = (symbol, exchange) => {
    const list = cands.filter((c) => String(c.symbol ?? '').toUpperCase() === String(symbol ?? '').toUpperCase());
    return list.find((c) => String(c.exchange ?? '').toUpperCase() === String(exchange ?? '').toUpperCase()) ?? list[0] ?? null;
  };
  return { ranking: latest('ranking'), auto: market?.auto_rotation ?? null, find, byId,
    briefings: market?.briefings ?? [], method: market?.picks_method ?? null, deskReview: market?.desk_review ?? null, themes: market?.theme_signal ?? null };
}

/** Scout-Titel: dasselbe Prüffenster wie die Alternativen aus dem Chat. */
function openScoutImport(item) {
  if (!item?.symbol) return;
  openImportCheck({
    items: [{ symbol: String(item.symbol).toUpperCase(), exchange: normalizeExchange(item.exchange) || '', adapter: item.adapter ?? 'ai-scout', note: item.thesis ?? 'KI-Scout' }],
    peer: null,
  }, 'Scout-Titel');
}

/**
 * Deep links aus dem Claude-Artefakt „Marktbriefing“:
 *   #briefing[=preview|watch] → Marktbriefing-Modal (optional mit Reiter)
 *   #s=SYMBOL[:BÖRSE]  → Detail-Sheet des Titels (Watch zuerst)
 *   #list=SYMBOL[:BÖRSE],… → Liste nur mit diesen Titeln (Link aus dem Claude-Chat)
 */
async function handleBriefingHash() {
  const h = location.hash || '';
  const lm = /^#list=([^&]+)/.exec(h);
  if (lm) {
    history.replaceState(null, '', location.pathname + location.search);
    let raw = lm[1];
    try { raw = decodeURIComponent(raw); } catch { /* bleibt roh */ }
    const want = [...new Set(raw.toUpperCase().split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 50);
    const pool = await briefingCandidates(), hits = [], missing = [];
    for (const w of want) {
      const [sym, ex] = w.split(':');
      const hit = pool.find((c) => String(c.symbol ?? '').toUpperCase() === sym && (!ex || String(c.exchange ?? '').toUpperCase() === (normalizeExchange(ex) || ex)));
      if (hit) hits.push(hit); else missing.push(sym);
    }
    await showBriefingHitsInList(hits, null, missing.length ? `nicht gefunden: ${missing.join(', ')}` : '');
    return true;
  }
  const m = /[#&]s=([^&]+)/.exec(h);
  const bm = /^#briefing(?:=(\w+))?/.exec(h);
  if (!bm && !m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (!m && bm[1] === 'scout') { openMonitor({ tab: 'scout' }); return true; }   // Scout liegt seit 27.12.2026 im Monitor
  if (!m) { openMarketBriefing(bm[1] ?? null); return true; }
  const [sym, ex] = decodeURIComponent(m[1]).toUpperCase().split(':');
  const list = (await briefingCandidates()).filter((c) => String(c.symbol ?? '').toUpperCase() === sym);
  const hit = (ex && list.find((c) => String(c.exchange ?? '').toUpperCase() === ex)) || list[0];
  if (!hit) { toast(`${sym} liegt nicht im Workspace`, 'info', 3500); return false; }
  return openBriefingHit(hit);
}

/** Link aus dem Claude-Chat (`#add=…&peer=…`): Prüffenster für die Alternativen. */
function handlePeerHash() {
  const request = parsePeerHash(location.hash);
  if (!request) return false;
  history.replaceState(null, '', location.pathname + location.search);
  openImportCheck(request);
  return true;
}

function openImportCheck(request, title) {
  openPeerImportModal({
    request,
    title,
    blocked: useMock
      ? 'Dieser Browser ist nicht mit deinem Discovery-Backend verbunden. Öffne den Link in dem Browser, in dem die App eingerichtet ist.'
      : null,
    backend: {
      backendUrl: localStorage.getItem('discovery_backend_url'),
      secret: localStorage.getItem('discovery_secret'),
    },
    loadExisting: async () => {
      const labels = { inbox: 'Inbox', watch: 'Watch', export: 'Export', archive: 'Archiv' };
      const found = new Map();
      for (const [bucket, label] of Object.entries(labels)) {
        const blob = await ensureBlob(bucket);
        for (const c of blob?.candidates ?? []) found.set(candidateKey(c), `liegt in ${label}`);
      }
      return found;
    },
    onImport: async (candidates) => {
      await importCandidates(candidates);
      await switchBlob('inbox');
    },
  });
}

/** Candidate id from a `#c=<id>` deep link (ntfy push → detail sheet). */
function candidateIdFromHash() {
  const m = /[#&]c=([^&]+)/.exec(location.hash || '');
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Open a candidate's detail sheet by id, switching to whichever bucket holds
 * it (search order: current bucket first, then the alert-scanned buckets).
 * Used by the ntfy push deep link. Toasts when the candidate is gone (e.g.
 * dismissed between push and tap).
 */
async function openCandidateById(id) {
  if (!id) return false;
  const order = [currentBlobType, 'watch', 'inbox', 'export'].filter((b, i, a) => a.indexOf(b) === i);
  for (const bucket of order) {
    const blob = await ensureBlob(bucket).catch(() => null);
    if (blob?.candidates?.some((c) => c.id === id)) {
      if (bucket !== currentBlobType) await switchBlob(bucket);
      const cand = allBlobs[bucket]?.candidates?.find((c) => c.id === id);
      if (cand) {
        candidateDetail.show(cand);
        openDetailSheet();
        // Clear the hash (no reload, no hashchange) so tapping the same push
        // again re-triggers the deep link.
        history.replaceState(null, '', location.pathname + location.search);
        return true;
      }
    }
  }
  toast('Kandidat nicht mehr im Workspace', 'info', 3500);
  return false;
}

/** Insert a candidate clone into a target blob's in-memory copy (mock mode). */
async function mockInsert(blobType, candidate) {
  const target = await ensureBlob(blobType);
  const clone = structuredClone(candidate);
  clone.last_updated_at = new Date().toISOString();
  target.candidates.push(clone);
  target.updated_at = new Date().toISOString();
}

/* Yahoo-Kursziele im Anreicherungslauf: sechs gleichzeitig, wie bei den
   LS-Abrufen — genug Tempo, ohne dass unsere Funktion eine Salve sieht. */
const YH_BATCH = 6;


/* Firmenprofil am Kandidaten speichern (ein Feld, ein Schreibvorgang). Im
   Mock-Modus nur im Speicher. */
async function saveProfile(candidate, profile) {
  if (useMock) return;
  try { await storageClient.updateCandidate(currentBlobType, candidate.id, { company_profile: profile }); }
  catch (err) { console.warn('[profile] speichern fehlgeschlagen:', err.message); }
}

/* Farbmarkierung (seit 06.12.2026): kleines Fenster an der Symbolzelle, Farbe tippen = speichern
   (`color_tag` im Blob, gilt auf allen Geräten), ✕ = Markierung entfernen. */
function openColorTagPicker(candidate, anchor, onPicked) {
  document.querySelector('.ct-pop')?.remove();
  const pop = document.createElement('div');
  pop.className = 'ct-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', `Farbe für ${candidate.symbol}`);
  pop.innerHTML = COLOR_TAGS.map((t) =>
    `<button type="button" class="ct-pop__sw${candidate.color_tag === t.key ? ' is-on' : ''}" data-ct="${t.key}" style="background:${t.color}" title="${t.label}" aria-label="${t.label}"></button>`).join('')
    + `<button type="button" class="ct-pop__none" data-ct="" title="Farbe entfernen" aria-label="Farbe entfernen">✕</button>`;
  document.body.appendChild(pop);
  const r = anchor?.getBoundingClientRect() ?? { left: 16, bottom: 120, top: 100 };
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let top = r.bottom + 6;
  if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
  pop.style.top = `${top}px`;
  pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - pw - 8))}px`;

  const close = () => {
    pop.remove();
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
  };
  const onDown = (e) => { if (!pop.contains(e.target)) close(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  // Erst nach dem Loslassen des langen Drucks scharf schalten, sonst schliesst es sofort wieder.
  setTimeout(() => {
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
  }, 0);

  pop.querySelectorAll('[data-ct]').forEach((b) => b.addEventListener('click', async () => {
    const prev = candidate.color_tag ?? null;
    const next = b.dataset.ct || null;
    close();
    if (prev === next) return;
    candidate.color_tag = next;
    candidateList.renderRows();
    onPicked?.(COLOR_TAGS.find((t) => t.key === next) ?? null);
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { color_tag: next });
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        candidate.color_tag = prev;
        candidateList.renderRows();
      }
    }
  }));
}

async function handleAction(action, candidate, extras = {}) {
  // Langes Drücken auf einen Spaltenkopf (`candidate` ist hier die Spalte { key, label, title }).
  if (action === 'glossary') { openGlossary({ columns: glossaryColumns(), column: candidate }); return; }
  const blob = allBlobs[currentBlobType];
  if (!blob) return;

  if (action === 'blobSwitch') {
    await switchBlob(candidate); // candidate = blobType string in this case
    return;
  }

  // Detail-Sheet: Sektor-/Sub-Sektor-Badge → alle Titel dieser Gruppe im aktiven Bucket als Trefferliste.
  if (action === 'showGroup') {
    const { field, value } = extras;
    const ids = (blob.candidates ?? []).filter((c) => value && c[field] === value).map((c) => c.id);
    if (!ids.length) return;
    const close = returnClose;
    returnToMonitor = null;            // nicht ins Modal zurück, die Tabelle ist das Ziel
    candidateDetail.hide();
    close?.();
    const label = ({ inbox: 'Inbox', archive: 'Archiv', export: 'Export', watch: 'Watchlist', all: 'Watch + Archiv' })[currentBlobType] ?? currentBlobType;
    showPinnedInList(ids, ` · ${field === 'sub_sector' ? 'Sub-Sektor' : 'Sektor'} ${value} · ${label}`);
    return;
  }

  // Pfeil neben dem Business Focus → Hypothese der Branche in Märkte › Sektoren.
  if (action === 'openHypothesis') {
    const close = returnClose;
    returnToMonitor = null;            // das bisherige Modal wird durch Märkte › Sektoren ersetzt
    candidateDetail.hide();
    close?.();
    openMarkets({ tab: 'sectors', focusOf: candidate });
    return;
  }

  if (action === 'isinCopied') {
    toast(`📋 ${extras.value} kopiert – in TR-Suche einfügen`, 'success', 2500);
    return;
  }

  // Detail toolbar: LS live quote for exactly this candidate, then repaint the sheet.
  if (action === 'lsQuote') {
    await runLsQuoteForSelection([candidate.id]);
    if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render();
    return;
  }

  // Detail sheet: Firmenprofil auf Knopfdruck laden (ROIC.ai mit Key, sonst
  // Wikipedia de→en; beide browserseitig). Ein Treffer wird gekürzt als
  // company_profile am Kandidaten im Blob gespeichert — danach steht er auf
  // jedem Gerät ohne erneuten Abruf im Sheet. „neu laden“ (force) holt frisch.
  // Fehlversuche bleiben nur im Speicher (Button erlaubt Retry), nie im Blob.
  if (action === 'loadProfile') {
    const force = extras?.force === true;
    if (candidate._profile_loading || (!force && candidate.company_profile?.description)) return;
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    const before = candidate.company_profile;
    candidate._profile_loading = true; rerender();
    let profile = null;
    try {
      profile = await fetchCompanyProfile(candidate, {
        backendUrl: localStorage.getItem('discovery_backend_url'),
        secret:     localStorage.getItem('discovery_secret'),
      }, { force });
    } catch (err) { console.warn('[profile] fetch fehlgeschlagen:', err.message); }
    candidate._profile_loading = false;
    const compact = compactProfile(profile);
    // Neu laden ohne Ergebnis: das gespeicherte Profil behalten.
    candidate.company_profile = compact ?? (before?.description ? before : { error: true });
    rerender();
    if (compact) await saveProfile(candidate, compact);
    else if (force) toast('Kein neueres Profil gefunden – das gespeicherte bleibt.', 'info', 3000);
    return;
  }

  // Detail sheet: News-Tab. ROIC und TV laden unabhängig (je 30-min-Cache,
  // force = Aktualisieren-Button): fällt eine Quelle aus, bleibt die andere stehen.
  if (action === 'loadNews') {
    const auth = {
      backendUrl: localStorage.getItem('discovery_backend_url'),
      secret:     localStorage.getItem('discovery_secret'),
    };
    const force = extras?.force === true;
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    // Nicht-aufzählbar: flüchtige Anzeigedaten dürfen in keinen Blob-Schreibvorgang geraten.
    const keep = (field, value) => Object.defineProperty(candidate, field, {
      value, enumerable: false, writable: true, configurable: true,
    });
    const load = async (flag, field, fetcher) => {
      if (candidate[flag]) return;
      if (!force && candidate[field] && !candidate[field].error) return;
      keep(flag, true); rerender();
      let news;
      try {
        news = await fetcher(candidate, auth, { force });
      } catch (err) {
        console.warn(`[news] ${field} fehlgeschlagen:`, err.message);
        news = { error: true, message: err.message };
      }
      keep(field, news);
      keep(flag, false);
      rerender();
    };
    // Der Prog.-Tab braucht nur die Analystenmeldungen, das schont das ROIC-Limit.
    await Promise.all([
      ...(extras?.tvOnly ? [] : [load('_news_loading', 'company_news', fetchCompanyNews)]),
      load('_tv_news_loading', 'tv_news', fetchTvNews),
    ]);
    return;
  }

  // Fund-Tab: letztes Earnings-Call-Transcript (ROIC), 7-Tage-Cache.
  if (action === 'loadTranscript') {
    if (candidate._transcript_loading) return;
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    candidate._transcript_loading = true; rerender();
    try {
      candidate.company_transcript = await fetchLatestTranscript(candidate, {
        backendUrl: localStorage.getItem('discovery_backend_url'),
        secret:     localStorage.getItem('discovery_secret'),
      });
    } catch (err) {
      console.warn('[transcript] fetch fehlgeschlagen:', err.message);
      candidate.company_transcript = { error: true, message: err.message };
    }
    candidate._transcript_loading = false;
    rerender();
    return;
  }

  // Fund.-Tab: FMP-Zweitmeinung (DCF + Rating). Nur US-Titel — der Free-Plan
  // sperrt alles andere mit 402. Nicht persistiert: 250 Anfragen/Tag sind knapp,
  // aber der Client cacht 24 h in localStorage, was fürs Blättern reicht.
  if (action === 'fmpValuation') {
    if (candidate._fmp_loading) return;
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    candidate._fmp_loading = true; rerender();
    try {
      candidate.fmp_valuation = await fetchFmpValuation(candidate, { backendUrl, secret });
    } catch (err) {
      console.warn('[fmp] fetch fehlgeschlagen:', err.message);
      candidate.fmp_valuation = { error: 'http', checked_at: new Date().toISOString() };
    }
    candidate._fmp_loading = false;
    rerender();
    return;
  }

  /* Prog.-Tab: Analysten-Kursziel von Yahoo — nur als Fallback, wenn TV für den
     Titel keins hat. Wie beim Sentiment nur im Speicher plus localStorage-Cache
     (12 h) in `analyst-targets.js`; ein Kursziel im Blob würde nur veralten. */
  if (action === 'yahooTargets') {
    if (candidate._yh_loading) return;
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    candidate._yh_loading = true; rerender();
    try {
      candidate.yh_targets = await fetchYahooTargets(candidate, { backendUrl, secret, force: extras?.force });
      if (candidate.yh_targets?.error === 'none') toast('Yahoo kennt für diesen Titel kein Kursziel', 'info');
      else if (candidate.yh_targets?.error) toast(`Yahoo-Kursziel fehlgeschlagen (${candidate.yh_targets.error})`, 'error');
    } catch (err) {
      console.warn('[yahoo-targets] fetch fehlgeschlagen:', err.message);
      candidate.yh_targets = { error: 'http', detail: err.message };
    }
    candidate._yh_loading = false;
    rerender();
    return;
  }

  // Trend-Tab: Retail-Stimmung (StockTwits Bull/Bear-Tagesreihe).
  // Bewusst nur im Speicher, nicht persistiert: die Quote ist tagesaktuell und
  // in 60 min ohnehin neu zu holen — sie im Blob abzulegen würde nur veralten.
  if (action === 'stSentiment') {
    if (candidate._st_loading) return;
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    candidate._st_loading = true; rerender();
    try {
      candidate.st_sentiment = await fetchStocktwitsSentiment(candidate, { backendUrl, secret });
    } catch (err) {
      console.warn('[stocktwits] fetch fehlgeschlagen:', err.message);
      candidate.st_sentiment = { error: err.message, checked_at: new Date().toISOString() };
    }
    candidate._st_loading = false;
    rerender();
    return;
  }

  // Trend-Tab: Marktlage USA/Europa für die Handelsregel (lib/market-regime.js), drei Proxy-Runden, höchstens alle 6 h.
  if (action === 'marketRegime') {
    if (!useMock && await loadMarketRegime(regimeAuth())) { if (candidateDetail.candidate) candidateDetail.render(); candidateList?.renderRowsSoon(); }
    return;
  }

  // Trend-Tab: Sektor-Entwicklung (lib/sector-context.js). Peers aus allen geladenen Buckets (kein Netz),
  // dazu die Tageskurse des Branchen-ETF (eine Proxy-Runde je ETF und Sitzung, lib/sector-etf-fetch.js).
  // Nur im Speicher (`_sc`, nicht-aufzählbar): Peers und ETF ändern sich täglich.
  if (action === 'sectorContext') {
    if (candidate._sc_loading) return;
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    const hide = (k, v) => Object.defineProperty(candidate, k, { value: v, writable: true, configurable: true, enumerable: false });
    hide('_sc_loading', true);
    try {
      const universe = [];
      for (const b of ['watch', 'archive', 'export', 'inbox']) {
        const blob = await ensureBlob(b).catch(() => null);
        universe.push(...(blob?.candidates ?? []));
      }
      const peers = peerStats(candidate, universe);
      const etf = sectorEtf(candidate);
      let rel = null, etfError = null;
      if (etf && !useMock) {
        const r = await fetchEtfBars(etf.sym, {
          backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret'),
        });
        if (r.error) etfError = r.error;
        else rel = etfRelation(candidate.swing_analysis?.ohlc, r.bars);
      }
      if (rel) loadSectorCorr([candidate]);        // Kerzen + ETF da → Spalte „Sek-r“ füllt sich
      hide('_sc', { peers, etf, rel, etfError, bars: candidate.swing_analysis?.ohlc?.length ?? 0, at: Date.now() });
    } catch (err) {
      hide('_sc', { error: err.message, at: Date.now() });
    }
    hide('_sc_loading', false);
    rerender();
    return;
  }

  // Detail toolbar: Swing-Check (OHLC → support/resistance zones + Bias-Historie).
  // On-demand, persistiert als swing_analysis. Quelle nach Titel: US →
  // TwelveData (Key nötig), sonst Yahoo über die scrape-proxy (Backend nötig).
  if (action === 'tdQuote') {
    const us = isUsTicker(candidate);
    if (us && !localStorage.getItem('discovery_twelvedata_key')) { toast(swingErrorText('no_key'), 'error', 4000); return; }
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    if (!us && (!backendUrl || !secret)) { toast(swingErrorText('no_backend'), 'error', 4000); return; }
    const rerender = () => { if (candidateDetail.candidate?.id === candidate.id) candidateDetail.render(); };
    candidate._swing_loading = true; rerender();
    let result;
    try {
      result = await fetchSwingAnalysis(candidate, { eurUsd: resolveFxRate(), backendUrl, secret });
    } catch (err) {
      result = { error: us ? 'td_error' : 'yf_error', message: err.message };
    }
    candidate._swing_loading = false;
    if (result?.error) { toast(swingErrorText(result.error), result.error === 'not_us' ? 'info' : 'error', 4000); rerender(); return; }
    candidate.swing_analysis = result;
    rerender();
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { swing_analysis: result });
      } catch (err) {
        toast(`Swing-Analyse nicht gespeichert: ${err.message}`, 'error');
      }
    }
    toast(`📐 Swing-Zonen aktualisiert (${result.bars} Bars)`, 'success', 2500);
    return;
  }

  if (action === 'export') {
    if (currentBlobType === 'export') {
      toast('Bereits im Export-Bucket', 'info', 2000);
      return;
    }
    if (!useMock) {
      try {
        await storageClient.moveCandidate(candidate.id, currentBlobType, 'export');
        allBlobs.export = null;
      } catch (err) {
        toast(`Export fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    } else {
      await mockInsert('export', candidate);
    }
    blob.candidates = blob.candidates.filter((c) => c.id !== candidate.id);
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`↗ ${candidate.symbol} → Export`, 'success');
    return;
  }

  if (action === 'setUserPrice') {
    const { field, value } = extras;
    if (!['my_entry', 'my_target'].includes(field)) return;
    const prev = candidate[field];
    candidate[field] = value;
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { [field]: value });
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        candidate[field] = prev; // revert
        candidateList.renderRows();
        return;
      }
    }
    // No re-render: the input already shows the value, and re-rendering would steal focus.
    return;
  }

  if (action === 'promote') {
    candidate.workspace_state = 'promoted';
    if (!useMock) {
      try {
        await storageClient.moveCandidate(candidate.id, currentBlobType, 'watch');
        allBlobs.watch = null;
      } catch (err) {
        toast(`Promote fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    } else {
      await mockInsert('watch', candidate);
    }
    blob.candidates = blob.candidates.filter((c) => c.id !== candidate.id);
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`✓ ${candidate.symbol} → Watch (Tab „Watch")`, 'success');
  }

  if (action === 'delete') {
    if (!confirm(`${candidate.symbol} in den Papierkorb legen?`)) return;
    if (!useMock) {
      try {
        await storageClient.trashCandidates(currentBlobType, [trashItem(candidate)]);
      } catch (err) {
        toast(`Löschen fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    }
    blob.candidates = blob.candidates.filter((c) => c.id !== candidate.id);
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`${candidate.symbol} liegt im Papierkorb (Monitor › Rotation)`, 'info');
  }

  if (action === 'dismiss') {
    candidate.workspace_state = 'dismissed';
    if (!useMock) {
      try {
        await storageClient.moveCandidate(candidate.id, currentBlobType, 'archive');
        allBlobs.archive = null;
      } catch (err) {
        toast(`Dismiss fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    } else {
      await mockInsert('archive', candidate);
    }
    blob.candidates = blob.candidates.filter((c) => c.id !== candidate.id);
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`✗ ${candidate.symbol} → Archiv`, 'info');
  }

  if (action === 'toggleStar') {
    candidate.in_portfolio = !candidate.in_portfolio;
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { in_portfolio: candidate.in_portfolio });
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        candidate.in_portfolio = !candidate.in_portfolio; // revert
        return;
      }
    }
    candidateList.renderRows();
    if (candidateDetail?.candidate?.id === candidate.id) candidateDetail.render();
    return;
  }

  // Dossier (Google Doc je Watch-Ticker): Flag am Kandidaten setzen, dann die
  // GitHub Action über /api/dossier-trigger anstossen. Geht der Anstoss schief,
  // bleibt der Auftrag am Kandidaten stehen und der tägliche Sweep holt ihn nach.
  // Alle offenen Dossiers sofort erstellen (Sweep, ohne Kandidaten-ID).
  if (action === 'runDossiers') {
    if (useMock) return;
    try {
      await postDossierTrigger({ mode: 'sweep' });
      toast('Dossier-Lauf gestartet — offene Aufträge werden erstellt (≈ 2 min)', 'success', 3500);
      pollDossiers();
    } catch (err) {
      toast(`Dossier-Lauf fehlgeschlagen: ${err.message}`, 'error', 6000);
    }
    return;
  }

  if (action === 'toggleDossier' || action === 'updateDossier') {
    const dos = candidate.dossier ?? {};
    if (dos.status === 'queued' || dos.status === 'running') { toast('Dossier wird gerade erstellt …', 'info', 2500); return; }
    if (action === 'updateDossier' && !dos.doc_id) return;
    // Haken raus (angelegt, kein Fehler): nur das Flag entfernen — das Doc bleibt in Drive.
    const unflag = action === 'toggleDossier' && candidate.dossier_flag && dos.status !== 'error';
    const mode = action === 'updateDossier' ? 'update' : 'create';
    const updates = unflag
      ? { dossier_flag: false }
      : {
          dossier_flag: true,
          ...(mode === 'update' ? { dossier_update: true } : {}),
          dossier: { ...dos, status: 'queued', error: null, queued_at: new Date().toISOString() },
        };
    const before = { dossier_flag: candidate.dossier_flag, dossier_update: candidate.dossier_update, dossier: candidate.dossier };
    Object.assign(candidate, updates);
    candidateList.renderRows();
    if (useMock) return;
    try {
      await storageClient.updateCandidate(currentBlobType, candidate.id, updates);
    } catch (err) {
      Object.assign(candidate, before);
      candidateList.renderRows();
      toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
      return;
    }
    if (unflag) return;
    try {
      await postDossierTrigger({ candidate_id: candidate.id, mode });
      pollDossiers();
      toast(`Dossier ${candidate.symbol}: ${mode === 'update' ? 'Update' : 'Anlage'} gestartet (≈ 2 min)`, 'success', 3500);
    } catch (err) {
      toast(`Dossier-Start fehlgeschlagen (${err.message}) — der tägliche Lauf holt es nach`, 'error', 6000);
    }
    return;
  }

  if (action === 'colorTag') {
    openColorTagPicker(candidate, extras?.anchor, extras?.onPicked);
    return;
  }

  if (action === 'toggleWatch') {
    /* `watch_src` trennt von Hand gesetzte Augen (schützen den Titel) von automatischen der Rotation; `watch_off_at`
       hält die Rotation nach dem Entfernen 30 Tage davon ab, das Auge neu zu setzen. */
    const keys = ['watch_flag', 'watch_src', 'watch_off_at'];
    const prev = Object.fromEntries(keys.map((k) => [k, candidate[k] ?? null]));
    const on = !candidate.watch_flag;
    const next = { watch_flag: on, watch_src: on ? 'manual' : null, watch_off_at: on ? null : new Date().toISOString() };
    Object.assign(candidate, next);
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, next);
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        Object.assign(candidate, prev);
        return;
      }
    }
    candidateList.renderRows();
    if (candidateDetail?.candidate?.id === candidate.id) candidateDetail.render();
    const eyes = blob.candidates.filter((c) => c.watch_flag).length;
    if (on && eyes > 40) toast(`${eyes} Titel mit Auge, vorgesehen sind höchstens 40`, 'info', 5000);
    return;
  }

  if (action === 'toggleBroker') {
    candidate.broker_armed = !candidate.broker_armed;
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { broker_armed: candidate.broker_armed });
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        candidate.broker_armed = !candidate.broker_armed; // revert
        return;
      }
    }
    candidateList.renderRows();
    return;
  }

  if (action === 'review') {
    candidate.workspace_state = 'reviewed';
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { workspace_state: 'reviewed' });
      } catch (err) {
        toast(`Update fehlgeschlagen: ${err.message}`, 'error');
      }
    }
    candidateList.renderRows();
  }

  if (action === 'saveNotes') {
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { notes: extras.notes });
      } catch (err) {
        toast(`Notiz speichern fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    }
    toast('Notiz gespeichert', 'success');
  }

  if (action === 'saveLinks') {
    // Der eigene Research-Prompt reitet auf demselben Speichern wie die Links —
    // beides steht im selben Bearbeiten-Feld, also gehört es in einen Request.
    candidate.links = extras.links;
    const patch = { links: extras.links };
    const mappingChanged = 'merkliste_symbol' in extras && (extras.merkliste_symbol ?? null) !== (candidate.merkliste_symbol ?? null);
    if (mappingChanged) {
      candidate.merkliste_symbol = extras.merkliste_symbol;
      patch.merkliste_symbol = extras.merkliste_symbol;
    }
    if ('research_prompt' in extras) {
      candidate.research_prompt = extras.research_prompt;
      patch.research_prompt = extras.research_prompt;
    }
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, patch);
      } catch (err) {
        toast(`Speichern fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    }
    // Neues Mapping: Einstand und P/L sofort über den neuen Schlüssel zuordnen.
    if (mappingChanged && merklisteMaps) {
      applyMerklisteEntries(allBlobs[currentBlobType]?.candidates ?? [], merklisteMaps);
      candidateList.renderRows();
    }
    toast('Gespeichert', 'success', 1500);
  }

  /* Detail-Sheet geöffnet: alle vier Quellen frisch holen — LS-Kurs, Kerzen
     (TD/Yahoo), TR-Handelbarkeit und die Yahoo-Kursziele. Das gilt überall
     gleich, am Desktop wie am Handy: wer ein Sheet öffnet, will die aktuellen
     Zahlen sehen, nicht die vom letzten Blick. Deshalb `force` — die Fristen
     aus detail-autofetch.js greifen hier nicht mehr, nur noch die harten
     Bedingungen (kein Backend/Mock, US-Kerzen ohne TwelveData-Key, Kursziele
     ohne Yahoo-Symbol) und die Sperre gegen eine doppelte laufende Runde.
     Bewusst OHNE Toasts — der Nutzer hat nichts angefordert, er hat nur ein
     Sheet geöffnet; die Ladezustände stehen in den Tabs selbst. Fehler landen
     in der Konsole, nicht auf dem Bildschirm. */
  if (action === 'detailOpened') {
    // Ansichts-Zähler (nur Gerät): zählt nach 3 s, Tönung der Zeile zieht danach nach.
    viewStart(candidate, () => candidateList?.renderRowsSoon());
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    const c = candidate;
    // Firmenprofil, das nur im Gerätecache liegt (vor der Blob-Speicherung
    // geladen): ohne Netz übernehmen und einmalig in den Blob schreiben.
    if (!c.company_profile?.description) {
      const hit = compactProfile(cachedCompanyProfile(c));
      if (hit) { c.company_profile = hit; candidateDetail.render(); saveProfile(c, hit); }
    }
    // Steht direkt unter dem Chart: fehlt es, einmal selbst holen. Ein Treffer landet
    // im Blob, ein Fehlversuch bleibt für diese Sitzung beim Knopf (spart ROIC-Limit).
    if (!useMock && !c.company_profile?.description && !c.company_profile?.error) {
      handleAction('loadProfile', c);
    }
    const plan = autoFetchPlan(c, {
      force: true,
      busy: !!c._auto_busy,
      hasBackend: !!(backendUrl && secret),
      isMock: useMock,
      isUs: isUsTicker(c),
      hasTdKey: !!localStorage.getItem('discovery_twelvedata_key'),
      hasYahooSymbol: !!yahooSymbol(c),
    });
    if (!uiState.liveCols) plan.ls = false;      // Live-Schalter aus: kein LS-Kurs beim Öffnen
    if (plan.skip) return;
    c._auto_at = Date.now();
    c._auto_busy = true;

    const rerender = () => { if (candidateDetail.candidate?.id === c.id) candidateDetail.render(); };
    const patch = {};
    const jobs = [];

    if (plan.ls) {
      jobs.push((async () => {
        c.ls_quote = { ...(c.ls_quote ?? {}), _fetching: true };
        const q = await fetchLsQuote(c, { backendUrl, secret });
        c.ls_quote = q;
        if (q?.price != null) patch.ls_quote = q;
      })());
    }

    if (plan.bars) {
      jobs.push((async () => {
        c._swing_loading = true;
        try {
          const r = await fetchSwingAnalysis(c, { eurUsd: resolveFxRate(), backendUrl, secret });
          if (!r?.error) { c.swing_analysis = r; patch.swing_analysis = r; }
        } finally { c._swing_loading = false; }
      })());
    }

    if (plan.tr) {
      jobs.push((async () => {
        const t = await checkTradeRepublic(c, { backendUrl, secret });
        if (t) { c.tr_check = t; patch.tr_check = t; }
      })());
    }

    if (plan.yh) {
      jobs.push((async () => {
        c._yh_loading = true;
        try {
          const r = await fetchYahooTargets(c, { backendUrl, secret });
          c.yh_targets = r;
          patch.yh_targets = r;
        } finally { c._yh_loading = false; }
      })());
    }

    if (!jobs.length) { c._auto_busy = false; return; }
    rerender();   // Ladezustände sichtbar machen, bevor gewartet wird
    const done = await Promise.allSettled(jobs);
    c._auto_busy = false;
    loadEurBasis([c], currentBlobType);             // nach den Kerzen: die schärfen den Faktor
    done.filter((d) => d.status === 'rejected')
      .forEach((d) => console.warn('[auto-fetch]', c.symbol, d.reason?.message ?? d.reason));
    rerender();
    candidateList.renderRows();

    // Ein Schreibvorgang für alles, was sich geändert hat.
    if (Object.keys(patch).length) {
      try { await storageClient.updateCandidate(currentBlobType, c.id, patch); }
      catch (err) { console.warn('[auto-fetch] speichern fehlgeschlagen:', err.message); }
    }
    return;
  }

  // ✨-Knopf im Detail-Sheet: Modal mit den Recherche-Prompts.
  // Dazu oben der Bereich „AI Research ins Dossier" (nur Watch-Titel mit Backend).
  if (action === 'openPrompts') {
    const onWatch = currentBlobType === 'watch' || (currentBlobType === 'all' && candidate._bucket === 'watch');
    const canQueue = !useMock && onWatch;
    openAiPromptModal(candidate, {
      currency: extras?.currency ?? nativeCur(candidate),
      hint: useMock ? '' : onWatch ? '' : 'AI Research ins Dossier gibt es nur für Watchlist-Titel.',
      queue: canQueue ? { catalog: loadResearchCatalog, enqueue: (keys) => enqueueResearch(candidate, keys) } : null,
    });
    return;
  }

  if (action === 'openTrigger') {
    openTriggerEditor(candidate, {
      onSaveAlerts: persistAlerts,
      range: rangeEditorOpts,
      presetSide: extras?.side ?? null,
      onSaved: () => candidateList.renderRows(),
      toast,
    });
    return;
  }

  // Nachkauf-Kalkulator (★-Zeilen der Standard-Ansicht). Reiner Rechner —
  // Einstand/Stückzahl bleiben in der Merkliste, es wird nichts persistiert.
  if (action === 'openNachkauf') {
    openNachkaufModal(candidate);
    return;
  }

  // Tap on the detail chart → open the Trigger editor with the tapped price
  // (EUR) pre-filled into the manual-price field.
  // Alarm auf Support/Resistance aus dem Kerzen-Chart — dieselbe Rechnung wie im Range-Modal.
  if (action === 'rangeAlarm') {
    const bucket = currentBlobType === 'all' ? bucketOfId(candidate.id) : currentBlobType;
    if (bucket === 'archive') { toast('Im Archiv laufen keine Alarme.', 'error', 3000); return; }
    const { it, ov, lp, hist } = rangeInputs(candidate, resolveFxRate());
    const { patch } = rangeAlarmPatch(candidate, rangeView(it, ov, { p: lp ?? it.p }, hist), extras.on);
    const before = { alerts: candidate.alerts, range_alarm: candidate.range_alarm };
    const refresh = () => { candidateDetail.render(); candidateList.renderRows(); updateAlertBadge(); };
    Object.assign(candidate, patch);
    refresh();
    try {
      if (!useMock && storageClient) await storageClient.updateCandidate(bucket, candidate.id, patch);
    } catch (e) {
      Object.assign(candidate, before);
      refresh();
      toast(`Alarm nicht gespeichert: ${e.message}`, 'error', 4000);
    }
    return;
  }

  // Gezogene Linie im Kerzen-Chart: Sup/Res wird manuelles Level, der Range-Alarm steht dort scharf.
  if (action === 'moveRangeLevel') {
    const bucket = currentBlobType === 'all' ? bucketOfId(candidate.id) : currentBlobType;
    const r = await saveRangeLevel(candidate, extras.side, extras.value, null);
    if (r?.err) { toast(r.err, 'error', 4000); candidateDetail.render(); return; }
    if (bucket === 'archive') toast('Level gespeichert – im Archiv laufen keine Alarme.', 'info', 3000);
    return;
  }

  // Gezogener Preis-Alert: neue Schwelle, aktiv, Richtung nach Lage zum aktuellen Kurs.
  if (action === 'moveAlert') {
    const list = Array.isArray(candidate.alerts) ? candidate.alerts : [];
    const old = list.find((a) => a?.id === extras.alertId);
    const thr = +extras.priceEur;
    if (!old || !(thr > 0)) return;
    // Dynamische Alarme (SMA, Cluster) werden beim Ziehen zum festen Preis-Alert.
    const DYN_LABEL = { ma20_below: 'SMA20', ma50_below: 'SMA50', ma200_below: 'SMA200', cross_below_sup: 'Sup-Cluster', cross_above_res: 'Res-Cluster' };
    const dyn = DYN_LABEL[old.type] ?? (old.type === 'ma_cross' ? `SMA${old.slow}-Kreuzung` : null);
    const p = +candidate.ls_quote?.price;
    const fallback = old.type === 'price_above' || old.type === 'cross_above_res' ? 'price_above' : 'price_below';
    const type = p > 0 ? (thr >= p ? 'price_above' : 'price_below') : fallback;
    const moved = {
      ...old, threshold: thr, type, enabled: true, created_at: new Date().toISOString(),
      ...(dyn ? { label: `Manuell (vorher ${dyn})`, basis: { kind: 'manual' } }
        : old.basis?.kind === 'entry_pct' ? { label: 'Manuell', basis: { kind: 'manual' } } : {}),
    };
    const before = candidate.alerts;
    const alerts = list.map((a) => (a === old ? moved : a));
    const refresh = () => { candidateDetail.render(); candidateList.renderRows(); updateAlertBadge(); };
    candidate.alerts = alerts;
    refresh();
    try {
      await persistAlerts(candidate.id, alerts);
      const fmt = thr.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const bucket = currentBlobType === 'all' ? bucketOfId(candidate.id) : currentBlobType;
      toast(bucket === 'archive' ? `Alert auf ${fmt} € – im Archiv laufen keine Alarme.` : `Alert scharf auf ${fmt} €.`, 'success', 2000);
    } catch (e) {
      candidate.alerts = before;
      refresh();
      toast(`Alert nicht gespeichert: ${e.message}`, 'error', 4000);
    }
    return;
  }

  if (action === 'chartAlert') {
    openTriggerEditor(candidate, {
      onSaveAlerts: persistAlerts,
      range: rangeEditorOpts,
      onSaved: () => candidateList.renderRows(),
      toast,
      prefillPriceEur: extras.priceEur,
    });
    return;
  }

  if (action === 'enriched') {
    candidate.enrichment = extras.enrichment;
    if (!useMock) {
      try {
        await storageClient.updateCandidate(currentBlobType, candidate.id, { enrichment: extras.enrichment });
      } catch (err) {
        toast(`Enrichment speichern fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    }
    candidateList.renderRows();
    toast(`✨ ${candidate.symbol} enriched`, 'success');
  }
}

/** TD-Tageskerzen für EINEN Kandidaten laden und persistieren (US-only, TD-Free).
 *  Gibt das Ergebnis zurück – inkl. `{ error }`, damit Aufrufer bei einem
 *  Rate-Limit abbrechen können, statt weiter Credits zu verbrennen. */
async function fetchTdBars(candidate) {
  if (!isUsTicker(candidate)) return { error: 'not_us' };
  if (!localStorage.getItem('discovery_twelvedata_key')) {
    toast(swingErrorText('no_key'), 'error', 4000);
    return { error: 'no_key' };
  }
  let result;
  try {
    result = await fetchSwingAnalysis(candidate, { eurUsd: resolveFxRate() });
  } catch (err) {
    result = { error: 'td_error', message: err.message };
  }
  if (result?.error) {
    toast(`${candidate.symbol}: ${swingErrorText(result.error)}`, 'error', 4000);
    return result;
  }
  candidate.swing_analysis = result;
  if (!useMock) {
    try {
      await storageClient.updateCandidate(currentBlobType, candidate.id, { swing_analysis: result });
    } catch { /* Anzeige funktioniert auch ohne Persistenz */ }
  }
  return result;
}

const AI_URL_MAX = 12000;   // längere Links kappen die Chat-Seiten bzw. Proxys

/** Text in die Zwischenablage, mit Textarea-Fallback (file:// ohne Clipboard-API). */
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* Fallback */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

async function handleBulkAction(action, ids) {
  const blob = allBlobs[currentBlobType];
  if (!blob) return;
  const targets = blob.candidates.filter((c) => ids.includes(c.id));

  /* Research-Prompt der Auswahl direkt als neuen Chat öffnen (Claude / Perplexity).
     Synchron vor jedem await, sonst fällt die Nutzergeste weg und der Popup-Blocker greift.
     Zu lange Links (viele Titel) öffnen den leeren Chat; der Prompt liegt dann in der Zwischenablage. */
  if (action === 'ai-claude' || action === 'ai-chatgpt' || action === 'ai-perplexity') {
    if (!targets.length) return;
    const target = action.slice(3);
    const prompt = buildResearchPrompt(targets);
    let url = promptUrl(target, prompt);
    const tooLong = url.length > AI_URL_MAX;
    if (tooLong) { url = promptUrl(target, ''); copyText(prompt); }
    window.open(url, '_blank', 'noopener');
    toast(tooLong
      ? `Prompt für ${targets.length} Ticker zu lang für den Link – kopiert, im Chat einfügen`
      : `Research-Prompt für ${targets.length} Ticker in ${({ claude: 'Claude', chatgpt: 'ChatGPT', perplexity: 'Perplexity' })[target]} geöffnet`,
    tooLong ? 'info' : 'success', 4000);
    return;
  }

  // Vergleich: reine Ansicht auf bereits geladenen Daten – kein Schreibzugriff.
  // Seit 13.12.2026: Vergleichs-Board (Treemap · Kursverlauf · Bewertung) für 2–10 Titel;
  // das ältere Tabellen-Modal öffnet der Knopf im Kopf des Boards.
  if (action === 'compare') {
    if (targets.length < 2) { toast('Mindestens zwei Titel auswählen', 'info', 2500); return; }
    if (targets.length > 10) { toast(`Vergleich geht mit höchstens 10 Titeln – ${targets.length} ausgewählt`, 'info', 3000); return; }
    const openMatrix = () => renderCompareModal(targets, {
      onLoadTv: () => handleBulkAction('tv-data', ids),
      onFetchTd: (c) => fetchTdBars(c),
    });
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret = localStorage.getItem('discovery_secret');
    openCompareBoard(targets, {
      pctOf: (c) => ({ pt: ptUpsidePct(c), fair: fairUpsidePct(c) }),
      auth: !useMock && backendUrl && secret ? { backendUrl, secret } : null,
      onOpenMatrix: openMatrix,
      onOpenDetail: (candidate, ctrl) => {
        ctrl?.hide();
        returnToMonitor = () => ctrl?.show(); returnClose = () => ctrl?.close?.();
        candidateDetail.show(candidate);
        openDetailSheet();
      },
    });
    return;
  }

  if (action === 'delete') {
    if (!confirm(`${targets.length} Titel in den Papierkorb legen?`)) return;
    const ids = targets.map((c) => c.id);
    if (!useMock) {
      try {
        await storageClient.trashCandidates(currentBlobType, targets.map((c) => trashItem(c)));
      } catch (err) {
        toast(`Löschen fehlgeschlagen: ${err.message}`, 'error');
        return;
      }
    }
    const idSet = new Set(ids);
    blob.candidates = blob.candidates.filter((x) => !idSet.has(x.id));
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`${targets.length} Titel liegen im Papierkorb (Monitor › Rotation)`, 'info');
    return;
  }

  if (action === 'dismiss') {
    for (const c of targets) await handleAction('dismiss', c);
  }

  if (action === 'promote') {
    for (const c of targets) await handleAction('promote', c);
  }

  if (action === 'export') {
    if (currentBlobType === 'export') {
      toast('Bereits im Export-Bucket', 'info', 2000);
      return;
    }
    const ids = targets.map((c) => c.id);
    if (!useMock) {
      try {
        await storageClient.moveCandidates(ids, currentBlobType, 'export');
        allBlobs.export = null;
      } catch {
        // Fallback: Einzel-Ops (altes Backend ohne Bulk-Op)
        for (const c of targets) {
          try {
            await storageClient.moveCandidate(c.id, currentBlobType, 'export');
            allBlobs.export = null;
          } catch (err) {
            toast(`Export fehlgeschlagen: ${c.symbol} – ${err.message}`, 'error');
          }
        }
      }
    } else {
      for (const c of targets) await mockInsert('export', c);
    }
    const idSet = new Set(ids);
    blob.candidates = blob.candidates.filter((x) => !idSet.has(x.id));
    candidateList.setData(blob.candidates);
    candidateDetail.hide();
    toast(`↗ ${targets.length} Ticker → Export`, 'success');
    return;
  }

  if (action === 'enrich') {
    const apiKey = localStorage.getItem('discovery_claude_key');
    if (!apiKey) {
      toast('Claude API Key nicht konfiguriert. Öffne die Einstellungen.', 'error');
      return;
    }

    toast(`✨ Enriching ${targets.length} Kandidaten…`, 'info', 8000);

    await enrichBulk(targets, {
      onProgress: (msg) => toast(msg, 'info', 2000),
      onResult: async (candidate, enrichment) => {
        candidate.enrichment = enrichment;
        if (!useMock) {
          try {
            await storageClient.updateCandidate(currentBlobType, candidate.id, { enrichment });
          } catch {
            // best-effort
          }
        }
      },
    });

    candidateList.renderRows();
    toast('✨ Bulk-Enrichment abgeschlossen', 'success');
  }

  if (action === 'copy-prompt') {
    const prompt = buildResearchPrompt(targets);
    if (!(await copyText(prompt))) { toast('Kopieren fehlgeschlagen – Clipboard nicht verfügbar', 'error'); return; }
    toast(`📋 Research-Prompt für ${targets.length} Ticker kopiert – in AI-Suche einfügen`, 'success', 4000);
    return;
  }

  if (action === 'tr-check') {
    await runTrCheckForSelection(ids);
    return;
  }

  if (action === 'ls-quote') {
    await runLsQuoteForSelection(ids);
    return;
  }

  if (action === 'tv-data') {
    if (useMock) { toast('TV Daten nicht im Mock-Modus verfügbar', 'error'); return; }

    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    if (!backendUrl || !secret) { toast('Backend nicht konfiguriert', 'error'); return; }

    toast(`📊 Lade TV Daten für ${targets.length} Kandidaten…`, 'info', 12000);

    let enrichments;
    try {
      enrichments = await fetchTVEnrichment(targets, {
        backendUrl,
        secret,
        onProgress: (msg) => toast(msg, 'info', 2000),
      });
    } catch (err) {
      toast(`TV Enrichment fehlgeschlagen: ${err.message}`, 'error');
      return;
    }

    // Apply updates in-memory
    const bulkUpdates = [];
    for (const [candidateId, updates] of enrichments) {
      const candidate = targets.find((c) => c.id === candidateId);
      if (!candidate) continue;
      Object.assign(candidate, updates);
      bulkUpdates.push({ candidate_id: candidateId, updates });
    }

    /* Analysten-Kursziele von Yahoo gehören zur Anreicherung, nicht in einen
       Notfallpfad: sie liefern als Einzige die Anzahl der Schätzungen und eine
       zweite Meinung neben TV. Sie laufen deshalb hier mit — in Wellen von
       YH_BATCH, und nur für Titel, deren letztes Ergebnis älter als 12 h ist
       (auch eine Fehlanzeige zählt, sonst fragt jeder Lauf dieselben Titel
       erneut). Ein Fehler bremst den TV-Lauf nicht aus: die Kursziele sind
       Beiwerk, die TV-Daten sind der Zweck. */
    const yhTargets = targets.filter((c) => yahooSymbol(c) && !yahooFresh(c));
    if (yhTargets.length) {
      toast(`🔎 Analysten-Kursziele (Yahoo) für ${yhTargets.length} Titel…`, 'info', 8000);
      let done = 0;
      for (let i = 0; i < yhTargets.length; i += YH_BATCH) {
        await Promise.all(yhTargets.slice(i, i + YH_BATCH).map(async (c) => {
          try {
            const res = await fetchYahooTargets(c, { backendUrl, secret });
            c.yh_targets = res;
            if (res?.mean != null) done++;
            const u = bulkUpdates.find((b) => b.candidate_id === c.id);
            if (u) u.updates.yh_targets = res;
            else bulkUpdates.push({ candidate_id: c.id, updates: { yh_targets: res } });
          } catch (err) {
            console.warn('[yahoo-targets]', c.symbol, err.message);
          }
        }));
      }
      console.log(`[yahoo-targets] ${done}/${yhTargets.length} mit Kursziel`);
    }

    // Feedback loop: record today's signals + evaluate matured ones, and let
    // the touched signal_logs ride the same bulk save (no extra request).
    const tracked = trackSignals(targets);
    for (const id of tracked.changedIds) {
      const c = targets.find((x) => x.id === id);
      if (!c) continue;
      const u = bulkUpdates.find((b) => b.candidate_id === id);
      if (u) u.updates.signal_log = c.signal_log;
      else bulkUpdates.push({ candidate_id: id, updates: { signal_log: c.signal_log } });
    }

    // Re-render immediately — data is already in memory
    candidateList.renderRows();
    const sigNote = tracked.recorded || tracked.evaluated
      ? ` · ${tracked.recorded} Signale erfasst${tracked.evaluated ? `, ${tracked.evaluated} ausgewertet` : ''}`
      : '';
    toast(`📊 ${enrichments.size} Kandidaten mit TV Daten angereichert${sigNote}`, 'success');

    // Persist to backend best-effort
    try {
      await storageClient.bulkUpdateCandidates(currentBlobType, bulkUpdates);
    } catch (err) {
      toast(`Speichern fehlgeschlagen (UI bleibt aktuell): ${err.message}`, 'error');
    }
  }
}

// Foreign ADRs/stocks that only have German regional listings (e.g. UMCB on
// Frankfurt/Gettex) are not in the TV scanner. Resolve them to their primary
// listing via the ISIN (UMCB → NYSE:UMC) so TV data can be fetched, and store
// the primary. Only foreign ISINs on a German venue are touched.
const GERMAN_VENUE_CODES = new Set([
  'XETR', 'FWB', 'XFRA', 'FRA', 'F', 'MUN', 'XMUN', 'STU', 'XSTU', 'SWB',
  'DUS', 'XDUS', 'BER', 'XBER', 'GETTEX', 'TRADEGATE', 'GAT', 'HAM', 'HAN', 'UNKNOWN',
]);

async function resolveForeignPrimaries(candidates) {
  for (const c of candidates) {
    if (!c.isin) continue;
    const home = String(c.isin).slice(0, 2).toUpperCase();
    const code = String(c.exchange ?? '').toUpperCase();
    const germanOrUnknown = GERMAN_VENUE_CODES.has(code) || normalizeExchange(c.exchange) === 'XETR' || !c.exchange;
    if (home === 'DE' || !germanOrUnknown) continue; // only foreign-on-German venues
    try {
      const p = await resolvePrimaryByIsin(c.isin);
      if (p && p.exchange && (p.symbol !== c.symbol || p.exchange !== c.exchange)) {
        c.sources?.push?.({
          adapter: 'system', source_url: '', discovered_at: new Date().toISOString(),
          signal_type: 'note', raw_signal: {},
          info_snippet: `Primärlisting via ISIN aufgelöst: ${c.exchange}:${c.symbol} → ${p.exchange}:${p.symbol}`,
        });
        c.symbol = p.symbol;
        c.exchange = p.exchange;
        c.yahoo_symbol = p.yahoo_symbol;
        c.links = buildLinks({ symbol: p.symbol, exchange: p.exchange, yahooSymbol: p.yahoo_symbol });
      }
    } catch { /* best-effort – keep original listing */ }
  }
  return candidates;
}

/** Import candidates into inbox (mock = in-memory dedup, real = backend). */
async function importCandidates(candidates) {
  let added = 0, merged = 0, skipped = 0, errors = 0;

  await resolveForeignPrimaries(candidates);

  if (useMock) {
    const inbox = await ensureBlob('inbox');
    // Inbox is a raw capture: always add, never merge on import.
    for (const cand of candidates) {
      inbox.candidates.push(cand);
      added++;
    }
  } else {
    for (const cand of candidates) {
      try {
        const result = await storageClient.appendCandidate(cand);
        if (result.action === 'inserted' || result.action === 'added') added++;
        else if (result.action === 'merged') merged++;
        else skipped++;
      } catch {
        errors++;
      }
    }
    allBlobs.inbox = null;
  }

  if (currentBlobType === 'inbox') await switchBlob('inbox');
  toast(`Import: ${added} neu, ${merged} gemergt${skipped ? `, ${skipped} übersprungen` : ''}`, 'success');
  return { added, merged, skipped, errors };
}

/** Open the Merkliste Schema-A export modal for the export blob. */
async function handleExport() {
  const exp = await ensureBlob('export');
  renderExportModal(exp.candidates, toast);
}

async function init() {
  tidyStorage();   // abgelaufene Zwischenspeicher weg, sonst läuft der Browser-Speicher voll
  // Momentum-Einstieg (Spalte „ME“): Peers aus allen geladenen Buckets, Sektor-Hypothesen aus dem market-Blob.
  setMomentumContext(() => ({
    universe: ['watch', 'archive', 'inbox', 'export'].flatMap((b) => allBlobs[b]?.candidates ?? [])
      .concat(allBlobs.all?.candidates ?? []),
    desk: sectorDesk,
  }));
  initTapGuard();     // Tipp auf ✕ darf nicht auf das darunterliegende Dropdown durchfallen
  initFullscreen();   // Vollbild-Knopf für Matrix-Grafiken, Karten, Treemaps und Bäume
  performance.mark('app:init');
  // Init storage client
  if (!useMock) {
    storageClient = routeAll(loadStorageClient());
    if (!storageClient) useMock = true;
  }

  // Apply theme before anything renders
  applyTheme();

  // Render static shell parts
  renderTopbar();
  renderSubbar();
  renderBotnav();

  // Init components
  candidateList = new CandidateList({
    onSelect: (candidate, target) => {
      candidateDetail.show(candidate);
      if (target?.tab) candidateDetail.setTab(target.tab);
      openDetailSheet();
      if (target?.chart) candidateDetail.openChartFull({ back: target.back });
    },
    onAction: handleAction,
    onBulkAction: handleBulkAction,
    onSelectionChange: () => renderSelectedPill(),
    onAfterRender: () => { updateAlertBadge(); scheduleFilteredLs(); scheduleDyn(); scheduleRegime(); },
    getRule: ruleOfCandidate,
    getPrognose: prognoseOf, getCone: coneOf, getZone: cardZone, getLinks: linkChips, onCardOpen: scheduleRegime,
    loadCardData: useMock ? null : loadCardData,
    cardHistory: cachedLsHistory,
    loadPool: useMock ? null : briefingCandidates,
    loadTitleNews: useMock ? null : (c) => fetchTvNews(c, { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') }),
  });
  setInterval(scheduleDyn, 60e3);   // Spalte „Dyn“ im Takt nachladen (prüft nur, siehe ttlMs)

  candidateDetail = new CandidateDetail(document.getElementById('detail-sheet'), {
    onAction: handleAction,
    onClose: closeDetailSheet,
    // Siblings = the candidates in the current table sort order, for prev/next.
    getSiblings: () => (candidateList ? candidateList.getSorted(candidateList.getFiltered()) : []),
    getChart: (c, o) => candidateList?.cardChartCtx(c, o) ?? null,   // Schema-Chart im Reiter Perf., dieselbe Rechnung wie in der Karte
    chartSwitch: (e) => candidateList?.chartSwitch(e),
    loadHistory: useMock ? null : async (c) => {
      if (cachedLsHistory(c)) return false;
      const auth = { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') };
      return !!(auth.backendUrl && auth.secret && await fetchLsHistory(c, auth));
    },
    getDesk: () => sectorDesk,
    getThemes: () => themeSignal,
    getUniverse: () => ['watch', 'archive', 'inbox', 'export'].flatMap((b) => allBlobs[b]?.candidates ?? []),
  });

  // Apply saved view mode before first data load
  if (uiState.view !== 'standard') {
    candidateList.setViewMode(uiState.view);
  }
  if (uiState.cards) candidateList.setCards(true);

  // Apply saved filters directly (before setData so first render uses them)
  // State filter removed — state pills were removed from filterbar
  uiState.fState = '';
  uiState.fDup = '';   // Dubletten-Filter ist transient (bucket-abhängig, dupMap lädt async)
  candidateList.filters = {
    state:   '',
    sector:  uiState.fSector ?? [],
    mega:    uiState.fMega ?? [],
    color:   uiState.fColor ?? [],
    type:    uiState.fType ?? '',
    capSize: uiState.fCap    ?? [],
    broker:  uiState.fBroker ?? '',
    score:   uiState.fScore  ?? [],
    tr:      uiState.fTr     ?? [],
    alerts:  uiState.fAlerts ?? '',
    lsTrend: uiState.fLsTrend ?? [],
    dup:     '',
    search:  '',
    setup:   [],
    land:    [],
  };

  // Currency display: saved preference + best available EUR/USD rate,
  // then refresh the live rate from TV in the background.
  const fx = resolveFxRate();
  if (fx) candidateList.setFxRate(fx);
  if (uiState.currency !== 'USD') candidateList.setDisplayCurrency(uiState.currency);
  refreshFxRate();

  // Zusatzdaten parallel zum Bucket-Blob anstossen: sind sie vor dem Blob da, hängt
  // switchBlob sie vor der ersten Zeichnung an – eine Zeichnung statt fünf.
  loadMerklisteEntries(true);
  loadLsHistory();
  loadAnalystEvents();
  loadDailyPicks();
  // Gesehen/ungesehen auf allen Geräten gleich (Blob `views`, seit 08.12.2026).
  if (!useMock && storageClient) initViewSync(storageClient, () => candidateList?.renderRowsSoon());

  // Load initial data (also calls renderBotnav + renderFilterbar)
  await switchBlob(currentBlobType);
  performance.mark('app:first-render');
  // Chart-Bibliothek im Leerlauf vorladen (Detail-Sheet, Watch Ranges).
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 1500)))(() => loadCharts());

  updateMockBadge();

  // Merkliste ("Einstand"/Stückzahl) lädt oben parallel zum Blob. LS-Kurse holt die App für jede
  // gefilterte Liste selbst (auch die ★-Startliste), sonst auf Abruf (LS-Kurs-Knopf).
  scheduleFilteredLs();

  // Deep link from an ntfy push (`#c=<id>`): open that candidate's detail
  // sheet on load, and on later hash changes (second push while app is open).
  if (candidateIdFromHash()) openCandidateById(candidateIdFromHash());
  else if (!handleScoreHash() && !handlePeerHash()) handleBriefingHash();
  window.addEventListener('hashchange', () => {
    const id = candidateIdFromHash();
    if (id) openCandidateById(id);
    else if (!handleScoreHash() && !handlePeerHash()) handleBriefingHash();
  });

  // ── Scrim + ESC ──────────────────────────────────────────────────────────────
  document.getElementById('scrim').addEventListener('pointerup', () => {
    if (detailSheetOpen) { candidateDetail.hide(); return; }
    if (bucketSheetOpen) { closeBucketSheet(); return; }
    if (runSheetOpen)    { closeRunSheet(); return; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (detailSheetOpen) { candidateDetail.hide(); return; }
    if (bucketSheetOpen) { closeBucketSheet(); return; }
    if (runSheetOpen)    { closeRunSheet(); return; }
  });

  // ── Topbar buttons ───────────────────────────────────────────────────────────
  // Ganze App neu laden (neue Fassung nach einem Deploy und frische Daten), siehe lib/full-refresh.js.
  document.getElementById('btn-refresh').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('is-busy');
    try {
      await fullRefresh({ settled: () => storageClient?.writesSettled?.() });
    } catch (err) {
      console.warn('[refresh]', err.message);
      btn.disabled = false;
      btn.classList.remove('is-busy');
      toast('Neu laden nicht möglich, keine Verbindung', 'error', 4000);
    }
  });
  const refreshed = refreshNotice();
  if (refreshed) toast(refreshed, 'info', 2500);

  document.getElementById('btn-run').addEventListener('pointerup', openRunSheet);

  document.getElementById('btn-upload').addEventListener('pointerup', () => {
    renderUploadModal({ onImport: importCandidates });
  });

  // Briefing: Marktbriefing aus dem market-Blob (Claude-Tagesauswertung).
  document.getElementById('nav-briefing').addEventListener('pointerup', () => openMarketBriefing());

  // Watch Ranges: 1:1-Kopie des Claude-Artefakts als Modal, gespeist aus dem
  // Watch-Blob (Ranges wie /api/watch-ranges). Schreibt range_override, das
  // Alarm-Flag range_alarm und die wr_-Alerts direkt in den Watch-Blob.
  document.getElementById('btn-ranges').addEventListener('pointerup', () => {
    const canWrite = !useMock && !!storageClient;
    const backendUrl = localStorage.getItem('discovery_backend_url');
    const secret     = localStorage.getItem('discovery_secret');
    const afterWrite = () => { if (currentBlobType === 'watch' || currentBlobType === 'all') { candidateList.renderRows(); updateAlertBadge(); } };
    loadCharts().then(() => openRangesModal({
      getCandidates: async () => { const [w] = await Promise.all([ensureBlob('watch'), loadBars()]); return w?.candidates ?? []; },   // mit Kerzen, sonst lüde das Fenster sie einzeln nach
      getFx: resolveFxRate,
      autoLs: !!uiState.liveCols,            // LS beim Öffnen nur mit Live-Schalter
      persist: canWrite
        ? async (id, patch) => { await storageClient.updateCandidate('watch', id, patch); afterWrite(); }
        : async () => afterWrite(),
      // LS-Kurse in Wellen von 6 (wie die übrigen Bulk-Abrufe), je Titel persistiert.
      refreshLs: canWrite && backendUrl && secret
        ? async (cands, onEach) => {
            for (let i = 0; i < cands.length; i += 6) {
              await Promise.allSettled(cands.slice(i, i + 6).map(async (c) => {
                try {
                  const q = await fetchLsQuote(c, { backendUrl, secret });
                  if (q?.price != null) {
                    c.ls_quote = q;
                    await storageClient.updateCandidate('watch', c.id, { ls_quote: q }).catch(() => {});
                  }
                } finally { onEach(c); }
              }));
            }
            afterWrite();
          }
        : null,
      // Kerzen und EUR-Basis nachladen — derselbe Abruf wie im Detail-Sheet,
      // Ergebnis landet wie dort am Kandidaten im Watch-Blob.
      loader: canWrite && backendUrl && secret ? {
        isUs: (c) => isUsTicker(c),
        canCandles: (c) => !isUsTicker(c) || !!localStorage.getItem('discovery_twelvedata_key'),
        candles: async (c) => {
          const r = await fetchSwingAnalysis(c, { eurUsd: resolveFxRate(), backendUrl, secret });
          if (r?.error) return { ok: false, error: r.error, msg: swingErrorText(r.error) || r.message || r.error };
          c.swing_analysis = r;
          await storageClient.updateCandidate('watch', c.id, { swing_analysis: r }).catch((e) => console.warn('[ranges] Kerzen speichern:', e.message));
          afterWrite();
          return { ok: true };
        },
        eurBasis: async (c) => {
          const r = await fetchEurBasis(c, { backendUrl, secret });
          if (r?.error) return { ok: false, error: r.error, msg: 'Keine EUR-Kurse (LS, Yahoo, Wechselkurs) gefunden' };
          c.eur_basis = r;
          await storageClient.updateCandidate('watch', c.id, { eur_basis: r }).catch((e) => console.warn('[ranges] EUR-Basis speichern:', e.message));
          return { ok: true };
        },
      } : null,
      onOpenCandidate: async (c, ctrl) => {
        if (currentBlobType !== 'watch' && currentBlobType !== 'all') await switchBlob('watch');
        const cand = (allBlobs.watch?.candidates ?? []).find((x) => x.id === c.id) ?? c;
        ctrl.hide();
        returnToMonitor = () => ctrl.show(); returnClose = () => ctrl.close?.();   // beim Schliessen des Sheets zurück ins Modal
        candidateDetail.show(cand);
        openDetailSheet();
      },
    }));
  });

  document.getElementById('btn-screener').addEventListener('pointerup', () => {
    if (useMock) {
      toast('Screener braucht ein Backend – Einstellungen öffnen.', 'error', 4000);
      return;
    }
    renderScreenerModal({
      storageClient,
      backendUrl: localStorage.getItem('discovery_backend_url'),
      secret: localStorage.getItem('discovery_secret'),
      onImport: importCandidates,
      toast,
    });
  });

  document.getElementById('btn-theme').addEventListener('pointerup', toggleTheme);

  document.getElementById('btn-export').addEventListener('pointerup', handleExport);

  // ── Topbar-Suche (ersetzt den Discovery-Titel): filtert den aktiven Bucket
  // über Symbol/Name/ISIN/Sektor/Industrie/Börse/Quellen/Health/Notizen.
  const searchEl = document.getElementById('global-search');
  const searchClear = document.getElementById('global-search-clear');
  const applySearch = () => {
    searchClear.hidden = !searchEl.value;
    candidateList.setSearch(searchEl.value);
  };
  let searchTimer = null;
  searchEl.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applySearch, 150);
  });
  searchEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { searchEl.value = ''; applySearch(); searchEl.blur(); }
  });
  searchClear.addEventListener('pointerup', () => { searchEl.value = ''; applySearch(); searchEl.focus(); });

  // ── Beim Runterscrollen in der Tabelle Topbar+Subbar einklappen (mobil),
  // beim Hochscrollen wieder zeigen. CSS (#app.is-compact) macht das nur
  // ≤767px sichtbar; hier nur die Klasse anhand der Scroll-Richtung togglen.
  //
  // Das Umschalten ändert die Grid-Zeilen und damit die Höhe von #content.
  // Am Seitenende sinkt dadurch die maximale Scrollposition, und der Browser
  // klemmt scrollTop um die Leistenhöhe nach unten. Ungeschützt liest der
  // Handler das als „hochgescrollt", klappt wieder aus, wodurch erneut geklemmt
  // wird — die Leisten springen dann im Frame-Takt. Deshalb setzt jedes
  // Umschalten die Richtungserkennung kurz aus (Referenz läuft mit), bis die
  // Layout-Transition und das Klemmen durch sind.
  const contentEl = document.getElementById('content');
  const appEl = document.getElementById('app');
  const SETTLE_MS = 350;   // > Grid-Transition (--t-fast = 120 ms) + Klemm-Nachlauf
  const DEAD_ZONE = 6;     // Mindestbewegung, damit Mikro-Deltas nichts auslösen
  let lastScrollY = 0, scrollTicking = false, settleUntil = 0;
  // Scrollt die Liste selbst nach (Karte auf/zu), sollen die Kopfleisten stehen bleiben.
  contentEl.addEventListener('discovery:hold', () => { settleUntil = performance.now() + SETTLE_MS; });
  contentEl.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      scrollTicking = false;
      const y = contentEl.scrollTop;
      const now = performance.now();
      // Nachlauf nach eigenem Umschalten: nur die Referenz mitziehen, nicht schalten.
      if (now < settleUntil) { lastScrollY = y; return; }
      // Zielzustand bestimmen und nur bei echter Änderung schreiben — sonst
      // setzt jeder Scroll-Frame das class-Attribut neu, ohne dass sich etwas
      // ändert.
      const isCompact = appEl.classList.contains('is-compact');
      let want = isCompact;
      if (y > lastScrollY + DEAD_ZONE && y > 56) want = true;
      else if (y < lastScrollY - DEAD_ZONE || y <= 8) want = false;
      if (want !== isCompact) {
        appEl.classList.toggle('is-compact', want);
        settleUntil = now + SETTLE_MS;
      }
      lastScrollY = y;
    });
  }, { passive: true });

  document.addEventListener('discovery:glossary', (e) => openGlossary({ columns: glossaryColumns(), id: e.detail?.id }));
  document.getElementById('btn-glossary').addEventListener('click', () => openGlossary({ columns: glossaryColumns() }));
  document.getElementById('btn-settings').addEventListener('pointerup', () => {
    renderSettingsModal(async () => {
      useMock = !isConfigured();
      storageClient = isConfigured() ? routeAll(loadStorageClient()) : null;
      allBlobs = { inbox: null, archive: null, export: null, watch: null, all: null };
      barsDoc = null; barsJob = null;
      invalidateMomentumContext();
      updateMockBadge();
      await switchBlob(currentBlobType);
      toast('Einstellungen gespeichert', 'success');
    });
  });

  // ── Botnav ───────────────────────────────────────────────────────────────────
  document.getElementById('nav-home').addEventListener('pointerup', () => {
    document.getElementById('content').scrollTo({ top: 0, behavior: 'smooth' });
    openAlertModal();
  });

  document.getElementById('nav-bucket').addEventListener('pointerup', openBucketSheet);

  // Markets slot → open the Markets modal (Markt-Dashboard, TV sub-page, indices).
  /* Portfolio (seit 01.12.2026): Portfolio-Ansicht der Merkliste, nur lesen (components/portfolio-modal.js).
     Kurs je Position = frischester LS-Kurs eines passenden Discovery-Titels aus allen Buckets. */
  document.getElementById('nav-portfolio').addEventListener('pointerup', () => openPortfolio());

  document.getElementById('nav-markets').addEventListener('pointerup', () => openMarkets());

  // Monitor slot → dashboard for the active bucket (score movers, perf, signals).
  document.getElementById('nav-monitor').addEventListener('pointerup', () => openMonitor());
  initTail();
}

/** Ausschnitt für Monitor und Märkte › Sektoren/Live: gefilterte Hauptliste, sonst der ganze Bucket (leerer Filter → Bucket).
    `focusOf` (Pfeil im Detail-Sheet): ungefiltert und samt diesem Titel, damit seine Branche sicher im Baum steht. */
function currentScope({ focusOf = null, unfiltered = false } = {}) {
  let universe = allBlobs[currentBlobType]?.candidates ?? [];
  if (focusOf && !universe.some((c) => c.id === focusOf.id)) universe = [focusOf, ...universe];
  const shown = candidateList && !focusOf && !unfiltered ? candidateList.getFiltered() : universe;
  return { universe, candidates: shown.length && shown.length < universe.length ? shown : universe };
}

/** Markets öffnen; `start` {tab, index, src, focusOf} springt direkt in einen Bereich (Briefing, Detail-Sheet, KI-Scores). */
function openMarkets(start = null) {
    const focusOf = start?.focusOf ?? null;
    renderMarketsModal({
      start,
      onFetchIndicators: async () => {
        const backendUrl = localStorage.getItem('discovery_backend_url');
        const secret     = localStorage.getItem('discovery_secret');
        if (useMock || !backendUrl || !secret) return null;
        return fetchMarketIndicators({ backendUrl, secret });
      },
      // Indices-Tab: Branchen-/Länder-Indizes (Liste in lib/tv-indices.js).
      onFetchIndexRows: async (entries) => {
        const backendUrl = localStorage.getItem('discovery_backend_url');
        const secret     = localStorage.getItem('discovery_secret');
        if (useMock || !backendUrl || !secret) return null;
        return fetchIndexRows({ backendUrl, secret, entries });
      },
      // Reiter „News“: TradingView-Headlines zu Nasdaq 100 / DAX / S&P 500 (components/index-news.js).
      onFetchHeadlines: (useMock || !localStorage.getItem('discovery_backend_url') || !localStorage.getItem('discovery_secret'))
        ? null : fetchIndexHeadlines,
      // Reiter „Markt“: Dashboard über den aktiven Bucket; „In Tabelle öffnen“ wählt die
      // Titel in der Liste aus, Titel öffnen das Detail-Sheet und kehren ins Modal zurück.
      candidates: allBlobs[currentBlobType]?.candidates ?? [],
      bucketLabel: ({ inbox: 'Inbox', archive: 'Archiv', export: 'Export', watch: 'Watchlist', all: 'Watch + Archiv' })[currentBlobType] ?? currentBlobType,
      onSelectInList: (ids) => showPinnedInList(ids),
      // Quelle „Markt“ im Reiter Markt: dieselben Scanner-Daten wie Markets (TV), einmal je Sitzung.
      onLoadTvMarket: (useMock || !localStorage.getItem('discovery_backend_url') || !localStorage.getItem('discovery_secret')) ? null
        : () => loadTvMarket({ backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') }),
      getTvMarketCached: tvMarketCached,
      onImportTitles: (items) => openImportCheck({
        items: items.map((x) => ({ symbol: String(x.symbol).toUpperCase(), exchange: normalizeExchange(x.exchange) || '', adapter: 'tv-market', note: `Markt-Treemap · ${x.name}` })),
        peer: null,
      }, 'Markt-Treemap'),
      onOpenDetail: (candidate, ctrl) => {
        ctrl?.hide();
        returnToMonitor = () => ctrl?.show(); returnClose = () => ctrl?.close?.();
        candidateDetail.show(candidate);
        openDetailSheet();
      },
      // Reiter „Sektoren“ (vorher Monitor › Sektor-Map) und „Live“ (vorher Monitor): Ausschnitt wie im Monitor.
      scope: currentScope({ focusOf }),
      sectorOpts: {
        focus: focusOf ? (focusOf.sub_sector ? `${focusOf.sector}\u0001${focusOf.sub_sector}` : focusOf.sector) : null,
        aiStampsOf: () => aiStampsNow,
        loadRankings,
        outlookClient: !useMock ? storageClient : null,
        onImportScores: (text) => { const p = parseScoreHash(text); if (!p) return false; importScores(p); return true; },
        marketAuth: !useMock ? { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') } : null,
        loadKnown: briefingCandidates,         // Best Performer: was liegt schon in Watch, Archiv, Export oder Inbox
        onImportTitles: (items, group) => openImportCheck({
          items: items.map((x) => ({ symbol: String(x.symbol).toUpperCase(), exchange: x.exchange, adapter: 'tv-sector-best', note: `Best Performer ${group} · ${x.name}` })),
          peer: null,
        }, `Best Performer · ${group}`),
        onOpenHit: (hit, ctrl) => openBriefingHit(hit, ctrl),
      },
      liveOpts: { onRefreshLs: (ids, opts) => refreshLsFor(ids, opts), liveOn: () => !!uiState.liveCols },   // Ticker/erste Runde nur mit Live-Schalter
    });
}

/** Monitor öffnen (Slot unten oder Sprung aus dem Briefing, `tab` auch mit Unteransicht: „scout:week“, „rankings:picks“). */
function openMonitor({ tab = 'dynamics', map = null, unfiltered = false } = {}) {
    const { universe, candidates } = currentScope({ unfiltered });
    renderDashboardModal({
      aiStampsOf: () => aiStampsNow,
      candidates,
      universe,
      tab,
      map,
      bucket: currentBlobType,
      loadRankings,
      loadScout: async () => (useMock ? null : storageClient.readBlob('scout')),
      onScoutAdd: openScoutImport,
      onShowHits: (hits, ctrl, label, o) => showBriefingHitsInList(hits, ctrl, label, o),
      loadTitleNews: useMock ? null : (c) => fetchTvNews(c, { backendUrl: localStorage.getItem('discovery_backend_url'), secret: localStorage.getItem('discovery_secret') }),
      loadPool: briefingCandidates,          // Reiter Umbrüche: Watch, Archiv und Inbox zusammen
      loadSetups: useMock ? null : ruleSetups,
      getDesk: () => sectorDesk,
      ruleOf: ruleOfCandidate,
      loadRegime: () => (useMock ? Promise.resolve(false) : loadMarketRegime(regimeAuth())),
      onOpenHit: (hit, ctrl) => openBriefingHit(hit, ctrl),
      onSetRotationMode: (mode) => setRotationMode(mode),
      onRotateNow: () => rotateNow(),
      onRotated: (r) => { toast(r.mode === 'live' ? 'Rotation fertig, Listen werden neu geladen' : 'Probelauf fertig', 'success'); if (r.mode === 'live') reloadBuckets(); },
      loadTrash: async () => (useMock ? [] : ((await storageClient.readBlob('trash'))?.candidates ?? []).sort((a, b) => String(b._trash?.at).localeCompare(String(a._trash?.at)))),
      onRestoreTrash: (id) => restoreTrash(id),
      loadGrave: async () => (useMock ? [] : graveList(await storageClient.readBlob('graveyard'))),
      onRestoreGrave: (key) => restoreGrave(key),
      // Gruppen-Auswahl im Monitor: Titel auswählen, „nur Auswahl“ an → Bulk-Leiste.
      onSelectInList: (ids) => showPinnedInList(ids),
      onOpenDetail: (candidate, ctrl) => {
        ctrl?.hide();                        // keep the dashboard mounted, just hidden
        returnToMonitor = () => ctrl?.show(); returnClose = () => ctrl?.close?.(); // restored when the detail sheet closes
        candidateDetail.show(candidate);
        openDetailSheet();
      },
    });
}

/**
 * Rückweg der KI-Scores aus dem Sektor-Outlook (`#sscore=…`, lib/sector-outlook.js): je Zeitraum ein Lauf mit den
 * Scores je Code (aufgelöst wird beim Anzeigen gegen den Baum aus eigenen Titeln und Marktdaten). Für die spätere
 * Prüfung ohne ETF merkt sich der Lauf die Schlusskurse der eigenen Titel in den bewerteten Gruppen. Dann Märkte › Sektoren.
 */
function handleScoreHash() {
  const p = parseScoreHash(location.hash);
  if (!p) return false;
  history.replaceState(null, '', location.pathname + location.search);
  importScores(p);
  return true;
}

/**
 * KI-Scores speichern und Märkte › Sektoren öffnen. Gespeichert wird immer (Codes werden erst beim Anzeigen gegen den Baum
 * aufgelöst) – auch wenn dieser Browser die Sektoren gerade nicht kennt, etwa ohne Backend oder ohne Marktdaten.
 * Aufrufer: Deep Link `#sscore=…` und das Feld „Antwort einfügen“ in der Sektor-Map.
 */
async function importScores(p) {
  try {
    const codes = new Set(p.sets.flatMap((x) => Object.keys(x.codes)));
    // Schlusskurse der eigenen Titel (Ersatz-Prüfung ohne ETF): nur aus dem, was schnell da ist – höchstens 4 s warten.
    const closes = {};
    try {
      const blobs = await Promise.race([
        Promise.all(['watch', 'archive', 'export', 'inbox'].map((b) => ensureBlob(b).catch(() => null))),
        new Promise((r) => setTimeout(() => r([]), 4000)),
      ]);
      const seen = new Set(); const all = [];
      for (const c of blobs.flatMap((b) => b?.candidates ?? [])) {
        const k = `${normalizeExchange(c.exchange)}:${String(c.symbol ?? '').toUpperCase()}`;
        if (!seen.has(k)) { seen.add(k); all.push(c); }
      }
      for (const node of buildSectorTree(all, { market: cachedSectorMarket() })) {
        for (const n of [node, ...node.subs]) {
          if (!codes.has(sectorCode(n.key))) continue;
          for (const c of n.items) { const v = Number(c.tv_data?.close); if (v > 0) closes[c.id] = +v.toPrecision(6); }
        }
      }
    } catch { /* ohne Schlusskurse weiter */ }
    const date = p.date ?? new Date().toISOString().slice(0, 10);
    const stamp = Date.now().toString(36);
    const res = await addRun(p.sets.map((x) => ({ id: `${date}-${p.scope}-${x.horizon}-${stamp}`, at: new Date().toISOString(), date,
      horizon: x.horizon, scope: p.scope, codes: x.codes, closes })), !useMock ? storageClient : null);
    const where = [res.local ? 'Gerät ✓' : 'Gerät ✗ (Speicher voll – gilt nur bis zum Neuladen)',
      useMock ? 'Server – (kein Backend verbunden)' : res.remote ? 'Server ✓' : 'Server ✗'].join(' · ');
    toast(`KI-Scores übernommen: ${codes.size} ${codes.size === 1 ? 'Eintrag' : 'Einträge'} (${p.sets.map((x) => x.horizon).join(' + ')}) · ${where}`,
      res.local || res.remote ? 'success' : 'error', 6000);
    // Offenes Märkte-Modal im Reiter Sektoren neu zeichnen, sonst öffnen.
    if (document.getElementById('markets-modal-overlay')) window.dispatchEvent(new CustomEvent('discovery:sector-outlook', { detail: res.runs }));
    else openMarkets({ tab: 'sectors' });
    return res;
  } catch (err) { toast(`KI-Scores: ${err.message}`, 'error', 6000); return null; }
}

function initTail() {
  // ── First run hint ───────────────────────────────────────────────────────────
  if (!isConfigured()) {
    toast('Willkommen! Läuft im Mock-Modus. Einstellungen für echtes Backend.', 'info', 5000);
  }
}

document.addEventListener('DOMContentLoaded', init);
