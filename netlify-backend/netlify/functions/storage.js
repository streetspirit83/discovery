/**
 * Netlify Function: storage
 * POST /api/storage – CRUD for discovery blobs
 *
 * All ops require header x-discovery-secret matching env DISCOVERY_SECRET.
 */

import { getStore } from '@netlify/blobs';
import { trashInto, takeFromTrash, bury, lockedKeys } from './lib/trash.js';
import { liftBars, patchBars, copyToBars, cutFromList, pasteToList } from '../../../ui/lib/bars-store.js';

const BLOB_NAMES = {
  inbox: 'discovery-inbox',
  archive: 'discovery-archive',
  export: 'discovery-export',
  watch: 'discovery-watch',
  review: 'discovery-review',
  monitor: 'discovery-monitor',
  market: 'discovery-market',
  analyst: 'discovery-analyst',
  scout: 'discovery-scout',
  scout_events: 'discovery-scout-events',
  views: 'discovery-views',
  trash: 'discovery-trash',
  graveyard: 'discovery-graveyard',
  dynamics: 'discovery-dynamics',
  bars: 'discovery-bars',
};

/* Der review-Blob führt keine Kandidaten, sondern Tages-Briefings der
   Cowork-Triage (Ringpuffer über 30 Tage). Er hängt deshalb nur an den ops
   read und write; append/update/move ergeben für ihn keinen Sinn.
   Ebenso der market-Blob: die Marktbriefings der Tagesauswertung (Claude auf
   „Go“, geschrieben über die Action market-briefing.yml, angezeigt im
   Briefing-Modal der App). */
const BRIEFING_BLOBS = new Set(['review', 'market']);

/* Der monitor-Blob hält den Vortagszustand des täglichen Monitor-Berichts
   (tools/monitor-report): je Titel die Score-Tagesreihe, damit die Deltas auch
   für Archiv-Titel funktionieren, die die App nie auffrischt. Nur read/write.
   Ebenso der analyst-Blob: Analystenaktionen je Titel und der Konsens-Vergleichswert,
   und die Blobs des Analysten-Scouts (tools/upgrade-scout): `scout` = Modus und Tagesberichte (klein, liest
   die App), `scout_events` = gesammelte Ereignisse (gross, liest nur die Action). */
/* `views`: Ansichts-Zähler der App (lib/view-tracker.js) {views: {"SYM:BÖRSE": [Anzahl, zuletzt]}}, damit
   gesehen/ungesehen auf allen Geräten gleich ist (seit 08.12.2026). Die App führt beim Schreiben zusammen. */
/* `dynamics`: Zeitstände der Dynamik-Karte (ui/lib/dyn-stands.js), geschrieben von tools/dynamics/run.mjs und „Aktualisieren“ im Briefing. */
/* `bars`: Tageskerzen je Titel (ui/lib/bars-store.js), seit 31.12.2026 getrennt von den Listen. Ändern nur über `patch_bars` oder `swing_analysis` in den Update-Ops. */
const STATE_BLOBS = new Set(['monitor', 'analyst', 'scout', 'scout_events', 'views', 'graveyard', 'dynamics', 'bars']);
const LISTS = ['inbox', 'archive', 'export', 'watch'];

// Tombstone list: symbol:exchange keys of candidates the user hard-deleted
// from the inbox. Keeps the scheduled adapters from re-adding them WITHOUT
// polluting the archive bucket (which is reserved for manual dismissals).
const TOMBSTONE_KEY = 'discovery-tombstone';
async function readTombstone(store) {
  try {
    const data = await store.get(TOMBSTONE_KEY, { type: 'json' });
    return Array.isArray(data?.keys) ? data.keys : [];
  } catch {
    return [];
  }
}
async function writeTombstone(store, keys) {
  await store.setJSON(TOMBSTONE_KEY, { updated_at: new Date().toISOString(), keys });
}

// Server-side config blob (screener presets etc.) – synced across devices.
const CONFIG_KEY = 'discovery-config';
function emptyConfig() {
  return {
    schema_version: 'discovery-config-1.0',
    updated_at: new Date().toISOString(),
    presets: [],
    alerts_muted: false,
  };
}

