/**
 * Monitor-Bericht: täglicher Überblick über Watchlist + Archiv (nur Einzelaktien,
 * ETFs fliegen raus) — als JSON für die KI-Auswertung und als lesbare
 * Kurzfassung (Google Doc). Logik in report.mjs, hier nur Ein-/Ausgabe.
 *
 * Aufruf (GitHub Action monitor-report.yml):
 *   node tools/monitor-report/run.mjs
 *   DRY_RUN=1 node tools/monitor-report/run.mjs   → schreibt nur monitor-report.html
 *                                                   und monitor-report.json, kein Upload
 *
 * Ablauf:
 *   1. watch + archive lesen, nach Symbol+Börse dedupliziert (Watch gewinnt),
 *      ETFs entfernt.
 *   2. TV-Daten für alle Titel frisch holen (fetchTVEnrichment, wie die App).
 *      Die Kandidaten-Blobs werden NICHT beschrieben.
 *   3. Vortagszustand (Score-Tagesreihe je Titel) aus dem monitor-Blob einsetzen,
 *      damit Deltas, MACD-Wechsel und SMA-Kreuzungen funktionieren.
 *   4. Analysten: Konsens aller Titel gegen den Vortag; Rating-Meldungen für
 *      Augen-Titel und Tages-Movers (Blob `analyst`, Block `analyst` im Bericht).
 *   5. Nach Drive (Ordner MONITOR_FOLDER_ID):
 *        „Discovery Monitor"        Google Doc, in place überschrieben (Link bleibt)
 *        „Discovery Monitor.json"   kompakte Tagesfassung für die KI-Auswertung
 *        „Discovery Monitor – vollständig.json"  alle Titel (beide in place überschrieben)
 *        „Discovery Monitor – Prompt.md"  Auswertungsprompt (aus PROMPT.md)
 *        Monitor Archiv/„Monitor JJJJ-MM-TT" + „Monitor JJJJ-MM-TT.json" (vollständig)
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET,
 *      GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN,
 *      MONITOR_FOLDER_ID (Drive-Zielordner), optional MONITOR_NAME
 */

import { customThemes } from '../../ui/lib/news-themes.js';
import { loadNewsThemeCheck } from '../market-bullets/weekly.mjs';
import { google } from 'googleapis';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { fetchTVEnrichment, fetchFxRate } from '../../ui/lib/tv-enrichment.js';
import { buildRankings, PICK_WEIGHTS } from './rankings.mjs';
import { updateOutcomes, reviewPicks, nextMethod } from '../../ui/lib/daily-picks.js';
import { fetchMerklisteEntries, applyMerklisteEntries } from '../../ui/lib/merkliste-import.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { isEtf } from '../../ui/lib/instrument-type.js';
import { INDEX_GROUPS, fetchIndexRows } from '../../ui/lib/tv-indices.js';
import { fetchTvNews } from '../../ui/lib/tv-news.js';
import {
  eventsFromNews, mergeEvents, consensusOf, rollConsensus, buildAnalystBlock, tally,
} from '../../ui/lib/analyst-events.js';
import { buildReport, buildIndices, renderHtml, slimReport, stockRef, tradingDay } from './report.mjs';
import { normalizeState, mergeSnapshots, stateSeries, SNAP_LABEL } from './snapshots.mjs';
import { buildScoutPool } from '../ai-scout/lib.mjs';
import { buildFocus, fetchApeWisdom, buildSocial } from '../ai-scout/social.mjs';
import { currentDesk, thesisTriggers, capState, deskOf } from '../../ui/lib/sector-desk.js';
import { momentumEntry, setMomentumContext, ME } from '../../ui/lib/momentum-entry.js';
import { nyseTradingDaysBetween } from '../../ui/lib/market-calendar.js';
import { journalEntry, journalAdd, journalMeasure, journalSummary, sjKey } from '../../ui/lib/signal-journal.js';
import { loadMarketRegime, marketRegime } from '../../ui/lib/market-regime.js';
import { tradeRule } from '../../ui/lib/trade-rules.js';
import { regionOf } from '../../ui/lib/score-neu.js';
import { ET, etKey, stagesOf, earlyGroups, earlySummary } from '../../ui/lib/early-turn.js';
import { sectorStats, hypoReview } from './sector-stats.mjs';
import { themeCheck } from '../theme-signal/lib.mjs';
import { loadSectorMarket } from './sector-market.mjs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { collectSec } from './sec.mjs';

/* Leitindizes, Zins, Rohstoffe, Währung – Einträge im Format von INDEX_GROUPS,
   damit fetchIndexRows die Ticker-Auflösung übernimmt (mehrere Kandidaten je
   Index, der erste mit Daten gewinnt). */
