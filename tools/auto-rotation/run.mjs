/**
 * Auto-Rotation – täglicher Lauf (GitHub Action auto-rotation.yml, werktags vor dem Monitor-Bericht).
 *
 *   1. Watchlist, Inbox, Archiv lesen (Dubletten nach Symbol+Börse einmal, Watch gewinnt),
 *      Merkliste für den Stern-Schutz. Ohne Merkliste kein Lauf.
 *   2. TV-Daten für alle Titel frisch holen; LS-Kurs für alle Titel in Reichweite der Auswahl prüfen.
 *   3. Auswahl rechnen (select.mjs): 40 Momentum + 10 Qualität, dazu die geschützten Titel.
 *   2b. Harte Kriterien (hard-filter.mjs): ausgeschlossene Sub-Sektoren in allen Buckets, dazu für die
 *      Inbox ATH-Nähe, Finanzlage, Bias und LS-Handelbarkeit → löschen mit Tombstone.
 *   4. Modus `live`: TV-Daten in die Buckets schreiben, verschieben (Inbox/Archiv → Watchlist,
 *      Watchlist → Archiv), den übrigen Inbox-Rest ins Archiv, hart Gelöschte entfernen und sperren.
 *      Die Inbox ist danach leer bis auf geschützte Titel und Titel ohne TV-Daten (< INBOX_MIN_DAYS).
 *      Modus `dry` (Probelauf): nichts schreiben ausser dem Bericht.
 *   5. Bericht in den market-Blob (`auto_rotation.reports`, neueste zuerst) – der Monitor-Reiter
 *      „Rotation“ zeigt ihn. Kein KI-Text: alles entsteht aus den Zahlen des Laufs.
 *
 * Der Modus steht im market-Blob (`auto_rotation.mode`, Schalter im Reiter), Standard `dry`.
 * FORCE_MODE=dry erzwingt einen Probelauf (Workflow-Eingabe), FORCE_MODE=live gibt es bewusst nicht.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, optional FORCE_MODE=dry
 */
import { fetchTVEnrichment, fetchFxRate } from '../../ui/lib/tv-enrichment.js';
import { fetchMerklisteEntries, applyMerklisteEntries } from '../../ui/lib/merkliste-import.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { isEtf } from '../../ui/lib/instrument-type.js';
import { fetchLsPrice } from '../../netlify-backend/netlify/functions/lib/ls-quote.js';
import { RULES, rowOf, select, whyEnter, whyLeave, protectionOf } from './select.mjs';
import { HARD, loadExclusions, excludedBy, inboxReasons, lsTradable } from './hard-filter.mjs';
import { metricsOf } from '../../ui/lib/rankings-filter.js';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';

const KEEP_REPORTS = 30;
const INBOX_MIN_DAYS = 5;        // Inbox-Titel ohne TV-Daten bleiben so lange liegen, dann gelöscht
const LS_REACH = 110;            // LS-Prüfung für die besten N nach Momentum-Score …
const LS_REACH_Q = 40;           // … und nach Qualitäts-Score, plus alle freien Watch-Titel
const CHUNK = 40;                // Titel je bulk_update (Antwortgrösse der Netlify-Funktion)

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
// tv-enrichment protokolliert jeden Titel – hier zählt nur die Zusammenfassung.
const log = console.log.bind(console);
for (const k of ['log', 'group', 'groupEnd', 'warn', 'info', 'debug']) console[k] = () => {};

