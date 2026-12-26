/**
 * Zeitstand der Dynamik (seit 25.12.2026) — I/O. Logik in ui/lib/dyn-stands.js, Werte aus ui/lib/live-dynamics.js.
 *
 * Speichert je Lauf, wo jeder Titel aus Watchlist, Archiv, Export und Inbox gerade steht (stärker/schwächer als der Markt, Volumen). Die App
 * zeichnet daraus Pfeile, Fahrplan und Trends (Briefing › Heute). Kurse holt der Lauf direkt bei TradingView, Netlify kostet nur fünf Lesezugriffe
 * und ein Schreiben. Unveränderte Werte (kein Handel) ergeben keinen neuen Stand. Keine KI, keine Kandidaten-Blobs werden beschrieben.
 *
 * Zeiten (seit 26.12.2026, Vorgabe David): 15 und 20 Uhr Berlin. Den Takt gibt die Netlify-Funktion `dynamics-cron.js` vor (GitHub-Zeitpläne starten oft Stunden
 * zu spät), der GitHub-Zeitplan ist Reserve. Je Fenster (`slotOf`) gibt es einen Stand; wer zu früh kommt oder ihn schon vorfindet, endet ohne Abruf.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; optional DRY_RUN=1 (nur rechnen und ausgeben), FORCE=1 (Fenster ignorieren).
 */
import { pathToFileURL } from 'node:url';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { loadDynamics, dynOf, dynKey } from '../../ui/lib/live-dynamics.js';
import { packStand, addStand, stageOf, STAGES, currentOnly, slotOf, slotDone, timeLabel, dayOf } from '../../ui/lib/dyn-stands.js';
import { isNyseTradingDay, isXetraTradingDay } from '../../ui/lib/market-calendar.js';
import { isEtf } from '../../ui/lib/instrument-type.js';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const env = (k) => { const v = process.env[k]; if (!v) throw new Error(`Env ${k} fehlt`); return v; };

async function storage(auth, body) {
  const res = await fetchRetry(`${auth.backendUrl}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify(body) },
    { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type}` });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`);
  return j.data;
}

/** Kandidaten → Stand (je Titel einmal, ohne ETFs). */
export async function standOf(cands, { at = new Date().toISOString(), src = 'auto', slot = null } = {}) {
  const uni = [...new Map(cands.filter((c) => c?.symbol && !isEtf(c)).map((c) => [dynKey(c), c])).values()];
  const r = await loadDynamics({ direct: true }, uni, { force: true });
  const all = uni.map((c) => { const d = dynOf(c) ?? {}; return { key: dynKey(c), ...d, rel: d.vol }; }).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.rel));
  const { day, points, closed, pre } = currentOnly(all);
  return { stand: packStand(points, at, src, { day, ...(slot ? { slot } : {}), ...(pre ? { pre } : {}), ...(closed ? { closed } : {}) }), points, total: uni.length, all: all.length, closed, pre, failed: r.failed, error: r.error };
}

async function main() {
  const auth = { backendUrl: env('DISCOVERY_BACKEND_URL').replace(/\/$/, ''), secret: env('DISCOVERY_SECRET') };
  const read = (blob_type) => storage(auth, { op: 'read', blob_type });
  const slot = slotOf(), dry = process.env.DRY_RUN === '1', force = process.env.FORCE === '1' || dry;
  if (!force) {
    const o = [isXetraTradingDay(dayOf(Date.now())), isNyseTradingDay(dayOf(Date.now()))];
    if (!o.some(Boolean)) { console.log('Kein Handelstag – Ende.'); return; }
    if (!slot) { console.log(`Berlin ${timeLabel(Date.now())} – vor 15 Uhr, Ende.`); return; }
    if (slotDone((await read('dynamics'))?.stands, slot)) { console.log(`Der ${slot}-Uhr-Stand von heute liegt schon vor – Ende.`); return; }
  }
  const blobs = await Promise.all(['watch', 'archive', 'export', 'inbox'].map(read));
  const { stand, points, total, all, closed, pre, failed, error } = await standOf(blobs.flatMap((b) => b?.candidates ?? []), { slot });
  const count = STAGES.map((s, i) => `${s.label} ${points.filter((p) => stageOf(p.x, p.rel) === i).length}`).join(' · ');
  console.log(`${points.length}/${total} Titel mit Werten${failed ? `, ${failed} ohne Antwort (${error?.message})` : ''}: ${count}`);
  console.log(`Handelstag ${stand.day} · ${pre} US-Titel vorbörslich · ${closed} weggelassen (Börse zu)`);
  if (all < total * 0.5) throw new Error('Weniger als die Hälfte der Titel hat Werte, kein Stand gespeichert.');
  if (dry) return;
  const cur = await read('dynamics');                               // erst jetzt lesen: kurzes Fenster gegen „Aktualisieren“ in der App
  const stands = addStand(cur?.stands, stand);
  if (!stands.includes(stand)) { console.log('Seit dem letzten Stand kein Handel, nichts gespeichert.'); return; }
  await storage(auth, { op: 'write', blob_type: 'dynamics', blob: { ...cur, stands } });
  console.log(`Stand ${stand.at} gespeichert, ${stands.length} Stände, ${Math.round(JSON.stringify(stands).length / 1024)} KB.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