const BENCHMARKS = [
  { code: 'SPX',    label: 'S&P 500',        tickers: ['SP:SPX'] },
  { code: 'IXIC',   label: 'Nasdaq Comp.',   tickers: ['NASDAQ:IXIC'] },
  { code: 'NDX',    label: 'Nasdaq 100',     tickers: ['NASDAQ:NDX'] },
  { code: 'DJI',    label: 'Dow Jones',      tickers: ['DJ:DJI', 'TVC:DJI'] },
  { code: 'RUT',    label: 'Russell 2000',   tickers: ['TVC:RUT', 'RUSSELL:RUT'] },
  { code: 'SOX',    label: 'Halbleiter (SOX)', tickers: ['TVC:SOX', 'NASDAQ:SOX'] },
  { code: 'DAX',    label: 'DAX',            tickers: ['XETR:DAX'] },
  { code: 'SX5E',   label: 'Euro Stoxx 50',  tickers: ['TVC:SX5E', 'STOXX:SX5E'] },
  { code: 'N225',   label: 'Nikkei 225',     tickers: ['TVC:NI225'] },
  { code: 'HSI',    label: 'Hang Seng',      tickers: ['HSI:HSI', 'TVC:HSI'] },
  { code: 'KOSPI',  label: 'KOSPI',          tickers: ['KRX:KOSPI', 'TVC:KOSPI', 'INDEX:KOSPI'] },
  { code: 'VIX',    label: 'VIX',            tickers: ['TVC:VIX', 'CBOE:VIX'] },
  { code: 'US10Y',  label: 'US-Rendite 10J', tickers: ['TVC:US10Y'], yield: true },
  { code: 'BRENT',  label: 'Brent',          tickers: ['TVC:UKOIL', 'ICEEUR:BRN1!', 'NYMEX:BZ1!', 'FX:UKOIL'] },
  { code: 'WTI',    label: 'WTI',            tickers: ['TVC:USOIL', 'NYMEX:CL1!'] },
  { code: 'GOLD',   label: 'Gold',           tickers: ['TVC:GOLD'] },
  { code: 'EURUSD', label: 'EUR/USD',        tickers: ['FX_IDC:EURUSD', 'FX:EURUSD'] },
  { code: 'BTC',    label: 'Bitcoin',        tickers: ['BITSTAMP:BTCUSD', 'COINBASE:BTCUSD'] },
];

async function fetchIndices(auth) {
  try {
    const branchen = INDEX_GROUPS.find((g) => g.key === 'branchen')?.entries ?? [];
    const rows = await fetchIndexRows({ ...auth, entries: [...BENCHMARKS, ...branchen] });
    const bench = rows.slice(0, BENCHMARKS.length).map((r) => (r.yield && r.value != null && r.change != null
      ? { ...r, chg_abs: r.value - r.value / (1 + r.change / 100) } : r));
    const missing = rows.filter((r) => !r.ok).map((r) => r.code);
    console.log(`Indizes: ${rows.filter((r) => r.ok).length}/${rows.length}${missing.length ? ` · ohne Daten: ${missing.join(', ')}` : ''}`);
    return buildIndices(bench, rows.slice(BENCHMARKS.length));
  } catch (e) {
    console.warn(`Indizes nicht abrufbar (${e.message}) – Bericht ohne Indizes.`);
    return null;
  }
}

const DRY_RUN = process.env.DRY_RUN === '1';
const NAME = process.env.MONITOR_NAME || 'Discovery Monitor';
const ARCHIVE_FOLDER = 'Monitor Archiv';
const DOC = 'application/vnd.google-apps.document';
const FOLDER = 'application/vnd.google-apps.folder';
const JSON_MIME = 'application/json';
const MD_MIME = 'text/markdown';

const env = (k, fallback) => {
  const v = process.env[k] ?? fallback;
  if (v == null || v === '') throw new Error(`Env ${k} fehlt`);
  return v;
};

/* alerts.js liest den EUR/USD-Kurs aus localStorage — in Node ein Ersatz im Speicher. */
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

/* ── Backend ──────────────────────────────────────────────────────────────── */