const auth = { backendUrl: process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, ''), secret: process.env.DISCOVERY_SECRET };
async function storage(body) {
  // Ein Netzaussetzer soll nicht den ganzen Tageslauf kosten (19.12.2026: „fetch failed“ beim ersten Lesen).
  const res = await fetchRetry(`${auth.backendUrl}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify(body) },
    { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type ?? body.from_blob ?? ''}`, log });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type ?? body.from_blob ?? ''}: ${j?.error ?? res.status}`);
  return j.data ?? j;
}
const keyOf = (c) => `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange || ''}`;
const fail = (msg) => { log(`✗ ${msg} – kein Lauf, nichts verändert.`); process.exit(1); };

async function main() {
  // Nur Modus umschalten (Workflow-Eingabe set_mode), sonst nichts tun.
  if (process.env.SET_MODE === 'live' || process.env.SET_MODE === 'dry') {
    const cur = (await storage({ op: 'read', blob_type: 'market' })) ?? {};
    const mode = process.env.SET_MODE;
    await storage({ op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), auto_rotation: { ...(cur.auto_rotation ?? {}), mode, mode_at: new Date().toISOString() } } });
    const back = await storage({ op: 'read', blob_type: 'market' });
    log(`✓ Modus jetzt: ${back?.auto_rotation?.mode} (vorher ${cur.auto_rotation?.mode ?? 'dry'}) · ${back?.auto_rotation?.reports?.length ?? 0} Berichte · ${back?.briefings?.length ?? 0} Briefings erhalten`);
    return;
  }
  // Einmalige Wiederherstellung eines scharfen Berichts aus dem Lauf-Log (PATCH_REPORT = JSON {day,enter,leave,moved}).
  if (process.env.PATCH_REPORT) {
    const p = JSON.parse(process.env.PATCH_REPORT);
    const [w, a, i, cur] = await Promise.all(['watch', 'archive', 'inbox', 'market'].map((b) => storage({ op: 'read', blob_type: b })));
    const bySym = new Map();
    for (const [b, blob] of [['watch', w], ['archive', a], ['inbox', i]]) for (const c of blob?.candidates ?? []) if (!bySym.has(c.symbol)) bySym.set(c.symbol, { ...c, _bucket: b });
    const fill = (it) => { const c = bySym.get(it.symbol); const r = c ? rowOf(c) : {}; return { ...it, exchange: c?.exchange ?? '', name: r.name ?? c?.name ?? it.symbol, bias: r.bias ?? null, overall: r.overall ?? null, health: r.health ?? null, roic: r.roic ?? null, fair_upside: r.fair_upside ?? null, analyst_upside: r.analyst_upside ?? null }; };
    const reports = (cur.auto_rotation?.reports ?? []).map((r) => (r.day !== p.day ? r : { ...r, mode: 'live', applied: true, moved: p.moved, enter: p.enter.map(fill), leave: p.leave.map(fill), selection: (r.selection ?? []).map((x) => ({ ...x, new: p.enter.some((e) => e.symbol === x.symbol) })), restored: true }));
    await storage({ op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), auto_rotation: { ...(cur.auto_rotation ?? {}), reports } } });
    const r0 = reports.find((r) => r.day === p.day);
    log(`✓ Bericht ${p.day} wiederhergestellt: Modus ${r0?.mode} · rein ${r0?.enter?.length} · raus ${r0?.leave?.length} · Auswahl ${r0?.selection?.length} · Modus gesamt ${cur.auto_rotation?.mode}`);
    return;
  }
  const startedAt = new Date();
  const [watch, archive, inbox, lsHist, market0] = await Promise.all([
    storage({ op: 'read', blob_type: 'watch' }), storage({ op: 'read', blob_type: 'archive' }),
    storage({ op: 'read', blob_type: 'inbox' }), storage({ op: 'read_ls_history' }).catch(() => null),
    storage({ op: 'read', blob_type: 'market' }),
  ]);
  const mode = process.env.FORCE_MODE === 'dry' ? 'dry' : (market0?.auto_rotation?.mode === 'live' ? 'live' : 'dry');
  const live = mode === 'live';
  log(`Modus: ${live ? 'SCHARF' : 'Probelauf'}${process.env.FORCE_MODE === 'dry' ? ' (erzwungen)' : ''}`);

  const seen = new Set(), all = [], inboxDupes = [];
  for (const [bucket, blob] of [['watch', watch], ['inbox', inbox], ['archive', archive]]) {
    for (const c of blob?.candidates ?? []) {
      const k = keyOf(c);
      if (seen.has(k)) { if (bucket === 'inbox') inboxDupes.push(c); continue; }
      seen.add(k);
      all.push({ ...c, _bucket: bucket, ls_history: lsHist?.history?.[c.id]?.snapshots ?? c.ls_history ?? null });
    }
  }
  const sizes = { watch: watch?.candidates?.length ?? 0, inbox: inbox?.candidates?.length ?? 0, archive: archive?.candidates?.length ?? 0 };
  log(`Bestand: Watchlist ${sizes.watch} · Inbox ${sizes.inbox} · Archiv ${sizes.archive}`);

  const mk = await fetchMerklisteEntries(auth).catch(() => null);
  if (!mk) fail('Merkliste nicht lesbar (Stern-Schutz fehlt)');
  applyMerklisteEntries(all, mk);

  const fx = await fetchFxRate(auth).catch(() => null);
  if (fx) localStorage.setItem('discovery_fx_eurusd_live', String(fx));
  const updates = await fetchTVEnrichment(all, { ...auth, onProgress: () => {} });
  log(`TV-Daten frisch: ${updates.size}/${all.length}`);
  if (updates.size < all.length * 0.7) fail('Weniger als 70 % der Titel mit TV-Daten');

  let cands = all.map((c) => {
    const u = updates.get(c.id);
    return u ? { ...c, ...u, _bucket: c._bucket, ls_history: c.ls_history, tv_data: u.tv_data, mk_entry: c.mk_entry, mk_shares: c.mk_shares } : { ...c, _stale: true };
  });
  const etfs = cands.filter(isEtf).length;
  cands = cands.filter((c) => !isEtf(c));   // ETFs bleiben, wo sie sind

  /* Harte Kriterien (hard-filter.mjs). Gelöscht wird mit Tombstone, damit die Adapter die Titel nicht
     zurückbringen. Geschützte Titel (Stern/Auge/Alarm) werden nie gelöscht, nur gemeldet. */
  const excl = loadExclusions();
  const drop = [];                 // { c, why }
  const exclProtected = [];
  for (const c of cands) {
    const ex = excludedBy(c, excl);
    if (!ex) continue;
    const prot = protectionOf(c);
    if (prot.length) exclProtected.push({ c, why: `${ex.group} (${ex.sub_sector}) · geschützt: ${prot.join(', ')}` });
    else drop.push({ c, why: `Ausgeschlossen: ${ex.group} (${ex.sub_sector})`, tomb: true });
  }
  const dropIds = new Set(drop.map((d) => d.c.id));
  const inboxCheck = cands.filter((c) => c._bucket === 'inbox' && !c._stale && !dropIds.has(c.id) && !protectionOf(c).length);
  const lsQueue = [];
  for (const c of inboxCheck) {
    const why = inboxReasons(c);
    if (why.length) { drop.push({ c, why: why.join(' · '), tomb: false }); dropIds.add(c.id); } else lsQueue.push(c);
  }
  let lsUnknown = 0;
  for (let i = 0; i < lsQueue.length; i += 6) {
    await Promise.allSettled(lsQueue.slice(i, i + 6).map(async (c) => {
      const t = await lsTradable(c);
      if (t === false) { drop.push({ c, why: 'Nicht bei Lang & Schwarz handelbar', tomb: true }); dropIds.add(c.id); }
      else if (t == null) lsUnknown++;
      else c._ls_ok = true;
    }));
  }
  log(`Harte Kriterien: ${drop.length} raus (${drop.filter((d) => d.c._bucket !== 'inbox').length} aus Watchlist/Archiv) · Inbox geprüft ${inboxCheck.length} · LS unklar ${lsUnknown} · ausgeschlossen, aber geschützt ${exclProtected.length}`);
  cands = cands.filter((c) => !dropIds.has(c.id));

  // LS nur für Titel in Reichweite der Auswahl.
  const pre = cands.map((c) => rowOf(c)).filter((r) => !r.protect.length);
  const top = (key, n) => pre.filter((r) => r[key] != null).sort((a, b) => b[key] - a[key]).slice(0, n);
  const reach = new Set([...top('score', LS_REACH), ...top('qscore', LS_REACH_Q), ...pre.filter((r) => r.bucket === 'watch')].map((r) => r.id));
  const todo = cands.filter((c) => reach.has(c.id) && c._ls_ok !== true);   // per ISIN-Suche schon bestätigt
  const lsMissing = [];
  for (let i = 0; i < todo.length; i += 6) {
    await Promise.allSettled(todo.slice(i, i + 6).map(async (c) => {
      const q = await fetchLsPrice(c).catch(() => null);
      // Ohne Kurs (Wochenende, Feiertag) genügt die bekannte LS-Instrument-ID.
      c._ls_ok = q?.price != null || !!(c.tr_check?.ls_id || c.ls_quote?.instrument_id);
      if (!c._ls_ok) lsMissing.push(c.symbol);
    }));
  }
  log(`LS geprüft: ${todo.length} Titel · nicht abrufbar: ${lsMissing.length}${lsMissing.length ? ` (${lsMissing.join(', ')})` : ''}`);
  // Fällt LS ganz aus, darf das keine Massenabstiege auslösen.
  if (todo.length >= 20 && lsMissing.length > todo.length * 0.3) fail('LS für mehr als 30 % der geprüften Titel nicht abrufbar');

  const rows = cands.map((c) => rowOf(c));
  const scored = rows.filter((r) => r.score != null).length;
  if (scored < rows.length * 0.7) fail('Weniger als 70 % der Titel mit Auswahl-Score');
  const res = select(rows);
  log(`Auswahl: ${res.momentum.length} Momentum + ${res.quality.length} Qualität · geschützt ${res.protectedRows.length} · neu ${res.enter.length} · raus ${res.leave.length} · nachgezogen ${res.pulled.length}`);

  /* Inbox leeren, bei jedem Lauf (früher nur freitags – der Freitagslauf startete bei GitHub oft erst
     samstags und löschte deshalb nie):
     - besteht die harten Kriterien, nicht in der Watchlist → ins Archiv (dort für Rankings und Rotation sichtbar)
     - ohne TV-Daten → bleibt, bis INBOX_MIN_DAYS alt, dann gelöscht (ohne Tombstone)
     - Dublette eines Titels, der schon in einem Bucket liegt → gelöscht (ohne Tombstone) */
  const chosenIds = new Set(res.watch.map((r) => r.id));
  const ageDays = (c) => { const t = Date.parse(c.first_discovered_at ?? c.created_at ?? ''); return Number.isFinite(t) ? (startedAt - t) / 864e5 : Infinity; };
  const byId = new Map(cands.map((c) => [c.id, c]));
  const toArchive = rows.filter((r) => r.bucket === 'inbox' && !r.protect.length && !chosenIds.has(r.id) && !r.stale);
  const purge = rows.filter((r) => r.bucket === 'inbox' && !r.protect.length && !chosenIds.has(r.id) && r.stale && ageDays(byId.get(r.id)) >= INBOX_MIN_DAYS);
  const purgeIds = [...purge.map((r) => r.id), ...inboxDupes.map((c) => c.id)];

  const errors = [];
  let tvWritten = 0;
  const moved = { in: 0, out: 0, pulled: 0, deleted: 0, archived: 0, dropped: 0 };
  if (live) {
    const step = async (label, fn) => { try { return await fn(); } catch (e) { errors.push(`${label}: ${e.message}`); log(`✗ ${label}: ${e.message}`); return null; } };
    // 1. Frische TV-Daten in die Buckets (vor dem Verschieben – die Daten wandern mit).
    for (const bucket of ['watch', 'inbox', 'archive']) {
      const ups = all.filter((c) => c._bucket === bucket && updates.has(c.id) && !dropIds.has(c.id)).map((c) => ({ candidate_id: c.id, updates: updates.get(c.id) }));
      for (let i = 0; i < ups.length; i += CHUNK) {
        const r = await step(`TV-Daten ${bucket}`, () => storage({ op: 'bulk_update_candidates', blob_type: bucket, updates: ups.slice(i, i + CHUNK) }));
        tvWritten += r?.updated ?? 0;
      }
    }
    // 2. Verschieben, je Richtung ein Aufruf.
    const move = async (list, from, to) => {
      const ids = list.filter((r) => r.bucket === from).map((r) => r.id);
      if (!ids.length) return 0;
      const r = await step(`${from} → ${to}`, () => storage({ op: 'move_candidates', candidate_ids: ids, from_blob: from, to_blob: to }));
      return r?.moved ?? 0;
    };
    moved.pulled = await move(res.pulled, 'inbox', 'watch') + await move(res.pulled, 'archive', 'watch');
    moved.in = await move(res.enter, 'inbox', 'watch') + await move(res.enter, 'archive', 'watch');
    moved.out = await move(res.leave, 'watch', 'archive');
    // 3. Inbox-Rest ins Archiv, ohne Daten und Dubletten löschen.
    moved.archived = await move(toArchive, 'inbox', 'archive');
    if (purgeIds.length) {
      const r = await step('Inbox ohne Daten/Dubletten löschen', () => storage({ op: 'delete_candidates', blob_type: 'inbox', candidate_ids: purgeIds }));
      moved.deleted = r?.removed ?? 0;
    }
    // 4. Harte Kriterien, je Bucket und Art ein Aufruf: Sub-Sektor und LS = löschen und sperren (Tombstone);
    //    ATH, Finanzlage, Bias = nur löschen, ein neues Signal darf den Titel später zurückbringen.
    for (const bucket of ['watch', 'inbox', 'archive']) {
      for (const tomb of [true, false]) {
        const ids = drop.filter((d) => d.c._bucket === bucket && d.tomb === tomb).map((d) => d.c.id);
        if (!ids.length) continue;
        const r = await step(`Hart löschen ${bucket}${tomb ? ' + sperren' : ''}`, () => storage({ op: tomb ? 'delete_and_tombstone' : 'delete_candidates', blob_type: bucket, candidate_ids: ids }));
        moved.dropped += r?.removed ?? 0;
      }
    }
    log(`Geschrieben: TV-Daten ${tvWritten} · rein ${moved.in} · raus ${moved.out} · nachgezogen ${moved.pulled} · Inbox → Archiv ${moved.archived} · gelöscht ${moved.deleted} · hart gelöscht ${moved.dropped}${errors.length ? ` · ${errors.length} Fehler` : ''}`);
  }

  /* Bericht – kompakt, weil der market-Blob beim App-Start geladen wird. */
  const item = (r, why) => ({
    symbol: r.symbol, exchange: r.exchange, name: r.name, from: r.bucket, slot: r.slot ?? null,
    rank: r.rank ?? null, qrank: r.qrank ?? null, score: r.slot === 'quality' ? r.qscore : r.score,
    bias: r.bias, overall: r.overall, health: r.health, roic: r.roic, fair_upside: r.fair_upside, analyst_upside: r.analyst_upside, why,
  });
  const why = (w) => res.protectedRows.filter((r) => r.protect.includes(w)).length;
  const report = {
    day: startedAt.toISOString().slice(0, 10), at: startedAt.toISOString(), mode, applied: live && !errors.length,
    rules: { version: RULES.version, momentum: RULES.momentum, quality: RULES.quality, weights: RULES.weights, bonus: RULES.bonus, setup: RULES.setup },
    universe: { ...sizes, stocks: rows.length, scored, etfs },
    data: { tv: updates.size, tv_total: all.length, ls_checked: todo.length, ls_missing: lsMissing },
    protected: { count: res.protectedRows.length, star: why('Stern'), eye: why('Auge'), alarm: why('Alarm') },
    watch_after: res.watch.length + res.protectedRows.length + res.kept_no_data.length,
    threshold: { momentum: res.momentum.at(-1)?.score ?? null, quality: res.quality.at(-1)?.qscore ?? null },
    setups: { selected: res.watch.filter((r) => r.setup).length, leaving: res.leave.filter((r) => r.setup).length },
    enter: res.enter.map((r) => item(r, whyEnter(r))),
    leave: [...res.leave].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map((r) => item(r, whyLeave(r))),
    pulled: res.pulled.map((r) => ({ ...item(r, `Geschützt: ${r.protect.join(', ')}`) })),
    kept_no_data: res.kept_no_data.map((r) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name })),
    deleted: [...purge.map((r) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name, why: 'ohne Daten' })),
      ...inboxDupes.map((c) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, why: 'Dublette' }))],
    archived: { count: toArchive.length, symbols: toArchive.slice(0, 400).map((r) => r.symbol) },
    hard: {
      version: HARD.version, rules: HARD,
      dropped: drop.map(({ c, why, tomb }) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, from: c._bucket, why, blocked: tomb })),
      excluded_protected: exclProtected.map(({ c, why }) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, from: c._bucket, why })),
      inbox_checked: inboxCheck.length, ls_unknown: lsUnknown,
    },
    selection: res.watch.map((r) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name, slot: r.slot, rank: r.slot === 'quality' ? r.qrank : r.rank, score: r.slot === 'quality' ? r.qscore : r.score, new: r.bucket !== 'watch' })),
    moved: live ? moved : null, errors,
  };
  const cur = (await storage({ op: 'read', blob_type: 'market' })) ?? {};
  const sameDayLive = (cur.auto_rotation?.reports ?? []).find((r) => r.day === report.day && r.mode === 'live');
  if (!live && sameDayLive) {
    log(`Probelauf: Bericht nicht gespeichert, der scharfe Bericht vom ${report.day} bleibt stehen.`);
    return printSummary();
  }
  const old = (cur.auto_rotation?.reports ?? []).filter((r) => r.day !== report.day).map(({ selection, ...r }) => r);   // Auswahl nur im neuesten Bericht
  const reports = [report, ...old].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, KEEP_REPORTS);
  await storage({ op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), auto_rotation: { ...(cur.auto_rotation ?? {}), mode: cur.auto_rotation?.mode === 'live' ? 'live' : 'dry', reports } } });
  function printSummary() {
  const line = (r) => `  ${String(r.rank ?? r.qrank ?? '').padStart(3)} ${String(r.symbol).padEnd(7)} ${String(r.name).slice(0, 24).padEnd(24)} ${String(r.from).padEnd(7)} ${String(r.score ?? '–').padStart(5)}  ${r.why}`;
    log(`\nNeu in der Watchlist (${report.enter.length}):`); report.enter.forEach((r) => log(line(r)));
    log(`\nIns Archiv (${report.leave.length}):`); report.leave.forEach((r) => log(line(r)));
    log(`\nQualitätsplätze (${res.quality.length}):`); res.quality.forEach((r) => log(`  ${String(r.qrank).padStart(3)} ${r.symbol.padEnd(7)} ${String(r.name).slice(0, 24).padEnd(24)} ${r.bucket.padEnd(7)} ${String(r.qscore).padStart(5)}  Health ${r.health} · ROIC ${r.roic} · Bias ${r.bias}`));
    if (process.env.DIAG) {
      const ki = new Map();
      const rk = (market0?.briefings ?? []).filter((b) => b.kind === 'ranking').sort((a, b) => (a.day < b.day ? 1 : -1))[0];
      for (const [list, v] of Object.entries(rk?.lists ?? {})) for (const it of v.items ?? []) { const cur = ki.get(it.symbol); if (!cur || it.rank < cur.rank) ki.set(it.symbol, { rank: it.rank, list }); }
      const d = (r) => `  ${String(r.rank ?? '').padStart(3)} ${String(r.symbol).padEnd(6)} ${String(r.score ?? '–').padStart(5)} Bias ${String(r.bias ?? '–').padStart(4)} Sc ${String(r.overall ?? '–').padStart(3)} Tr ${String(r.trend ?? '–').padStart(3)} H ${String(r.health ?? '–').padStart(3)} | 1M ${String(r.perf_1m ?? '–').padStart(6)} 3M ${String(r.perf_3m ?? '–').padStart(6)} | unterHoch ${String(r.off_high ?? '–').padStart(5)}% ${String(r.off_atr ?? '–').padStart(4)}ATR neuesHoch ${r.fresh_high ? 'ja' : r.fresh_high === false ? 'nein' : '–'} Aufwärts ${r.uptrend ? 'ja' : r.uptrend === false ? 'nein' : '–'}${ki.has(r.symbol) ? ` | KI ${ki.get(r.symbol).list} #${ki.get(r.symbol).rank}` : ''}`;
      log(`\nDIAG KI-Ranking vom ${rk?.day ?? '–'} · Abgänge:`); [...res.leave].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).forEach((r) => log(d(r)));
      const setup = (r) => r.setup;
      const free = rows.filter((r) => !r.protect.length && r.score != null);
      log(`\nDIAG Setup (6M-Hoch im letzten Monat, SMA20>50>200, über SMA20, ≤ 3 ATR unter Hoch): ${free.filter(setup).length} freie Titel · davon in der Auswahl ${res.watch.filter(setup).length} · unter den Abgängen ${res.leave.filter(setup).length}`);
      log('DIAG Setup-Titel ausserhalb der Auswahl, beste 25 nach Score:'); free.filter((r) => setup(r) && !chosenIds.has(r.id)).sort((a, b) => b.score - a.score).slice(0, 25).forEach((r) => log(`${d(r)} [${r.bucket}]`));
    }
    if (process.env.DIAG_SYMBOLS) {
      const want = new Set(process.env.DIAG_SYMBOLS.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean));
      const keys = ['close', 'change', 'perf_w', 'perf_1m', 'perf_3m', 'perf_6m', 'high_1m', 'low_1m', 'high_3m', 'high_6m', 'price_52_week_high', 'price_52_week_low', 'sma20', 'sma50', 'sma100', 'sma200', 'ema20', 'rsi', 'adx', 'atr', 'avg_vol_10d', 'average_volume_30d_calc', 'market_cap'];
      for (const c of cands.filter((x) => want.has(String(x.symbol).toUpperCase()))) {
        const r = rows.find((x) => x.id === c.id);
        const m = metricsOf(c);
        log(`\nDIAG ${c.symbol} (${c.exchange}) – Bucket ${c._bucket} · Rang ${r?.rank ?? '–'} · Q-Rang ${r?.qrank ?? '–'} · in Auswahl ${chosenIds.has(c.id)} · Schutz ${r?.protect.join('/') || '–'}`);
        log(`  Zeile: ${JSON.stringify(r)}`);
        log(`  Kennzahlen: ${JSON.stringify({ res: m?.res, res_dist: m?.res_dist, sup: m?.sup, sup_dist: m?.sup_dist, high_dist: m?.high_dist, range_1m: m?.range_1m, off_low_1m: m?.off_low_1m, vol_ratio: m?.vol_ratio, trend_strength: m?.trend_strength })}`);
        log(`  TV: ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, c.tv_data?.[k] ?? null])))}`);
        const sa = c.swing_analysis;
        if (sa?.ohlc?.length) log(`  Kerzen (letzte 30, ${sa.currency ?? '?'}, Stand ${sa.fetched_at ?? '?'}): ${sa.ohlc.slice(-30).map((b) => `${b.date?.slice(5)} ${Math.round(b.c * 100) / 100}`).join(' · ')}`);
        if (sa?.resistance?.length || sa?.support?.length) log(`  Zonen: Res ${JSON.stringify((sa.resistance ?? []).slice(0, 3))} · Sup ${JSON.stringify((sa.support ?? []).slice(0, 3))}`);
      }
    }
    log(`\nInbox → Archiv: ${toArchive.length}${live ? '' : ' (Probelauf)'} · Inbox gelöscht (ohne Daten/Dubletten): ${report.deleted.length}`);
    log(`\nHart gelöscht und gesperrt (${drop.length})${live ? '' : ' – Probelauf, nichts gelöscht'}:`);
    for (const d of report.hard.dropped) log(`  ${String(d.symbol).padEnd(7)} ${String(d.name).slice(0, 24).padEnd(24)} ${String(d.from).padEnd(7)} ${d.why}`);
    if (exclProtected.length) { log(`\nAusgeschlossen, aber geschützt (bleiben):`); for (const d of report.hard.excluded_protected) log(`  ${String(d.symbol).padEnd(7)} ${String(d.name).slice(0, 24).padEnd(24)} ${String(d.from).padEnd(7)} ${d.why}`); }
  }
  log(`✓ Bericht ${report.day} gespeichert (${JSON.stringify(report).length} Zeichen, ${reports.length} Berichte)`);

  printSummary();
  if (errors.length) process.exit(1);
}

main().catch((e) => { log(`✗ ${e.stack ?? e.message}`); process.exit(1); });
