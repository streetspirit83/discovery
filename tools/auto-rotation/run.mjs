/**
 * Auto-Rotation Version 6 – Lauf (GitHub Action auto-rotation.yml: werktags nach US-Schluss und per Knopf „Jetzt rotieren“).
 *
 *   1. Watchlist, Inbox, Archiv lesen (Dubletten nach Symbol+Börse einmal, Watch vor Archiv vor Inbox), dazu Export und Papierkorb,
 *      Merkliste für den Stern-Schutz. Ohne Merkliste kein Lauf.
 *   2. TV-Daten für alle Titel frisch holen.
 *   3. Harte Kriterien (hard-filter.mjs): ausgeschlossene Sub-Sektoren überall; Inbox: TradingView, Fokus, LS bestätigt.
 *   4. Auswahl (select.mjs) aus Score und Substanz: Watchlist ≤ 130, Augen ≤ 40, App ≤ 600.
 *   5. Modus `live`: TV-Daten schreiben, verschieben, Aussortierte in den Papierkorb (Blob `trash`), Augen setzen und
 *      entfernen, Papierkorb nach 14 Tagen auf den Friedhof (Blob `graveyard`, minimale Daten, die App zeigt ihn nicht).
 *      Modus `dry` (Probelauf): nichts schreiben ausser dem Bericht.
 *   6. Bericht in den market-Blob (`auto_rotation.reports`, neueste zuerst, je scharfem Lauf einer), ohne KI.
 *
 * Der Modus steht im market-Blob (`auto_rotation.mode`, Schalter im Reiter), Standard `dry`.
 * FORCE_MODE=dry erzwingt einen Probelauf (Workflow-Eingabe), FORCE_MODE=live gibt es bewusst nicht.
 * NO_REPORT=1 speichert auch den Bericht nicht (nur Log).
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, optional FORCE_MODE=dry, NO_REPORT, TRIGGER
 */
import { withBars } from '../lib/bars.mjs';
import { fetchTVEnrichment, fetchFxRate } from '../../ui/lib/tv-enrichment.js';
import { fetchMerklisteEntries, applyMerklisteEntries } from '../../ui/lib/merkliste-import.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { isEtf } from '../../ui/lib/instrument-type.js';
import { fetchLsPrice } from '../../netlify-backend/netlify/functions/lib/ls-quote.js';
import { RULES, SLOTS, SLOT_NAME, eyeManual, rowOf, select, whyEnter, whyLeave, whyOverflow, protectionOf } from './select.mjs';
import { HARD, loadExclusions, loadFocus, excludedBy, inFocus, lsTradable } from './hard-filter.mjs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';

