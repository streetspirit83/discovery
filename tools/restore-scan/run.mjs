/**
 * Rückhol-Scan (restore-scan.yml, seit 02.01.2027, Vorgabe David): sonntags der Papierkorb, einmal je Monat zusätzlich der Friedhof.
 *
 * Papierkorb → `restore_candidates` (Archiv, mit allen Notizen; Herkunft Watchlist → Watchlist). Friedhof → neuer Inbox-Eintrag, weil dort nur minimale
 * Daten liegen, danach verschwindet er vom Friedhof. Beide tragen `restored_at`: 30 Tage Schutz vor der Obergrenze (select.mjs, `restoreDays`).
 * Über die Watchlist entscheidet wie immer die Auto-Rotation. Kriterien: pick.mjs. Bericht: market-Blob, `auto_rotation.restores` (12 Läufe).
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; optional DRY=1 (nur Log), GRAVE=1 (Friedhof sofort).
 */
import { randomUUID } from 'node:crypto';
import { fetchTVEnrichment } from '../../ui/lib/tv-enrichment.js';
import { buildLinks } from '../../ui/lib/link-builder.js';
import { MARKETS } from '../../ui/lib/tv-fields.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { isEtf } from '../../ui/lib/instrument-type.js';
import { rowOf } from '../auto-rotation/select.mjs';
import { loadExclusions, loadFocus, lsTradable } from '../auto-rotation/hard-filter.mjs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { RESTORE, keyOf, reject, surge, rank, graveDue, revive } from './pick.mjs';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const log = console.log.bind(console);
for (const k of ['log', 'group', 'groupEnd', 'warn', 'info', 'debug']) console[k] = () => {};
const auth = { backendUrl: process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, ''), secret: process.env.DISCOVERY_SECRET };
const dry = process.env.DRY === '1';
async function storage(body) {
  const res = await fetchRetry(`${auth.backendUrl}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify(body) },
    { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type ?? ''}`, log });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type ?? ''}: ${j?.error ?? res.status}`);
  return j.data ?? j;
}
const read = (b) => storage({ op: 'read', blob_type: b });
const normKey = (c) => `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange || ''}`;

async function check(cands, source, ctx) {
  const label = source === 'trash' ? 'Papierkorb' : 'Friedhof';
  const why = {};
  const count = (w) => { why[w] = (why[w] ?? 0) + 1; };
  if (!cands.length) return { picked: [], why, checked: 0 };
  const updates = await fetchTVEnrichment(cands, { ...auth, onProgress: () => {} }).catch((e) => { if (cands.length >= 20) throw e; log(`${label}: ${e.message}`); return new Map(); });
  if (cands.length >= 20 && updates.size < cands.length * 0.5) throw new Error(`${label}: nur ${updates.size} von ${cands.length} Titeln mit TV-Daten`);
  const pass = [], jump = [], near = [];
  for (const c0 of cands) {
    const u = updates.get(c0.id), c = u ? { ...c0, ...u } : { ...c0, _stale: true };
    if (isEtf(c)) { count('ETF'); continue; }
    const r = rowOf(c), no = reject(c, r, ctx);
    if (!no) { pass.push({ c, r, u }); continue; }
    const up = surge(c, source, ctx);
    if (up) { jump.push({ c, r, u, up }); continue; }
    count(no);
    if (no === 'Werte zu schwach') near.push({ c, r });
  }
  const picked = [];
  for (const list of [rank(pass), jump.sort((a, b) => b.up.pct - a.up.pct)]) {
    let n = 0;
    for (const x of list) {
      if (n >= RESTORE.max) { count('über der Höchstzahl'); continue; }
      const ls = await lsTradable(x.c);
      if (ls !== true) { count(ls === false ? 'nicht bei LS' : 'LS unklar'); continue; }
      picked.push(x); n++;
    }
  }
  const line = ({ c, r, up }) => `  ${String(c.symbol).padEnd(8)} ${String(r.name).slice(0, 28).padEnd(28)} ${String(r.score).padStart(3)}/${String(r.sub).padStart(3)}  vorher ${c._old?.score ?? '–'}/${c._old?.sub ?? '–'}  ${up ? `+${up.pct} % ${up.label}  ` : ''}${c._old?.reason ?? ''}`;
  log(`\n${label}: ${cands.length} geprüft · ${picked.length} zurück · ${JSON.stringify(why)}`);
  picked.forEach((x) => log(line(x)));
  if (near.length) { log(' Knapp daran vorbei:'); rank(near).slice(0, 10).forEach((x) => log(line(x))); }
  return { picked, why, checked: cands.length };
}

async function main() {
  const startedAt = new Date(), now = startedAt.toISOString();
  const [trash, grave, market, ...buckets] = await Promise.all(['trash', 'graveyard', 'market', 'watch', 'archive', 'inbox', 'export'].map(read));
  const have = new Set(buckets.flatMap((b) => b?.candidates ?? []).map(normKey));
  const ctx = { excl: loadExclusions(), focus: loadFocus() };
  const tc = trash?.candidates ?? [], gi = Object.entries(grave?.items ?? {});
  log(`${dry ? 'Probelauf' : 'SCHARF'} · Papierkorb ${tc.length} (${tc.filter((c) => c._trash?.blocked).length} gesperrt) · Friedhof ${gi.length} (${gi.filter(([, g]) => g.blocked).length} gesperrt)`);

  const errors = [], item = ({ c, r, up }, from) => ({ symbol: c.symbol, exchange: c.exchange ?? '', name: r.name, from, score: r.score, sub: r.sub, surge: up ?? null, was: { score: c._old?.score ?? null, sub: c._old?.sub ?? null, reason: c._old?.reason ?? null, at: c._old?.at ?? null } });
  // Papierkorb
  const t = await check(tc.filter((c) => !c._trash?.blocked && !have.has(normKey(c))).map((c) => ({ ...c, _old: c._trash })), 'trash', ctx);
  let back = [];
  if (!dry && t.picked.length) {
    const r = await storage({ op: 'restore_candidates', candidate_ids: t.picked.map((x) => x.c.id) });
    const to = new Map((r.restored ?? []).map((x) => [x.id, x.to]));
    back = t.picked.filter((x) => to.has(x.c.id));
    for (const b of ['watch', 'archive']) {
      const updates = back.filter((x) => to.get(x.c.id) === b).map((x) => ({ candidate_id: x.c.id, updates: x.u }));
      if (updates.length) await storage({ op: 'bulk_update_candidates', blob_type: b, updates }).catch((e) => errors.push(e.message));
    }
  } else if (dry) back = t.picked;

  // Friedhof
  const runs = market?.auto_rotation?.restores ?? [];
  const due = gi.length > 0 && (process.env.GRAVE === '1' || graveDue(runs, startedAt));   // leer zählt nicht als Monatsprüfung
  let g = null, risen = [];
  if (due) {
    const suffixes = Object.fromEntries(MARKETS.flatMap((m) => m.exchanges.map((e) => [e, m.yahooSuffix])));
    suffixes.VIE ??= '.VI';
    const backKeys = new Set(back.map((x) => keyOf(x.c)));
    const list = gi.filter(([k, v]) => !v.blocked && !backKeys.has(k)).map(([k, v]) => ({ ...revive(k, v, { suffixes, buildLinks, id: randomUUID(), now }), _old: v, _key: k })).filter((c) => !have.has(normKey(c)));
    g = await check(list, 'grave', ctx);
    if (dry) risen = g.picked;
    else for (const x of g.picked) {
      const { _old, _key, _stale, ...c } = x.c;
      const info = `Vom Friedhof zurück: ${x.up ? `+${x.up.pct} % im Monat · ` : ''}Score ${x.r.score ?? '–'} · Substanz ${x.r.sub ?? '–'}`;
      c.restored_at = now;
      c.sources = [{ adapter: 'restore-scan', source_url: null, discovered_at: now, signal_type: 'custom_screen', raw_signal: { surge: x.up?.pct ?? null, score: x.r.score, substanz: x.r.sub, before: { score: _old.score ?? null, sub: _old.sub ?? null, reason: _old.reason ?? null } }, info_snippet: info }];
      try { await storage({ op: 'append_candidate', candidate: c }); risen.push(x); } catch (e) { errors.push(`${c.symbol}: ${e.message}`); }
    }
    if (!dry && risen.length) {
      const cur = await read('graveyard');
      for (const x of risen) delete cur.items?.[x.c._key];
      await storage({ op: 'write', blob_type: 'graveyard', blob: cur }).catch((e) => errors.push(e.message));
    }
  } else log(gi.length ? '\nFriedhof: in diesem Monat schon geprüft' : '\nFriedhof: leer');

  if (dry) return log('\nProbelauf, nichts verändert.');
  const report = { at: now, trash: { checked: t.checked, why: t.why, back: back.map((x) => item(x, 'trash')) }, grave: g ? { checked: g.checked, why: g.why, back: risen.map((x) => item(x, 'grave')) } : null, errors };
  const cur = await read('market');
  await storage({ op: 'write', blob_type: 'market', blob: { ...cur, updated_at: new Date().toISOString(), auto_rotation: { ...(cur.auto_rotation ?? {}), restores: [report, ...(cur.auto_rotation?.restores ?? [])].slice(0, 12) } } });
  log(`\n✓ Zurück: ${back.length} aus dem Papierkorb, ${risen.length} vom Friedhof${errors.length ? ` · Fehler: ${errors.join(' | ')}` : ''}`);
  if (errors.length) process.exit(1);
}
main().catch((e) => { log(`✗ ${e.stack ?? e.message}`); process.exit(1); });
