/**
 * Sperrliste sofort anwenden: alle Treffer aus Watchlist, Inbox, Archiv und Export in den Papierkorb, dauerhaft gesperrt.
 * Sonst erledigt das die nächtliche Auto-Rotation. Geschützte Titel (Stern/Auge von Hand/Alarm) werden nur genannt.
 * Ohne CONFIRM=1 nur Anzeige. Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, CONFIRM
 */
import { fetchMerklisteEntries, applyMerklisteEntries } from '../../ui/lib/merkliste-import.js';
import { loadExclusions, excludedBy } from '../auto-rotation/hard-filter.mjs';
import { protectionOf } from '../auto-rotation/select.mjs';

const auth = { backendUrl: process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, ''), secret: process.env.DISCOVERY_SECRET };
const confirm = process.env.CONFIRM === '1';
async function storage(body) {
  const res = await fetch(`${auth.backendUrl}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`);
  return j.data ?? j;
}
const excl = loadExclusions();
const mk = await fetchMerklisteEntries(auth).catch(() => null);
if (!mk) { console.log('✗ Merkliste nicht lesbar (Stern-Schutz fehlt), nichts verändert.'); process.exit(1); }
for (const blob_type of ['watch', 'inbox', 'archive', 'export']) {
  const list = (await storage({ op: 'read', blob_type }))?.candidates ?? [];
  applyMerklisteEntries(list, mk);
  const items = [];
  for (const c of list) {
    const ex = excludedBy(c, excl);
    if (!ex) continue;
    const prot = protectionOf(c);
    console.log(`${blob_type.padEnd(8)} ${`${c.symbol}:${c.exchange}`.padEnd(16)} ${String(c.name ?? '').slice(0, 40).padEnd(40)} ${ex.group} (${ex.sub_sector})${prot.length ? ` · GESCHÜTZT: ${prot.join(', ')}` : ''}`);
    if (!prot.length) items.push({ id: c.id, reason: `Ausgeschlossen: ${ex.group} (${ex.sub_sector})`, blocked: true });
  }
  if (!items.length || !confirm) { console.log(`${blob_type}: ${items.length} Treffer von ${list.length}`); continue; }
  const r = await storage({ op: 'trash_candidates', blob_type, items });
  console.log(`✓ ${blob_type}: ${r.trashed} in den Papierkorb und gesperrt, ${list.length - r.trashed} bleiben`);
}