function log(level, msg, data = {}) {
  process.stdout.write(
    JSON.stringify({ level, msg, ts: new Date().toISOString(), ...data }) + '\n',
  );
}

function emptyBlob(blobType) {
  const doc = {
    schema_version: 'discovery-1.0',
    blob_type: blobType,
    updated_at: new Date().toISOString(),
  };
  if (BRIEFING_BLOBS.has(blobType)) doc.briefings = [];
  else if (STATE_BLOBS.has(blobType)) doc.snapshots = {};
  else doc.candidates = [];
  return doc;
}

function respond(statusCode, body) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-discovery-secret',
    },
  });
}

/* Antwort, deren `data` schon als JSON-Text vorliegt: der Blob wird unverändert
   durchgereicht statt geparst und neu serialisiert (bei 8 MB spürbar Serverzeit). */
function respondRaw(statusCode, json) {
  return new Response(json, {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-discovery-secret',
    },
  });
}

async function readBlobDoc(store, blobType) {
  try {
    const data = await store.get(BLOB_NAMES[blobType], { type: 'json' });
    return data ?? emptyBlob(blobType);
  } catch {
    return emptyBlob(blobType);
  }
}

async function writeBlobDoc(store, blobType, doc) {
  doc.updated_at = new Date().toISOString();
  await store.setJSON(BLOB_NAMES[blobType], doc);
}

/* Kerzen-Speicher ändern. Er muss lesbar sein: `readBlobDoc` liefert bei einem Lesefehler einen leeren Blob, der beim Schreiben alle Kerzen löschte. */
async function readBars(store) {
  const data = await store.get(BLOB_NAMES.bars, { type: 'json' });
  return data ?? { schema_version: 'discovery-bars-1.0', blob_type: 'bars', bars: {} };
}
async function liftInto(store, doc, ups) {
  const r = liftBars(doc, ups);
  if (r.items) { const b = await readBars(store); patchBars(b, r.items); await writeBlobDoc(store, 'bars', b); }
  return r.ups;
}