async function storage(auth, body) {
  const res = await fetchRetry(`${auth.backendUrl}/api/storage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret },
    body: JSON.stringify(body),
  }, { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type ?? ''}` });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type ?? ''}: ${j?.error ?? res.status}`);
  return j.data;
}

const keyOf = (c) => `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange || ''}`;

/* Watch + Archiv, dedupliziert (Watch gewinnt). `_bucket` markiert die Herkunft. */
function mergeBuckets(watch, archive) {
  const seen = new Set(), out = [];
  for (const [bucket, list] of [['watch', watch], ['archive', archive]]) {
    for (const c of list) {
      const k = keyOf(c);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ ...c, _bucket: bucket });
    }
  }
  return out;
}

/* ── Google Drive ─────────────────────────────────────────────────────────── */

function drive() {
  const auth = new google.auth.OAuth2(env('GOOGLE_CLIENT_ID'), env('GOOGLE_CLIENT_SECRET'));
  auth.setCredentials({ refresh_token: env('GOOGLE_REFRESH_TOKEN') });
  return google.drive({ version: 'v3', auth });
}

const qName = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const ALL = { supportsAllDrives: true, includeItemsFromAllDrives: true };

async function findOne(d, parent, name, mimeType) {
  const q = `name = '${qName(name)}' and '${parent}' in parents and mimeType = '${mimeType}' and trashed = false`;
  const r = await d.files.list({ q, fields: 'files(id,webViewLink)', pageSize: 1, ...ALL });
  return r.data.files?.[0] ?? null;
}

async function ensureFolder(d, parent, name) {
  const f = await findOne(d, parent, name, FOLDER);
  if (f) return f.id;
  const r = await d.files.create({ requestBody: { name, parents: [parent], mimeType: FOLDER }, fields: 'id', supportsAllDrives: true });
  return r.data.id;
}

/* HTML → Google Doc; ein vorhandenes Doc gleichen Namens wird in place ersetzt (Link bleibt). */
async function upsertDoc(d, parent, name, html) {
  const media = () => ({ mimeType: 'text/html', body: Readable.from(Buffer.from(html, 'utf8')) });
  const ex = await findOne(d, parent, name, DOC);
  if (ex) {
    const r = await d.files.update({ fileId: ex.id, media: media(), fields: 'id,webViewLink', supportsAllDrives: true });
    return r.data;
  }
  const r = await d.files.create({ requestBody: { name, parents: [parent], mimeType: DOC }, media: media(), fields: 'id,webViewLink', supportsAllDrives: true });
  return r.data;
}

/* Datei ohne Umwandlung (JSON, Markdown); vorhandene gleichen Namens in place ersetzen. */
async function upsertFile(d, parent, name, mimeType, text) {
  const media = () => ({ mimeType, body: Readable.from(Buffer.from(text, 'utf8')) });
  const ex = await findOne(d, parent, name, mimeType);
  if (ex) {
    const r = await d.files.update({ fileId: ex.id, media: media(), fields: 'id,webViewLink', supportsAllDrives: true });
    return r.data;
  }
  const r = await d.files.create({ requestBody: { name, parents: [parent], mimeType }, media: media(), fields: 'id,webViewLink', supportsAllDrives: true });
  return r.data;
}

/* ── Main ─────────────────────────────────────────────────────────────────── */

async function main() {
  const auth = { backendUrl: env('DISCOVERY_BACKEND_URL').replace(/\/$/, ''), secret: env('DISCOVERY_SECRET') };

  const [watch, archive, lsHist] = await Promise.all([
    storage(auth, { op: 'read', blob_type: 'watch' }),
    storage(auth, { op: 'read', blob_type: 'archive' }),
    storage(auth, { op: 'read_ls_history' }).catch(() => null),
  ]);
  let state = { snapshots: {} };
  try { state = (await storage(auth, { op: 'read', blob_type: 'monitor' })) ?? state; }
  catch (e) { console.warn(`monitor-Blob nicht lesbar (${e.message}) – Bericht ohne Vortagswerte.`); }
  // Vortag nach Handelstag, nicht nach UTC-Datum (tools/monitor-report/snapshots.mjs).
  const prevSnaps = normalizeState(state);
  const runDay = tradingDay(new Date());

  const merged = mergeBuckets(watch?.candidates ?? [], archive?.candidates ?? []);
  const cands = merged.filter((c) => !isEtf(c)).map((c) => ({
    ...c,
    ls_history: lsHist?.history?.[c.id]?.snapshots ?? c.ls_history ?? null,
    tv_data: c.tv_data ? { ...c.tv_data, snapshot: mergeSnapshots(prevSnaps[c.id], c.tv_data.snapshot, runDay) } : null,
  }));
  console.log(`Titel: ${cands.length} Aktien (Watch ${watch?.candidates?.length ?? 0}, Archiv ${archive?.candidates?.length ?? 0}; ${merged.length - cands.length} ETFs entfernt)`);

  const fx = await fetchFxRate(auth).catch(() => null);
  if (fx) localStorage.setItem('discovery_fx_eurusd_live', String(fx));

  const updates = await fetchTVEnrichment(cands, { ...auth, onProgress: (m) => console.log(m) });
  console.log(`TV-Daten: ${updates.size}/${cands.length}`);
  // Kein Bericht aus kaputten Daten – sonst überschreibt ein TV-/Proxy-Ausfall den letzten guten.
  if (updates.size < cands.length * 0.5) {
    console.error('Weniger als die Hälfte der Titel mit TV-Daten – Bericht und Vortagszustand bleiben unverändert.');
    process.exit(1);
  }

  const stale = [];
  const fresh = cands.map((c) => {
    const u = updates.get(c.id);
    if (!u) { stale.push(c); return c; }
    return { ...c, ...u, _bucket: c._bucket, ls_history: c.ls_history, tv_data: u.tv_data };
  }).filter((c) => !isEtf(c));                       // TV kennt den Typ genauer als die Namensheuristik

  const indices = await fetchIndices(auth);
  await publish(fresh, stale.filter((c) => fresh.includes(c)), indices, async (snapshots, urls, extra = {}) => {
    await storage(auth, { op: 'write', blob_type: 'monitor', blob: { schema_version: 'discovery-monitor-1.0', snapshot_label: SNAP_LABEL, report_day: urls.day, doc_url: urls.doc, json_url: urls.json, snapshots,
      journal: extra.journal ?? state.journal ?? [],
      ...(extra.early ?? state.early ? { early: extra.early ?? state.early } : {}),   // Journal „Frühe Drehung“
      ...(state.themes ? { themes: state.themes } : {}) } });   // Themen-Signal (Wochenlauf) unverändert durchreichen
  }, auth, state.journal ?? [], state.themes ?? null, state.early ?? null);
}

const NET_BATCH = 6;
const FIRST_RUN_WINDOW_MS = 36 * 3600e3;

/* Augen-Titel und Tages-Movers: mehr braucht das Briefing nicht, und jeder Titel
   kostet eine Proxy-Runde. Der Konsens kommt ohnehin für alle aus dem Bulk-Abruf. */
function newsTargets(report, fresh) {
  const moved = new Set([...report.movers_1d.top, ...report.movers_1d.flop].map((x) => x.symbol));
  for (const s of report.stocks) if (Math.abs(s.chg_1d ?? 0) >= report.breadth.big_move_threshold_pct) moved.add(s.symbol);
  return fresh.filter((c) => (c._bucket === 'watch' && c.watch_flag) || moved.has(c.symbol));
}

/* Ergänzt den Bericht um `analyst` und liefert den neuen Blob-Stand. Ein Fehler hier
   darf den Bericht nie aufhalten: er erscheint dann mit available:false. */
async function collectAnalyst(report, fresh, auth, now = new Date()) {
  let stored;
  try { stored = (await storage(auth, { op: 'read', blob_type: 'analyst' })) ?? {}; }
  catch (e) {
    console.warn(`analyst-Blob nicht lesbar (${e.message}) – Bericht ohne Analysten.`);
    report.analyst = { available: false, reason: 'Blob nicht lesbar' };
    return null;
  }
  // Zweiter Lauf am selben Handelstag: gleiches Fenster, sonst wären die Meldungen weg.
  // Eigenes Feld statt updated_at: ein leerer Blob trägt dort den Lesezeitpunkt.
  const since = (stored.day === report.trading_day ? stored.since : stored.run_at)
    ?? new Date(now.getTime() - FIRST_RUN_WINDOW_MS).toISOString();

  const events = { ...(stored.events ?? {}) };
  const targets = newsTargets(report, fresh);
  let failed = 0;
  for (let i = 0; i < targets.length; i += NET_BATCH) {
    await Promise.all(targets.slice(i, i + NET_BATCH).map(async (c) => {
      try {
        const news = await fetchTvNews(c, auth, { force: true });
        events[keyOf(c)] = mergeEvents(events[keyOf(c)], eventsFromNews(news.items), now);
      } catch (e) {
        failed++;
        console.warn(`TV-News ${c.symbol}: ${e.message}`);
      }
    }));
  }
  console.log(`Analysten: ${targets.length - failed}/${targets.length} Titel abgerufen`);

  const consensus = {};
  for (const c of fresh) {
    const k = keyOf(c);
    const rolled = rollConsensus(stored.consensus?.[k], consensusOf(c.tv_data, report.trading_day));
    if (rolled) consensus[k] = rolled;
  }
  report.analyst = buildAnalystBlock(fresh.map((c) => ({
    ref: stockRef(c),
    chg_1d: c.tv_data?.change_1d ?? null,
    earnings: c.tv_data?.earnings_last_date ?? null,
    events: events[keyOf(c)],
    consensus: consensus[keyOf(c)],
  })), { since, scanned: targets.length, failed, now });
  const setupOf = new Map(fresh.map((c) => [`${c.symbol}|${c.exchange ?? null}`, events[keyOf(c)]]));
  for (const s of report.watch_setups) s.analyst = tally(setupOf.get(`${s.symbol}|${s.exchange}`), now);
  return {
    schema_version: 'discovery-analyst-1.0', day: report.trading_day, since,
    run_at: now.toISOString(), events, consensus,
  };
}

/* Bericht bauen und ausliefern. `saveState` schreibt den Vortagszustand erst nach erfolgreichem Upload. */
async function publish(fresh, stale, indices, saveState, auth, prevJournal = [], themes = null, prevEarly = null) {
  const report = buildReport(fresh, stale, new Date(), indices);
  const timing = report.price_timing;
  const day = report.trading_day;
  if (!timing.ok) {
    console.warn(`Kurse nicht sauber vom ${day}: US ${timing.us}, Europa ${timing.eu}.`);
    // Einen sauberen Bericht desselben Tages nie durch einen schlechteren ersetzen.
    if (!DRY_RUN && await cleanReportExists(day)) {
      console.log(`Für ${day} liegt schon ein sauberer Bericht vor – nichts geschrieben.`);
      return null;
    }
  }
  let analystState = null;
  try { analystState = await collectAnalyst(report, fresh, auth); }
  catch (e) {
    console.warn(`Analysten nicht abrufbar (${e.message}) – Bericht ohne Analysten.`);
    report.analyst = { available: false, reason: e.message };
  }
  // Depot-Stand lebt nur in der Merkliste. Ohne ihn werden keine Abgabe-Vorschläge gemacht.
  let depotChecked = false;
  try {
    applyMerklisteEntries(fresh, await fetchMerklisteEntries(auth));
    depotChecked = true;
  } catch (e) { console.warn(`Merkliste nicht lesbar (${e.message}) – Rotation ohne Abgabe-Vorschläge.`); }
  // SEC-Pflichtmeldungen (8-K/6-K) der US-Titel aus Watchlist und Depot. Nach der Merkliste,
  // damit ★-Titel dabei sind. Ein Fehler kostet nur den Block.
  let secByKey = null;
  try {
    const sec = await collectSec(fresh, report.trading_day);
    report.sec_filings = sec.block;
    secByKey = sec.byKey;
  } catch (e) {
    console.warn(`SEC-Meldungen nicht abrufbar (${e.message}) – Bericht ohne Pflichtmeldungen.`);
    report.sec_filings = { available: false, reason: e.message };
  }
  if (analystState && secByKey) analystState.sec = { day: report.trading_day, at: new Date().toISOString(), by_key: secByKey };
  const full = JSON.stringify({ ...report, variant: 'full' });
  const inbox = await storage(auth, { op: 'read', blob_type: 'inbox' }).catch(() => null);
  // Tagessieger nur mit echten Schlusskursen messen; sonst misst der nächste saubere Lauf.
  const picks = await dailyPicksCheck(fresh, report.trading_day, auth, { measure: timing.ok });
  // AP6 · Signal-Journal (Ampel + Momentum-Einstieg), nur mit sauberen Schlusskursen. Fehler kosten nur die Messung.
  let sj = null;
  if (timing.ok) {
    try { sj = await signalJournal(fresh, report, prevJournal, auth); }
    catch (e) { console.warn(`Signal-Journal nicht gerechnet (${e.message}).`); }
  }
  // Frühe Drehung (seit 30.12.2026): Stufen fortschreiben und messen, ebenfalls nur mit sauberen Schlusskursen.
  let early = null;
  if (timing.ok) {
    try { early = await earlyJournal(fresh, day, prevEarly, auth); }
    catch (e) { console.warn(`Frühe Drehung nicht gerechnet (${e.message}).`); }
  }
  const rkObj = buildRankings(fresh, { tradingDay: report.trading_day, stale, depotChecked,
    pickWeights: picks.method.weights, pickMethodVersion: picks.method.version });
  rkObj.daily_picks.review = picks.review;
  rkObj.daily_picks.method = { version: picks.method.version, updated_day: picks.method.updated_day ?? null, last_changes: picks.method.last_changes ?? [] };
  // Für den Scout: alles, was schon im Workspace liegt, gilt nicht als neu.
  const knownSymbols = [...new Set([...fresh, ...(inbox?.candidates ?? [])].map((c) => c.symbol))].sort();
  // Technische Vorauswahl für den KI-Wochen-Scout (Weg A). Fehler kosten nur den Pool, nicht den Bericht.
  let scoutPool = null;
  try {
    scoutPool = await buildScoutPool(new Set(knownSymbols), auth);
    console.log(`Scout-Pool: ${scoutPool.n} Titel${scoutPool.failed.length ? ` (fehlgeschlagen: ${scoutPool.failed.join(', ')})` : ''}`);
  } catch (e) { console.warn(`Scout-Pool nicht gebaut (${e.message})`); scoutPool = { available: false, reason: e.message }; }
  // Gretas Scout: ★-Depottitel und Augen-Titel zuerst, dazu Reddit-Erwähnungen (ApeWisdom). Fehler kosten nur den Block.
  let focus = [];
  let social = null;
  try { focus = buildFocus(fresh, report.stocks); }
  catch (e) { console.warn(`Fokus-Titel nicht gebaut (${e.message})`); }
  try {
    social = buildSocial(focus, await fetchApeWisdom(), new Set(knownSymbols));
    console.log(`Social: ${social.n_tickers} Reddit-Ticker, ${social.focus.filter((x) => x.match === 'ok').length} von ${focus.length} Fokus-Titeln erwähnt`);
  } catch (e) { console.warn(`Social nicht abrufbar (${e.message})`); social = { available: false, reason: e.message }; }
  let sectorDesk = null;                            // ein Fehler hier hält den Bericht nie auf
  try {
    // Seit 20.12.2026 (Jonas): Marktdaten aller Sektoren (14 Märkte) und Branchen-ETFs, nicht nur die eigenen Titel.
    let market = null;
    try { market = await loadSectorMarket(auth); console.log(`Sektor-Markt: ${market.markets} Märkte, ${Object.keys(market.market).length} Gruppen, ${Object.keys(market.etf).length} ETFs`); }
    catch (e) { console.warn(`Sektor-Marktdaten nicht abrufbar (${e.message})`); }
    const desk = currentDesk(picks.briefings);
    const stats = sectorStats(fresh, market);
    const review = hypoReview(desk.hypo, stats, market, desk.trend);
    // Thesen v2 (21.12.2026): auffällige Sub-Sektoren ohne These und Stand der Deckel für Gretas Routine.
    const triggers = market ? thesisTriggers(stats, desk.hypo) : [];
    const caps = capState(picks.briefings, null, report.trading_day);
    // Prüfliste aus dem Themen-Signal (23.12.2026): schwacher Kurs, starkes Geschäft – Kandidaten für Gretas Thesen.
    const theme_check = themeCheck(themes, desk.hypo, report.trading_day);
    sectorDesk = { ...desk, stats, review, triggers, caps, theme_check, market_at: market?.at ?? null };
    if (theme_check) console.log(`Themen-Prüfliste vom ${theme_check.day}: ${theme_check.items.length} Themen${theme_check.stale ? ' (veraltet)' : ''}`);
    console.log(`Thesen: ${review.filter((x) => x.health === 'widerlegt').length} widerlegt, ${review.filter((x) => x.health === 'schwächer').length} schwächer · ${triggers.length} Auslöser · Sub-Thesen ${caps.active_sub}/${caps.caps.activeSub}, neu diese Woche ${caps.new_week}/${caps.caps.newPerWeek}`);
  }
  catch (e) { console.warn(`Sektor-Kennzahlen nicht gebaut (${e.message})`); sectorDesk = { available: false, reason: e.message }; }
  // Prüfliste für Gretas Schlagzeilen-Themen (28.12.2026): neue Häufungen der letzten 7 Tage, Treffer der gepflegten Liste. Direkt bei TradingView, ohne Proxy.
  let newsThemeCheck = null;
  try { newsThemeCheck = await loadNewsThemeCheck(customThemes(picks.briefings)); console.log(`Schlagzeilen-Themen: ${newsThemeCheck.n} Meldungen, ${newsThemeCheck.candidates.length} Kandidaten`); }
  catch (e) { console.warn(`Schlagzeilen-Themen nicht gebaut (${e.message})`); }
  const rankings = JSON.stringify({ ...rkObj, known_symbols: knownSymbols, scout_pool: scoutPool,
    focus: { depot_checked: depotChecked, n_star: focus.filter((f) => f.star).length, n_eye: focus.filter((f) => f.eye).length, items: focus },
    social,
    sector_desk: sectorDesk, news_theme_check: newsThemeCheck });   // Viktor (Trend) und Greta (Hypothesen)
  const json = JSON.stringify(slimReport(report));   // Tagesfassung – spart Tokens bei der KI-Auswertung
  const jsonName = `${NAME}.json`;
  const fullName = `${NAME} – vollständig.json`;
  const html = renderHtml(report, { jsonName });

  if (DRY_RUN) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile('monitor-report.html', html);
    await writeFile('monitor-report.json', json);
    await writeFile('monitor-report.full.json', full);
    await writeFile('monitor-report.rankings.json', rankings);
    console.log(`DRY_RUN: monitor-report.html + .json geschrieben (${report.stocks.length} Aktien), kein Upload, kein Blob.`);
    return report;
  }

  const d = drive();
  const folder = env('MONITOR_FOLDER_ID');
  const doc = await upsertDoc(d, folder, NAME, html);
  console.log(`✓ ${NAME}: ${doc.webViewLink}`);
  const js = await upsertFile(d, folder, jsonName, JSON_MIME, json);
  console.log(`✓ ${jsonName} (${Math.round(json.length / 1024)} KB): ${js.webViewLink}`);
  const fj = await upsertFile(d, folder, fullName, JSON_MIME, full);
  console.log(`✓ ${fullName} (${Math.round(full.length / 1024)} KB): ${fj.webViewLink}`);
  const rk = await upsertFile(d, folder, 'Discovery Rankings.json', JSON_MIME, rankings);
  console.log(`✓ Discovery Rankings.json (${Math.round(rankings.length / 1024)} KB): ${rk.webViewLink}`);
  const prompt = await readFile(new URL('./PROMPT.md', import.meta.url), 'utf8').catch(() => null);
  if (prompt) {
    const p = await upsertFile(d, folder, `${NAME} – Prompt.md`, MD_MIME, prompt);
    console.log(`✓ Prompt: ${p.webViewLink}`);
  }
  const archive = await ensureFolder(d, folder, ARCHIVE_FOLDER);
  await upsertDoc(d, archive, `Monitor ${day}`, html);
  await upsertFile(d, archive, `Monitor ${day}.json`, JSON_MIME, full);
  console.log(`✓ Archiv: Monitor ${day} (Doc + JSON)`);

  // Nur aktuelle Titel → Blob bleibt klein.
  const snapshots = {};
  for (const c of fresh) { const s = stateSeries(c.tv_data?.snapshot, day); if (s) snapshots[c.id] = s; }
  await saveState(snapshots, { day, doc: doc.webViewLink, json: js.webViewLink }, { ...(sj ? { journal: sj.journal } : {}), ...(early ? { early: early.state } : {}) });
  console.log(`✓ Vortagszustand: ${Object.keys(snapshots).length} Titel`);
  await picks.save().catch((e) => console.warn(`Tagessieger-Check nicht gespeichert (${e.message}).`));
  // Zustand der Thesen (seit 21.12.2026) und Auswertung des Signal-Journals (AP6) für die App: klein, frisch gelesen,
  // nur diese Felder ersetzt.
  const patch = {};
  let items = null;
  if (sectorDesk?.review) {
    items = sectorDesk.review.map(({ sector, sub_sector, day: hday, health, why, verdict, rel }) => ({ sector, sub_sector, hypo_day: hday, health, why, verdict, rel }));
    patch.desk_review = { day, at: new Date().toISOString(), items, triggers: sectorDesk.triggers, caps: sectorDesk.caps };
  }
  if (sj) patch.signal_measure = sj.summary;
  if (early) patch.early_turn = early.app;
  if (Object.keys(patch).length) {
    try {
      const cur = (await storage(auth, { op: 'read', blob_type: 'market' })) ?? {};
      await storage(auth, { op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), ...patch } });
      if (items) console.log(`✓ Thesen-Zustand: ${items.length} Hypothesen`);
      if (sj) console.log(`✓ Signal-Messung: ${sj.summary.entries} Tage im Journal, ${sj.summary.measured} gemessen`);
    } catch (e) { console.warn(`Thesen-Zustand/Signal-Messung nicht gespeichert (${e.message})`); }
  }
  if (analystState) {
    await storage(auth, { op: 'write', blob_type: 'analyst', blob: analystState });
    console.log(`✓ Analysten: ${report.analyst.actions_total} neue Aktionen, ${report.analyst.consensus_shifts.length} Konsens-Änderungen`);
  }
  return report;
}

/**
 * Frühe Drehung: Stufen aller Titel des Tages (für „aufgestiegen“ in der App) und ein Stichtag je `ET.every` Handelstage, gemessen nach 5/21/63 Handelstagen
 * mit derselben Rechnung wie das Signal-Journal. Stand im monitor-Blob (`early`), die App liest `early_turn` im market-Blob.
 */
async function earlyJournal(fresh, day, prev, auth) {
  await loadMarketRegime(auth);
  if (!marketRegime('US')?.p3hi || !marketRegime('EU')?.p3hi) throw new Error('Marktlage nicht verfügbar');
  const stages = stagesOf(fresh, marketRegime, day, prev?.stages);
  let journal = prev?.journal ?? [];
  const last = journal[0]?.day ?? null;
  if (!last || (last < day && nyseTradingDaysBetween(last, day) >= ET.every)) {
    const groups = earlyGroups(fresh, marketRegime, (c) => tradeRule(c, marketRegime(regionOf(c.exchange)))?.tone === 'pos');
    journal = [{ day, spx: null, spx_prev: null, ampel: null, groups, m: {} }, ...journal].slice(0, ET.keep);
  }
  const closes = new Map(fresh.filter((c) => c.tv_data?.close > 0).map((c) => [etKey(c), Number(c.tv_data.close)]));
  journal = journalMeasure(journal, { day, closes, spx: null, daysBetween: nyseTradingDaysBetween }).journal;
  const n = [0, 1, 2, 3].map((s) => Object.values(stages).filter((x) => x[0] === s).length);
  console.log(`Frühe Drehung ${day}: fällt noch ${n[0]} · erstes Zeichen ${n[1]} · dreht ${n[2]} · Frühchance ${n[3]} · ${journal.length} Stichtage`);
  return { state: { stages, journal }, app: { day, stages, measure: earlySummary(journal) } };
}

/* Liegt im Archiv schon ein Bericht dieses Handelstags mit sauberen Schlusskursen?
   Im Zweifel (Fehler, ältere Berichte ohne price_timing) nein – dann wird geschrieben. */
async function cleanReportExists(day) {
  try {
    const d = drive();
    const archive = await findOne(d, env('MONITOR_FOLDER_ID'), ARCHIVE_FOLDER, FOLDER);
    if (!archive) return false;
    const f = await findOne(d, archive.id, `Monitor ${day}.json`, JSON_MIME);
    if (!f) return false;
    const r = await d.files.get({ fileId: f.id, alt: 'media', supportsAllDrives: true }, { responseType: 'text' });
    const rep = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    return rep?.trading_day === day && rep?.price_timing?.ok === true;
  } catch (e) {
    console.warn(`Vorhandenen Bericht nicht prüfbar (${e.message}) – schreibe.`);
    return false;
  }
}

/* Tagessieger: Kurse nach 1 und 5 Handelstagen nachtragen, Treffer-Check rechnen,
   Gewichte höchstens alle 5 Handelstage anpassen (lib/daily-picks.js). Stand im
   market-Blob (`picks_method`, Einträge `kind: 'picks'`). Ein Fehler hier hält den
   Bericht nie auf – dann rechnet die Vorauswahl mit den Startgewichten. */
/**
 * AP6 · Signal-Journal: heutigen Eintrag (Morgen-Ampel aus `market_day`, ME-Stufen der Watchlist zum Schluss) anlegen und
 * ältere Einträge nach 1/5/21/63 Handelstagen messen (lib/signal-journal.js). Liefert {journal, summary}.
 */
async function signalJournal(fresh, report, prevJournal, auth) {
  const day = report.trading_day;
  const market = await storage(auth, { op: 'read', blob_type: 'market' }).catch(() => null);
  setMomentumContext(() => ({ universe: fresh, desk: deskOf(market?.briefings ?? []) }));
  const spxRow = (report.indices?.benchmarks ?? []).find((b) => b.code === 'SPX');
  const spx = spxRow ? { close: spxRow.value, change: spxRow.chg_1d } : null;
  const ampel = (market?.market_day?.days ?? []).find((d) => d.day === day) ?? null;
  const watch = fresh.filter((c) => c._bucket === 'watch' && c.tv_data?.close > 0)
    .map((c) => ({ symbol: c.symbol, exchange: normalizeExchange(c.exchange) || c.exchange, close: c.tv_data.close, c }));
  const entry = journalEntry({ day, watch, ampel, spx, meVersion: ME.version, levelOf: (w) => { try { const m = momentumEntry(w.c); return m && !m.proxy ? m.level : null; } catch { return null; } } });
  const closes = new Map(fresh.filter((c) => c.tv_data?.close > 0).map((c) => [sjKey({ symbol: c.symbol, exchange: normalizeExchange(c.exchange) || c.exchange }), Number(c.tv_data.close)]));
  const measured = journalMeasure(journalAdd(prevJournal, entry), { day, closes, spx: spx?.close ?? null, daysBetween: nyseTradingDaysBetween });
  const g = entry.groups;
  console.log(`Signal-Journal ${day}: Ampel ${entry.ampel?.light ?? '–'} · ME stark ${g.strong.length} · gut ${g.good.length} · nahe ${g.near.length} · lauert ${g.lurk.length} · Rest ${g.rest.length} · ${measured.added} neue Messungen`);
  return { journal: measured.journal, summary: journalSummary(measured.journal, { day }) };
}

async function dailyPicksCheck(fresh, day, auth, { measure = true } = {}) {
  // Kurs plus TradingViews eigene, um Splits bereinigte Performance – damit die Messung
  // einen Aktiensplit erkennt (lib/daily-picks.js, splitCheck).
  const price = new Map(measure ? fresh.filter((c) => c.tv_data?.close > 0)
    .map((c) => [`${String(c.symbol).toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`, {
      close: Number(c.tv_data.close), chg_1d: c.tv_data.change_1d ?? null, perf_w: c.tv_data.perf_w ?? c.tv_data.change_1w ?? null,
      perf_1m: c.tv_data.perf_1m ?? c.tv_data.change_1m ?? null,
    }]) : []);
  const priceOf = (s, e) => price.get(`${String(s).toUpperCase()}:${String(e ?? '').toUpperCase()}`) ?? null;
  const base = { version: 0, weights: PICK_WEIGHTS };
  let market = null;
  try { market = await storage(auth, { op: 'read', blob_type: 'market' }); }
  catch (e) { console.warn(`market-Blob nicht lesbar (${e.message}) – Tagessieger ohne Treffer-Check.`); }
  if (!market) return { method: base, review: null, briefings: [], save: async () => {} };
  let method = market.picks_method?.weights ? market.picks_method : base;
  const measured = updateOutcomes(market.briefings, priceOf, day);
  const review = reviewPicks(market.briefings, method.weights);
  const next = nextMethod(method, review, day);
  if (next) {
    console.log(`Tagessieger: Gewichte v${method.version} → v${next.version}: ${next.last_changes.map((c) => `${c.factor} ${c.old}→${c.new}`).join(', ')}`);
    method = next;
  }
  console.log(`Tagessieger: ${measured} Messungen nachgetragen · Stichprobe ${review.sample} · Treffer 5T ${review.chosen.hit_5d_pct ?? '–'} %`);
  return {
    method, review, briefings: market.briefings ?? [],
    // Beim Speichern frisch lesen: zwischen Lesen und Schreiben kann ein Briefing dazugekommen sein.
    save: async () => {
      if (DRY_RUN || (!measured && !next)) return;
      const cur = (await storage(auth, { op: 'read', blob_type: 'market' })) ?? {};
      updateOutcomes(cur.briefings, priceOf, day);
      await storage(auth, { op: 'write', blob_type: 'market', blob: {
        ...cur, picks_method: method, updated_at: new Date().toISOString(),
      } });
      console.log(`✓ Tagessieger-Check gespeichert (Methode v${method.version})`);
    },
  };
}

main().catch((e) => { console.error(e); process.exit(1); });