const KEEP_REPORTS = 30;
const LS_REACH = 160;            // LS-Prüfung für die besten N nach Score und nach Substanz, plus alle freien Watch-Titel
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
  const [watch, archive, inbox, exp, trash, lsHist, market0] = await Promise.all([
    storage({ op: 'read', blob_type: 'watch' }), storage({ op: 'read', blob_type: 'archive' }),
    storage({ op: 'read', blob_type: 'inbox' }), storage({ op: 'read', blob_type: 'export' }),
    storage({ op: 'read', blob_type: 'trash' }).catch(() => null), storage({ op: 'read_ls_history' }).catch(() => null),
    storage({ op: 'read', blob_type: 'market' }),
  ]);
  const mode = process.env.FORCE_MODE === 'dry' ? 'dry' : (market0?.auto_rotation?.mode === 'live' ? 'live' : 'dry');
  const live = mode === 'live';
  log(`Modus: ${live ? 'SCHARF' : 'Probelauf'}${process.env.FORCE_MODE === 'dry' ? ' (erzwungen)' : ''} · Regeln Version ${RULES.version}`);
  if (!trash && live) fail('Papierkorb nicht lesbar (Backend ohne Rotation 6?)');

  await withBars((b) => storage({ op: 'read', blob_type: b }), watch, archive, inbox);
  const seen = new Set(), all = [], inboxDupes = [];
  for (const [bucket, blob] of [['watch', watch], ['archive', archive], ['inbox', inbox]]) {   // Inbox zuletzt: dort ist der Doppelte ohne Notizen
    for (const c of blob?.candidates ?? []) {
      const k = keyOf(c);
      if (seen.has(k)) { if (bucket === 'inbox') inboxDupes.push(c); continue; }
      seen.add(k);
      all.push({ ...c, _bucket: bucket, ls_history: lsHist?.history?.[c.id]?.snapshots ?? c.ls_history ?? null });
    }
  }
  const sizes = { watch: watch?.candidates?.length ?? 0, inbox: inbox?.candidates?.length ?? 0, archive: archive?.candidates?.length ?? 0, export: exp?.candidates?.length ?? 0, trash: trash?.candidates?.length ?? 0 };
  const sizeBefore = sizes.watch + sizes.inbox + sizes.archive + sizes.export;
  // Bestands-Dubletten (ein Titel in Watchlist und Archiv) belegen ebenfalls einen Platz.
  const storedDupes = sizeBefore - sizes.export - all.length - inboxDupes.length;
  log(`Bestand: Watchlist ${sizes.watch} · Inbox ${sizes.inbox} · Archiv ${sizes.archive} · Export ${sizes.export} · Papierkorb ${trash ? sizes.trash : '–'}`);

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
  const excl = loadExclusions(), focus = loadFocus();
  const etfs = cands.filter((c) => isEtf(c) && (!excludedBy(c, excl) || protectionOf(c).length));   // gesperrte Fonds (z. B. Erdgas) laufen durch die harten Kriterien
  const etfIds = new Set(etfs.map((c) => c.id));
  cands = cands.filter((c) => !etfIds.has(c.id));   // ETFs bleiben, wo sie sind, zählen aber zu den Obergrenzen

  /* Harte Kriterien (hard-filter.mjs). Geschützte Titel (Stern/Auge/Alarm) werden nie gelöscht, nur gemeldet. */
  const ageDays = (c) => { const t = Date.parse(c.first_discovered_at ?? c.created_at ?? ''); return Number.isFinite(t) ? (startedAt - t) / 864e5 : Infinity; };
  const drop = [], waiting = [];   // drop: { c, why, blocked } · waiting: { c, why } bleibt in der Inbox
  const exclProtected = [];
  for (const c of cands) {
    const ex = excludedBy(c, excl);
    if (!ex) continue;
    const prot = protectionOf(c);
    if (prot.length) exclProtected.push({ c, why: `${ex.group} (${ex.sub_sector}) · geschützt: ${prot.join(', ')}` });
    else drop.push({ c, why: `Ausgeschlossen: ${ex.group} (${ex.sub_sector})`, blocked: true });
  }
  const out = new Set(drop.map((d) => d.c.id));
  const inboxCheck = cands.filter((c) => c._bucket === 'inbox' && !out.has(c.id) && !protectionOf(c).length);
  const wait = (c, why) => {
    if (ageDays(c) >= HARD.waitDays) drop.push({ c, why: `${why}, seit ${HARD.waitDays} Tagen`, blocked: false });
    else waiting.push({ c, why });
    out.add(c.id);
  };
  const lsQueue = [];
  for (const c of inboxCheck) {
    if (c._stale || rowOf(c).score == null) wait(c, 'Keine TradingView-Daten');
    else if (!(c.sector ?? c.tv_data?.sector)) wait(c, 'Sektor unbekannt');
    else if (!inFocus(c, focus)) { drop.push({ c, why: `Nicht im Fokus (${c.sector ?? c.tv_data?.sector})`, blocked: true }); out.add(c.id); }
    else lsQueue.push(c);
  }
  let lsUnknown = 0;
  const lsNo = [];
  for (let i = 0; i < lsQueue.length; i += 6) {
    await Promise.allSettled(lsQueue.slice(i, i + 6).map(async (c) => {
      const t = await lsTradable(c);
      if (t === false) lsNo.push(c);
      else if (t == null) { lsUnknown++; wait(c, 'Handelbarkeit bei Lang & Schwarz unklar'); }
      else c._ls_ok = true;
    }));
  }
  for (const c of lsNo) { drop.push({ c, why: 'Nicht bei Lang & Schwarz handelbar', blocked: true }); out.add(c.id); }
  log(`Harte Kriterien: ${drop.length} raus (${drop.filter((d) => d.c._bucket !== 'inbox').length} aus Watchlist/Archiv) · Inbox geprüft ${inboxCheck.length} · wartet ${waiting.length} (LS unklar ${lsUnknown}) · ausgeschlossen, aber geschützt ${exclProtected.length}`);
  cands = cands.filter((c) => !out.has(c.id));

  // LS nur für Titel in Reichweite der Auswahl.
  const pre = cands.map((c) => rowOf(c)).filter((r) => !r.protect.length);
  const top = (key, n) => pre.filter((r) => r[key] != null).sort((a, b) => b[key] - a[key]).slice(0, n);
  const reach = new Set([...top('score', LS_REACH), ...top('sub', LS_REACH), ...pre.filter((r) => r.bucket === 'watch')].map((r) => r.id));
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
  if (scored < rows.length * 0.7) fail('Weniger als 70 % der Titel mit Score');
  const etfWatch = etfs.filter((c) => c._bucket === 'watch').length;
  const res = select(rows, { now: +startedAt, fixed: {
    watch: etfWatch, total: etfs.length + sizes.export + waiting.length + storedDupes, eyes: etfs.filter(eyeManual).length,
  } });
  const slotN = Object.fromEntries(SLOTS.map((g) => [g, res.watch.filter((r) => r.slot === g).length]));
  const watchAfter = res.watch.length + res.protectedRows.length + res.kept_no_data.length + etfWatch;
  log(`Auswahl: ${SLOTS.map((g) => `${slotN[g]} ${SLOT_NAME[g]}`).join(' + ')} von ${res.places} freien Plätzen · geschützt ${res.protectedRows.length} · ETFs ${etfWatch} · ohne Daten ${res.kept_no_data.length} · neu ${res.enter.length} · raus ${res.leave.length} · nachgezogen ${res.pulled.length}`);
  log(`Obergrenzen: App ${sizeBefore} → ${res.total_after}/${RULES.caps.total} · Watchlist ${sizes.watch} → ${watchAfter}/${RULES.caps.watch} · Auge ${res.eyes_manual} von Hand + ${res.eyes.length} automatisch/${RULES.caps.eye} · über der Grenze ${res.overflow.length}`);

  // Alles, was die App verlässt, mit Grund und den beiden Werten für den Friedhof.
  const byId = new Map(all.map((c) => [c.id, c]));
  const trashItems = [
    ...drop.map(({ c, why, blocked }) => { const r = rowOf(c); return { id: c.id, bucket: c._bucket, symbol: c.symbol, exchange: c.exchange ?? '', name: r.name, reason: why, blocked, score: r.score, sub: r.sub, kind: 'hard' }; }),
    ...res.overflow.map((r) => ({ id: r.id, bucket: r.bucket, symbol: r.symbol, exchange: r.exchange, name: r.name, reason: whyOverflow(r), blocked: false, score: r.score, sub: r.sub, kind: 'cap' })),
  ];
  const toBury = (trash?.candidates ?? []).filter((c) => (startedAt - Date.parse(c._trash?.at ?? '')) / 864e5 >= RULES.trashDays);

  const errors = [];
  let tvWritten = 0;
  const moved = { in: 0, out: 0, pulled: 0, deleted: 0, archived: 0, trashed: 0, buried: 0, eyes_on: 0, eyes_off: 0 };
  if (live) {
    const step = async (label, fn) => { try { return await fn(); } catch (e) { errors.push(`${label}: ${e.message}`); log(`✗ ${label}: ${e.message}`); return null; } };
    // 1. Frische TV-Daten in die Buckets (vor dem Verschieben – die Daten wandern mit).
    for (const bucket of ['watch', 'inbox', 'archive']) {
      const ups = all.filter((c) => c._bucket === bucket && updates.has(c.id)).map((c) => ({ candidate_id: c.id, updates: updates.get(c.id) }));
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
    // Augen vor dem Abstieg entfernen, danach in der neuen Watchlist setzen.
    const eyes = async (list, on) => {
      let n = 0;
      const where = (r) => (on ? 'watch' : (r.bucket === 'watch' || res.enter.includes(r) ? 'watch' : r.bucket));
      for (const bucket of ['watch', 'archive', 'inbox']) {
        const ups = list.filter((r) => where(r) === bucket).map((r) => ({ candidate_id: r.id, updates: on ? { watch_flag: true, watch_src: 'auto', watch_at: startedAt.toISOString() } : { watch_flag: false, watch_src: null } }));
        if (ups.length) n += (await step(`Auge ${on ? 'setzen' : 'entfernen'}`, () => storage({ op: 'bulk_update_candidates', blob_type: bucket, updates: ups })))?.updated ?? 0;
      }
      return n;
    };
    moved.eyes_off = await eyes(res.eyes_off, false);
    moved.out = await move(res.leave, 'watch', 'archive');
    moved.archived = await move(res.toArchive, 'inbox', 'archive');
    moved.eyes_on = await eyes(res.eyes_on, true);
    // 3. Papierkorb, je Bucket ein Aufruf; Inbox-Dubletten eines vorhandenen Titels verschwinden ganz.
    for (const bucket of ['watch', 'inbox', 'archive']) {
      const items = trashItems.filter((t) => t.bucket === bucket).map(({ id, reason, blocked, score, sub }) => ({ id, reason, blocked, score, sub }));
      if (items.length) moved.trashed += (await step(`Papierkorb ${bucket}`, () => storage({ op: 'trash_candidates', blob_type: bucket, items })))?.trashed ?? 0;
    }
    if (inboxDupes.length) moved.deleted = (await step('Inbox-Dubletten löschen', () => storage({ op: 'delete_candidates', blob_type: 'inbox', candidate_ids: inboxDupes.map((c) => c.id) })))?.removed ?? 0;
    // 4. Papierkorb → Friedhof.
    if (toBury.length) moved.buried = (await step('Friedhof', () => storage({ op: 'bury_trash', older_than_days: RULES.trashDays })))?.buried ?? 0;
    log(`Geschrieben: TV-Daten ${tvWritten} · rein ${moved.in} · raus ${moved.out} · nachgezogen ${moved.pulled} · Inbox → Archiv ${moved.archived} · Papierkorb ${moved.trashed} · Friedhof ${moved.buried} · Auge +${moved.eyes_on}/−${moved.eyes_off} · Dubletten ${moved.deleted}${errors.length ? ` · ${errors.length} Fehler` : ''}`);
  }

  /* Bericht – kompakt, weil der market-Blob beim App-Start geladen wird. */
  const item = (r, why) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name, from: r.bucket, slot: r.slot ?? null, rank: r.rank ?? null, score: r.score, sub: r.sub, why });
  const short = (r) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name, score: r.score, sub: r.sub });
  const why = (w) => res.protectedRows.filter((r) => r.protect.includes(w)).length;
  const trashRow = ({ symbol, exchange, name, bucket, reason, blocked, score, sub }) => ({ symbol, exchange, name, from: bucket, why: reason, blocked, score, sub });
  const report = {
    day: startedAt.toISOString().slice(0, 10), at: startedAt.toISOString(), mode, applied: live && !errors.length, trigger: process.env.TRIGGER === 'manual' ? 'manual' : 'schedule',
    rules: { version: RULES.version, caps: RULES.caps, trashDays: RULES.trashDays },
    universe: { ...sizes, before: sizeBefore, stocks: rows.length, scored, etfs: etfs.length },
    after: { total: res.total_after, watch: watchAfter, eye: res.eyes_manual + res.eyes.length, places: res.places, etf_watch: etfWatch },
    data: { tv: updates.size, tv_total: all.length, ls_checked: todo.length, ls_missing: lsMissing },
    protected: { count: res.protectedRows.length, star: why('Stern'), eye: why('Auge'), alarm: why('Alarm') },
    slots: slotN, threshold: res.cutoff,
    enter: res.enter.map((r) => item(r, whyEnter(r))),
    leave: [...res.leave].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map((r) => item(r, whyLeave(r))),
    pulled: res.pulled.map((r) => item(r, `Geschützt: ${r.protect.join(', ')}`)),
    eyes: { manual: res.eyes_manual, auto: res.eyes.length, on: res.eyes_on.map(short), off: res.eyes_off.map(short) },
    kept_no_data: res.kept_no_data.map(short),
    inbox: { checked: inboxCheck.length, archived: res.toArchive.length, archived_items: res.toArchive.map(short), dupes: inboxDupes.length,
      waiting: waiting.map(({ c, why: w }) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, from: 'inbox', why: w })) },
    trash: { count: trashItems.length, hard: trashItems.filter((t) => t.kind === 'hard').map(trashRow), cap: trashItems.filter((t) => t.kind === 'cap').map(trashRow),
      excluded_protected: exclProtected.map(({ c, why: w }) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, from: c._bucket, why: w })) },
    buried: live ? moved.buried : toBury.length,
    buried_items: toBury.map((c) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: c.name ?? c.symbol, score: c._trash?.score ?? null, sub: c._trash?.sub ?? null, why: c._trash?.reason ?? '' })),
    selection: res.watch.map((r) => ({ symbol: r.symbol, exchange: r.exchange, name: r.name, slot: r.slot, rank: r.rank, score: r.score, sub: r.sub, new: r.bucket !== 'watch' })),
    moved: live ? moved : null, errors,
  };
  const printSummary = () => {
    const v = (r) => `${String(r.score ?? '–').padStart(3)}/${String(r.sub ?? '–').padStart(3)}`;
    const line = (r) => `  ${String(r.symbol).padEnd(7)} ${String(r.name).slice(0, 26).padEnd(26)} ${String(r.from ?? r.bucket ?? '').padEnd(7)} ${v(r)}  ${r.why ?? r.reason ?? ''}`;
    log('\nWerte jeweils Score/Substanz');
    for (const [label, list] of [['Neu in der Watchlist', report.enter], ['Ins Archiv', report.leave], ['Auge neu', report.eyes.on], ['Auge weg', report.eyes.off],
      ['Papierkorb, harte Kriterien', report.trash.hard], ['Papierkorb, Obergrenze', report.trash.cap], ['Wartet in der Inbox', report.inbox.waiting], ['Ausgeschlossen, aber geschützt', report.trash.excluded_protected]]) {
      log(`\n${label} (${list.length}):`); list.forEach((r) => log(line(r)));
    }
    log(`\nInbox → Archiv: ${report.inbox.archived} · Friedhof fällig: ${toBury.length}${live ? '' : ' (Probelauf, nichts verschoben)'}`);
    const want = new Set((process.env.DIAG_SYMBOLS ?? '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean));
    for (const r of rows.filter((x) => want.has(String(x.symbol).toUpperCase()))) log(`DIAG ${JSON.stringify({ ...r, name: byId.get(r.id)?.name })}`);
  };
  if (process.env.NO_REPORT) { log('Bericht nicht gespeichert (NO_REPORT).'); return printSummary(); }
  /* Jeder scharfe Lauf behält seinen Bericht (auch mehrere am Tag); ein Probelauf ersetzt nur ältere Probeläufe desselben Tages. */
  const cur = (await storage({ op: 'read', blob_type: 'market' })) ?? {};
  const old = (cur.auto_rotation?.reports ?? []).filter((r) => r.mode === 'live' || r.day !== report.day).map(({ selection, ...r }) => r);   // Auswahl nur im neuesten Bericht
  const reports = [report, ...old].sort((a, b) => (String(a.at ?? a.day) < String(b.at ?? b.day) ? 1 : -1)).slice(0, KEEP_REPORTS);
  await storage({ op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), auto_rotation: { ...(cur.auto_rotation ?? {}), mode: cur.auto_rotation?.mode === 'live' ? 'live' : 'dry', reports } } });
  log(`✓ Bericht ${report.day} gespeichert (${JSON.stringify(report).length} Zeichen, ${reports.length} Berichte)`);
  printSummary();
  if (errors.length) process.exit(1);
}

main().catch((e) => { log(`✗ ${e.stack ?? e.message}`); process.exit(1); });