export default async function handler(req) {
  // CORS preflight – return 200 + null body (204 with body is invalid HTTP)
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, x-discovery-secret',
      },
    });
  }

  if (req.method !== 'POST') {
    return respond(405, { ok: false, error: 'Method not allowed' });
  }

  // Auth
  const secret = req.headers.get('x-discovery-secret');
  if (!secret || secret !== process.env.DISCOVERY_SECRET) {
    log('warn', 'storage: unauthorized request');
    return respond(401, { ok: false, error: 'Unauthorized' });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return respond(400, { ok: false, error: 'Invalid JSON body' });
  }

  const { op, blob_type: blobType } = body;

  if (!op) {
    return respond(400, { ok: false, error: 'Missing op' });
  }

  if ((BRIEFING_BLOBS.has(blobType) || STATE_BLOBS.has(blobType)) && op !== 'read' && op !== 'write') {
    return respond(400, {
      ok: false,
      error: `blob_type ${blobType} supports read and write only`,
    });
  }

  const store = getStore({ name: 'discovery-data', consistency: 'strong' });

  // --- op: read_config ---
  if (op === 'read_config') {
    log('info', 'storage: read_config');
    let doc;
    try {
      doc = await store.get(CONFIG_KEY, { type: 'json' });
    } catch {
      doc = null;
    }
    return respond(200, { ok: true, data: doc ?? emptyConfig() });
  }

  // --- op: write_config ---
  if (op === 'write_config') {
    const { config } = body;
    if (!config || typeof config !== 'object') {
      return respond(400, { ok: false, error: 'Missing config' });
    }
    // Merge with existing so a partial write (e.g. only alerts_muted from the
    // Alert-Overview) doesn't clobber presets, and vice-versa.
    let existing;
    try { existing = await store.get(CONFIG_KEY, { type: 'json' }); } catch { existing = null; }
    existing = existing ?? emptyConfig();
    const doc = {
      schema_version: 'discovery-config-1.0',
      presets: Array.isArray(config.presets) ? config.presets : (existing.presets ?? []),
      alerts_muted: typeof config.alerts_muted === 'boolean' ? config.alerts_muted : (existing.alerts_muted ?? false),
      updated_at: new Date().toISOString(),
    };
    await store.setJSON(CONFIG_KEY, doc);
    log('info', 'storage: write_config', { presets: doc.presets.length, alerts_muted: doc.alerts_muted });
    return respond(200, { ok: true });
  }

  // --- op: read_ls_history (nightly LS intraday snapshots, 10-day rolling) ---
  if (op === 'read_ls_history') {
    let doc;
    try { doc = await store.get('discovery-ls-history', { type: 'json' }); } catch { doc = null; }
    return respond(200, { ok: true, data: doc ?? { history: {}, updated_at: null } });
  }

  // --- op: read ---
  if (op === 'read') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    log('info', 'storage: read', { blobType });
    /* Mit `etag` (vom letzten Lesen) fragt der Client nur nach, ob sich der Blob
       geändert hat: unverändert → kurze Antwort ohne Daten, sonst der volle Blob. */
    const etag = typeof body.etag === 'string' && body.etag ? body.etag : undefined;
    let r = null;
    try { r = await store.getWithMetadata(BLOB_NAMES[blobType], { type: 'text', etag }); } catch { r = null; }
    if (r && etag && r.data == null) {
      return respond(200, { ok: true, unchanged: true, etag: r.etag ?? etag });
    }
    const text = r?.data || JSON.stringify(emptyBlob(blobType));
    return respondRaw(200, `{"ok":true,"etag":${JSON.stringify(r?.etag ?? null)},"data":${text}}`);
  }

  // --- op: write ---
  if (op === 'write') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const { blob } = body;
    if (!blob) return respond(400, { ok: false, error: 'Missing blob' });
    log('info', 'storage: write', { blobType });
    await writeBlobDoc(store, blobType, blob);
    return respond(200, { ok: true });
  }

  // --- op: append_candidate ---
  if (op === 'append_candidate') {
    const { candidate } = body;
    if (!candidate) return respond(400, { ok: false, error: 'Missing candidate' });
    if (!candidate.symbol) {
      return respond(400, { ok: false, error: 'candidate.symbol is required' });
    }

    const sym = candidate.symbol.toUpperCase();
    const exch = (candidate.exchange || 'UNKNOWN').toUpperCase();
    candidate.exchange = exch; // normalise before writing

    // Inbox is a raw capture: always add, never merge or skip on import.
    // Dedup/merge happens only when a candidate is moved to archive/watch/export.
    const inbox = await readBlobDoc(store, 'inbox');
    inbox.candidates.push(candidate);
    await writeBlobDoc(store, 'inbox', inbox);
    log('info', 'storage: append_candidate added', { sym, exch, id: candidate.id });
    return respond(200, { ok: true, action: 'added', id: candidate.id });
  }

  // --- op: append_candidates (bulk, atomic single write) ---
  if (op === 'append_candidates') {
    const { candidates } = body;
    if (!Array.isArray(candidates) || candidates.length === 0) {
      return respond(400, { ok: false, error: 'Missing or empty candidates array' });
    }

    // Bulk path is used by the scheduled adapters (run daily). It keeps
    // dedup + tombstone-skip so repeated daily runs don't pile up duplicates
    // or resurrect dismissed values. The manual UI import uses the singular
    // append_candidate op, which always adds.
    const [archiveDoc, exportDoc, watchDoc, inbox, trashDoc, graveDoc] = await Promise.all([
      readBlobDoc(store, 'archive'),
      readBlobDoc(store, 'export'),
      readBlobDoc(store, 'watch'),
      readBlobDoc(store, 'inbox'),
      readBlobDoc(store, 'trash'),
      readBlobDoc(store, 'graveyard'),
    ]);

    const tombstoneKeys = new Set(await readTombstone(store));
    const archiveKeys = new Set([
      ...archiveDoc.candidates.map((c) => `${c.symbol.toUpperCase()}:${c.exchange.toUpperCase()}`),
      ...tombstoneKeys,
      ...lockedKeys(trashDoc, graveDoc, Date.now()),   // Papierkorb und Friedhof
    ]);
    const exportKeys  = new Set([
      ...exportDoc.candidates.map((c) => `${c.symbol.toUpperCase()}:${c.exchange.toUpperCase()}`),
      ...watchDoc.candidates.map((c)  => `${c.symbol.toUpperCase()}:${c.exchange.toUpperCase()}`),
    ]);
    const inboxMap    = new Map(inbox.candidates.map((c) => [`${c.symbol.toUpperCase()}:${c.exchange.toUpperCase()}`, c]));

    const now = new Date().toISOString();
    const results = [];

    for (const candidate of candidates) {
      if (!candidate.symbol) {
        results.push({ action: 'error', error: 'Missing symbol' });
        continue;
      }
      const sym  = candidate.symbol.toUpperCase();
      const exch = (candidate.exchange || 'UNKNOWN').toUpperCase();
      candidate.exchange = exch; // normalise before writing
      const key  = `${sym}:${exch}`;

      if (archiveKeys.has(key) || exportKeys.has(key)) {
        log('info', 'storage: bulk skipped (tombstoned)', { sym, exch });
        results.push({ action: 'skipped' });
        continue;
      }

      const existing = inboxMap.get(key);
      if (existing) {
        existing.sources.push(...(candidate.sources ?? []));
        existing.last_updated_at = now;
        log('info', 'storage: bulk merged', { sym, exch, id: existing.id });
        results.push({ action: 'merged', id: existing.id });
      } else {
        inbox.candidates.push(candidate);
        inboxMap.set(key, candidate);
        log('info', 'storage: bulk added', { sym, exch, id: candidate.id });
        results.push({ action: 'added', id: candidate.id });
      }
    }

    await writeBlobDoc(store, 'inbox', inbox);
    log('info', 'storage: append_candidates done', {
      total: candidates.length,
      added:   results.filter((r) => r.action === 'added').length,
      merged:  results.filter((r) => r.action === 'merged').length,
      skipped: results.filter((r) => r.action === 'skipped').length,
    });
    return respond(200, { ok: true, results });
  }

  // --- op: bulk_update_candidates (atomic single read-modify-write) ---
  if (op === 'bulk_update_candidates') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const { updates } = body; // [{ candidate_id, updates }]
    if (!Array.isArray(updates) || updates.length === 0) {
      return respond(400, { ok: false, error: 'Missing or empty updates array' });
    }

    const doc = await readBlobDoc(store, blobType);
    const lifted = await liftInto(store, doc, updates);
    const idxMap = new Map(doc.candidates.map((c, i) => [c.id, i]));
    const now = new Date().toISOString();
    let updated = 0;

    for (const { candidate_id: candidateId, updates: candidateUpdates } of lifted) {
      const idx = idxMap.get(candidateId);
      if (idx === undefined) continue;
      doc.candidates[idx] = {
        ...doc.candidates[idx],
        ...candidateUpdates,
        id: doc.candidates[idx].id,
        last_updated_at: now,
      };
      updated++;
    }

    await writeBlobDoc(store, blobType, doc);
    log('info', 'storage: bulk_update_candidates', { blobType, updated });
    return respond(200, { ok: true, updated });
  }

  // --- op: update_candidate ---
  if (op === 'update_candidate') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const { candidate_id: candidateId, updates } = body;
    if (!candidateId) return respond(400, { ok: false, error: 'Missing candidate_id' });
    if (!updates) return respond(400, { ok: false, error: 'Missing updates' });

    const doc = await readBlobDoc(store, blobType);
    const idx = doc.candidates.findIndex((c) => c.id === candidateId);
    if (idx === -1) {
      return respond(404, { ok: false, error: `Candidate ${candidateId} not found in ${blobType}` });
    }
    const [lifted] = await liftInto(store, doc, [{ candidate_id: candidateId, updates }]);

    doc.candidates[idx] = {
      ...doc.candidates[idx],
      ...lifted.updates,
      id: doc.candidates[idx].id, // never overwrite id
      last_updated_at: new Date().toISOString(),
    };
    await writeBlobDoc(store, blobType, doc);
    log('info', 'storage: update_candidate', { blobType, candidateId });
    return respond(200, { ok: true, id: candidateId });
  }

  // --- op: delete_candidate ---
  if (op === 'delete_candidate') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const { candidate_id: candidateId } = body;
    if (!candidateId) return respond(400, { ok: false, error: 'Missing candidate_id' });

    const doc = await readBlobDoc(store, blobType);
    const idx = doc.candidates.findIndex((c) => c.id === candidateId);
    if (idx === -1) {
      return respond(404, { ok: false, error: `Candidate ${candidateId} not found in ${blobType}` });
    }

    doc.candidates.splice(idx, 1);
    await writeBlobDoc(store, blobType, doc);
    log('info', 'storage: delete_candidate', { blobType, candidateId });
    return respond(200, { ok: true, id: candidateId });
  }

  // --- op: delete_and_tombstone (bulk hard-delete + re-add-Schutz ohne Archiv) ---
  // Ersetzt das frühere „Inbox-Löschen = ins Archiv verschieben": löscht die
  // Kandidaten wirklich und merkt sich nur ihren Symbol:Exchange-Schlüssel als
  // Tombstone, damit die geplanten Adapter sie nicht neu anlegen. Das Archiv
  // bleibt sauber (nur manuell verworfene Werte).
  if (op === 'delete_and_tombstone') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const ids = body.candidate_ids;
    if (!Array.isArray(ids) || !ids.length) return respond(400, { ok: false, error: 'Missing candidate_ids' });

    const doc = await readBlobDoc(store, blobType);
    const idSet = new Set(ids);
    const removed = doc.candidates.filter((c) => idSet.has(c.id));
    doc.candidates = doc.candidates.filter((c) => !idSet.has(c.id));

    const tomb = new Set(await readTombstone(store));
    for (const c of removed) {
      if (c.symbol && c.exchange) tomb.add(`${c.symbol.toUpperCase()}:${c.exchange.toUpperCase()}`);
    }
    await writeBlobDoc(store, blobType, doc);
    await writeTombstone(store, [...tomb]);
    log('info', 'storage: delete_and_tombstone', { blobType, requested: ids.length, removed: removed.length });
    return respond(200, { ok: true, removed: removed.length });
  }

  // --- op: delete_candidates (bulk: ein Read + ein Write statt N Roundtrips) ---
  if (op === 'delete_candidates') {
    if (!blobType || !BLOB_NAMES[blobType]) {
      return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    }
    const ids = body.candidate_ids;
    if (!Array.isArray(ids) || !ids.length) return respond(400, { ok: false, error: 'Missing candidate_ids' });

    const doc = await readBlobDoc(store, blobType);
    const idSet = new Set(ids);
    const before = doc.candidates.length;
    doc.candidates = doc.candidates.filter((c) => !idSet.has(c.id));
    const removed = before - doc.candidates.length;
    await writeBlobDoc(store, blobType, doc);
    log('info', 'storage: delete_candidates', { blobType, requested: ids.length, removed });
    return respond(200, { ok: true, removed });
  }

  // --- op: trash_candidates (Papierkorb statt Löschen, lib/trash.js) ---
  // Erst den Papierkorb schreiben, dann den Bucket: Bricht es dazwischen ab, ist der Titel doppelt statt verloren.
  if (op === 'trash_candidates') {
    if (!['inbox', 'archive', 'export', 'watch'].includes(blobType)) return respond(400, { ok: false, error: `Unknown blob_type: ${blobType}` });
    const { items } = body;   // [{ id, reason, blocked, score, sub }]
    if (!Array.isArray(items) || !items.length) return respond(400, { ok: false, error: 'Missing items' });
    const [fromDoc, trashDoc] = await Promise.all([readBlobDoc(store, blobType), readBlobDoc(store, 'trash')]);
    const trashed = trashInto(fromDoc, trashDoc, blobType, items, new Date().toISOString());
    if (trashed) {
      await writeBlobDoc(store, 'trash', trashDoc);
      await writeBlobDoc(store, blobType, fromDoc);
    }
    log('info', 'storage: trash_candidates', { blobType, requested: items.length, trashed });
    return respond(200, { ok: true, trashed });
  }

  // --- op: restore_candidates (aus dem Papierkorb zurück) ---
  if (op === 'restore_candidates') {
    const ids = body.candidate_ids;
    if (!Array.isArray(ids) || !ids.length) return respond(400, { ok: false, error: 'Missing candidate_ids' });
    const trashDoc = await readBlobDoc(store, 'trash');
    const back = takeFromTrash(trashDoc, ids, new Date().toISOString());
    for (const to of ['watch', 'archive']) {
      const part = back.filter((b) => b.to === to);
      if (!part.length) continue;
      const doc = await readBlobDoc(store, to);
      const have = new Set(doc.candidates.map((c) => c.id));
      doc.candidates.push(...part.map((b) => b.candidate).filter((c) => !have.has(c.id)));
      await writeBlobDoc(store, to, doc);
    }
    await writeBlobDoc(store, 'trash', trashDoc);
    log('info', 'storage: restore_candidates', { requested: ids.length, restored: back.length });
    return respond(200, { ok: true, restored: back.map((b) => ({ id: b.candidate.id, to: b.to })) });
  }

  // --- op: bury_trash (Papierkorb → Friedhof, minimale Daten) ---
  if (op === 'bury_trash') {
    const days = Number(body.older_than_days);
    if (!Number.isFinite(days) || days < 0) return respond(400, { ok: false, error: 'Missing older_than_days' });
    const [trashDoc, graveDoc] = await Promise.all([readBlobDoc(store, 'trash'), readBlobDoc(store, 'graveyard')]);
    const buried = bury(trashDoc, graveDoc, days, Date.now());
    if (buried) {
      await writeBlobDoc(store, 'graveyard', graveDoc);
      await writeBlobDoc(store, 'trash', trashDoc);
    }
    log('info', 'storage: bury_trash', { days, buried });
    return respond(200, { ok: true, buried });
  }

  // --- op: move_candidates (bulk: je ein Read/Write pro Blob für alle IDs) ---
  if (op === 'move_candidates') {
    const { candidate_ids: ids, from_blob: fromBlob, to_blob: toBlob } = body;
    if (!Array.isArray(ids) || !ids.length) return respond(400, { ok: false, error: 'Missing candidate_ids' });
    if (!fromBlob || !BLOB_NAMES[fromBlob]) return respond(400, { ok: false, error: `Unknown from_blob: ${fromBlob}` });
    if (!toBlob || !BLOB_NAMES[toBlob]) return respond(400, { ok: false, error: `Unknown to_blob: ${toBlob}` });

    const fromDoc = await readBlobDoc(store, fromBlob);
    const toDoc = await readBlobDoc(store, toBlob);
    const idSet = new Set(ids);
    const moving = fromDoc.candidates.filter((c) => idSet.has(c.id));
    fromDoc.candidates = fromDoc.candidates.filter((c) => !idSet.has(c.id));

    const now = new Date().toISOString();
    for (const candidate of moving) {
      candidate.last_updated_at = now;
      const dupIdx = toDoc.candidates.findIndex(
        (c) => c.symbol.toUpperCase() === candidate.symbol.toUpperCase() &&
               c.exchange.toUpperCase() === candidate.exchange.toUpperCase(),
      );
      if (dupIdx !== -1) {
        // Already in target – merge sources, don't duplicate
        toDoc.candidates[dupIdx].sources.push(...(candidate.sources ?? []));
        toDoc.candidates[dupIdx].last_updated_at = now;
      } else {
        toDoc.candidates.push(candidate);
      }
    }

    await writeBlobDoc(store, fromBlob, fromDoc);
    await writeBlobDoc(store, toBlob, toDoc);
    log('info', 'storage: move_candidates', { fromBlob, toBlob, requested: ids.length, moved: moving.length });
    return respond(200, { ok: true, moved: moving.length });
  }

  // --- op: move_candidate ---
  if (op === 'move_candidate') {
    const { candidate_id: candidateId, from_blob: fromBlob, to_blob: toBlob } = body;
    if (!candidateId) return respond(400, { ok: false, error: 'Missing candidate_id' });
    if (!fromBlob || !BLOB_NAMES[fromBlob]) return respond(400, { ok: false, error: `Unknown from_blob: ${fromBlob}` });
    if (!toBlob || !BLOB_NAMES[toBlob]) return respond(400, { ok: false, error: `Unknown to_blob: ${toBlob}` });

    const fromDoc = await readBlobDoc(store, fromBlob);
    const idx = fromDoc.candidates.findIndex((c) => c.id === candidateId);
    if (idx === -1) {
      return respond(404, { ok: false, error: `Candidate ${candidateId} not found in ${fromBlob}` });
    }

    const [candidate] = fromDoc.candidates.splice(idx, 1);
    candidate.last_updated_at = new Date().toISOString();

    const toDoc = await readBlobDoc(store, toBlob);
    const dupIdx = toDoc.candidates.findIndex(
      (c) => c.symbol.toUpperCase() === candidate.symbol.toUpperCase() &&
             c.exchange.toUpperCase() === candidate.exchange.toUpperCase(),
    );
    if (dupIdx !== -1) {
      // Already in target – merge sources, don't duplicate
      toDoc.candidates[dupIdx].sources.push(...(candidate.sources ?? []));
      toDoc.candidates[dupIdx].last_updated_at = candidate.last_updated_at;
    } else {
      toDoc.candidates.push(candidate);
    }

    await writeBlobDoc(store, fromBlob, fromDoc);
    await writeBlobDoc(store, toBlob, toDoc);

    log('info', 'storage: move_candidate', { candidateId, fromBlob, toBlob });
    return respond(200, { ok: true, id: candidateId });
  }

  // --- op: patch_bars (Kerzen je Titel setzen; `keep` = nur diese IDs behalten) ---
  if (op === 'patch_bars') {
    const { items, keep } = body;
    if (!items || typeof items !== 'object') return respond(400, { ok: false, error: 'Missing items' });
    const doc = await readBars(store), updated = patchBars(doc, items);
    let pruned = 0;
    if (Array.isArray(keep) && keep.length) { const k = new Set(keep); for (const id of Object.keys(doc.bars)) if (!k.has(id)) { delete doc.bars[id]; pruned++; } }
    await writeBlobDoc(store, 'bars', doc);
    log('info', 'storage: patch_bars', { updated, pruned });
    return respond(200, { ok: true, updated, pruned });
  }

  // --- op: migrate_bars (Umzug der Kerzen: backup → copy → cut, zurück mit paste) ---
  if (op === 'migrate_bars') {
    const { step, list } = body;
    if (!LISTS.includes(list)) return respond(400, { ok: false, error: `Unknown list: ${list}` });
    const text = await store.get(BLOB_NAMES[list], { type: 'text' });
    if (!text) return respond(200, { ok: true, n: 0, empty: true });
    if (step === 'backup') {
      const key = `backup-${String(body.name ?? 'bars').replace(/[^a-z0-9-]/gi, '')}-${BLOB_NAMES[list]}`;
      await store.set(key, text);
      const back = await store.get(key, { type: 'text' });
      return respond(back === text ? 200 : 500, { ok: back === text, key, size: text.length });
    }
    const doc = JSON.parse(text), bars = await readBars(store);
    let n;
    if (step === 'copy') { n = copyToBars(doc, bars); await writeBlobDoc(store, 'bars', bars); }
    else if (step === 'cut') { copyToBars(doc, bars); await writeBlobDoc(store, 'bars', bars); n = cutFromList(doc, bars); await writeBlobDoc(store, list, doc); }
    else if (step === 'paste') { n = pasteToList(doc, bars); await writeBlobDoc(store, list, doc); }
    else return respond(400, { ok: false, error: `Unknown step: ${step}` });
    log('info', 'storage: migrate_bars', { step, list, n });
    return respond(200, { ok: true, n });
  }

  return respond(400, { ok: false, error: `Unknown op: ${op}` });
}