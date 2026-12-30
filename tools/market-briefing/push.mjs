/**
 * Marktbriefing in den market-Blob schreiben (Upsert je Handelstag).
 *
 * Aufruf über die Action market-briefing.yml (workflow_dispatch), die Claude
 * nach der Tagesauswertung auf „Go“ startet:
 *   gh workflow run market-briefing.yml -f payload="$(cat briefing.json)"
 * Lokal:  PAYLOAD="$(cat briefing.json)" node tools/market-briefing/push.mjs
 *         DELETE_DAY=2026-10-28 node tools/market-briefing/push.mjs
 *
 * Der Blob hält höchstens KEEP Briefings, neueste zuerst. Ein erneuter Lauf für
 * denselben Tag ersetzt das alte Briefing.
 *
 * Arten (Feld kind): daily (Tagesbriefing, Standard), preview (Wochenvorschau),
 * watch (Watchlist-Rückblick), scout (neue Titel), ranking und rotation (Monitor-Reiter
 * „Rankings“), picks (Tagessieger, Monitor-Reiter „Tagessieger“); je Art und Tag ein Eintrag.
 * hypo (Investmenthypothesen) und trend (Trend-Check) je Sektor/Sub-Sektor, Monitor-Reiter „Sektor-Map“ (ui/lib/sector-desk.js).
 * team (Befunde und Vorschläge der Rollen, Briefing-Reiter „Team“, ui/lib/team.js): je Tag und Rolle ein Eintrag.
 * Tagessieger bleiben ein Jahr (KEEP_KIND), weil Bestenliste und Treffer-Check daraus rechnen.
 * Felder ausser `briefings` (z. B. `picks_method` vom Monitor-Lauf) bleiben erhalten.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, PAYLOAD | DELETE_DAY (+ DELETE_KIND, bei team DELETE_MEMBER), optional DRY_RUN=1
 */

import { verifyAndAppend } from '../ai-scout/lib.mjs';
import { validateDesk, capErrors } from '../../ui/lib/sector-desk.js';
import { validateThemes } from '../../ui/lib/news-themes.js';
import { validateRegions, pruneNew } from '../../ui/lib/region-notes.js';
import { validateTeam } from '../../ui/lib/team.js';

const KEEP = 30;                  // je Art
const KEEP_KIND = { picks: 260, trend: 8, team: 240 };  // Ausnahmen (team: alle Rollen zusammen)
const KINDS = ['daily', 'preview', 'watch', 'scout', 'ranking', 'rotation', 'picks', 'hypo', 'trend', 'team'];
const kindOf = (b) => b?.kind ?? 'daily';
// team: je Tag und Rolle ein Eintrag (Jonas und Mira können am selben Tag schreiben).
const keyOf = (b) => (kindOf(b) === 'team' ? `team:${b?.day}:${String(b?.member ?? '').toLowerCase()}` : `${kindOf(b)}:${b?.day}`);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const env = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Env ${k} fehlt`);
  return v;
};

async function storage(body) {
  const res = await fetch(`${env('DISCOVERY_BACKEND_URL').replace(/\/$/, '')}/api/storage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': env('DISCOVERY_SECRET') },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`);
  return j.data;
}

/* Pflichtfelder prüfen – ein kaputtes Briefing soll den Blob nicht erreichen. */
function validate(b) {
  const errs = [];
  if (!b || typeof b !== 'object') return ['Payload ist kein Objekt'];
  if (!DAY.test(b.day ?? '')) errs.push('day fehlt oder ist kein JJJJ-MM-TT');
  if (!KINDS.includes(kindOf(b))) errs.push(`kind muss ${KINDS.join('|')} sein`);
  if (!b.title) errs.push('title fehlt');
  if (!b.lead) errs.push('lead fehlt');
  for (const k of ['top', 'flop', 'earnings', 'technik', 'drivers', 'sources', 'indices', 'calendar', 'themes', 'news', 'agenda', 'ranking', 'items', 'promote', 'demote', 'picks', 'pool']) {
    if (b[k] != null && !Array.isArray(b[k]) && !(k === 'indices' && typeof b[k] === 'object')) errs.push(`${k} hat das falsche Format`);
  }
  if (kindOf(b) === 'picks') {
    if (!Array.isArray(b.picks) || !b.picks.length) errs.push('picks fehlt');
    else if (b.picks.some((p) => !p?.symbol || !(Number(p.close) > 0))) errs.push('jeder Tagessieger braucht symbol und close');
    if (b.trading_day != null && !DAY.test(b.trading_day)) errs.push('trading_day ist kein JJJJ-MM-TT');
  }
  if (kindOf(b) === 'hypo' || kindOf(b) === 'trend') errs.push(...validateDesk(b));
  if (b.news_themes != null) errs.push(...(kindOf(b) === 'hypo' ? validateThemes(b.news_themes) : ['news_themes gibt es nur bei kind hypo']));
  if (b.regions != null) errs.push(...(kindOf(b) === 'daily' ? validateRegions(b.regions, b.day) : ['regions gibt es nur bei kind daily']));
  if (kindOf(b) === 'team') errs.push(...validateTeam(b));
  if (kindOf(b) === 'scout' && b.social != null && typeof b.social !== 'object') errs.push('social hat das falsche Format');
  return errs;
}

/* Rang der Vorwoche je Liste. has_prev unterscheidet „neu“ von „erster Lauf“. */
function addPrevRanks(entry, list) {
  const prev = list.filter((b) => b.kind === 'ranking' && b.day < entry.day).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  entry.has_prev = !!prev;
  if (!prev) return;
  for (const [key, l] of Object.entries(entry.lists ?? {})) {
    const old = new Map((prev.lists?.[key]?.items ?? []).map((x) => [`${x.symbol}:${x.exchange}`, x.rank]));
    for (const it of l.items ?? []) it.prev_rank = old.get(`${it.symbol}:${it.exchange}`) ?? null;
  }
}

async function main() {
  const del = process.env.DELETE_DAY;
  let entry = null;
  if (!del) {
    try { entry = JSON.parse(env('PAYLOAD')); }
    catch (e) { throw new Error(`PAYLOAD ist kein gültiges JSON: ${e.message}`); }
    const errs = validate(entry);
    if (errs.length) throw new Error(`Briefing ungültig: ${errs.join('; ')}`);
    entry.saved_at = new Date().toISOString();
  }

  // KI-Scout: bestätigte Titel ohne weitere Prüfung in die Inbox (seit 23.11.2026; SCOUT_INBOX=0 schaltet ab).
  if (entry?.kind === 'scout' && process.env.SCOUT_INBOX !== '0' && process.env.DRY_RUN !== '1') {
    const auth = { backendUrl: env('DISCOVERY_BACKEND_URL').replace(/\/$/, ''), secret: env('DISCOVERY_SECRET') };
    const raw = async (body) => {
      const res = await fetch(`${auth.backendUrl}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}: ${j?.error ?? res.status}`);
      return j;
    };
    try {
      entry.inbox = await verifyAndAppend(entry.items, { auth, storage: raw, day: entry.day, title: entry.title });
      console.log(`Scout → Inbox: ${entry.inbox.added.length} neu, ${entry.inbox.merged.length} ergänzt, ${entry.inbox.skipped.length} schon in Watchlist/Archiv, ${entry.inbox.missing.length} nicht bei TradingView gefunden${entry.inbox.missing.length ? ` (${entry.inbox.missing.join(', ')})` : ''}`);
    } catch (e) {
      entry.inbox = { at: new Date().toISOString(), error: e.message };
      console.warn(`Scout → Inbox fehlgeschlagen: ${e.message} (Briefing wird trotzdem gespeichert)`);
    }
  }

  const doc = (await storage({ op: 'read', blob_type: 'market' })) ?? {};
  const delKey = del ? `${process.env.DELETE_KIND || 'daily'}:${del}${process.env.DELETE_KIND === 'team' && process.env.DELETE_MEMBER ? `:${process.env.DELETE_MEMBER.toLowerCase()}` : ''}` : null;
  const list = (Array.isArray(doc.briefings) ? doc.briefings : []).filter((b) => keyOf(b) !== (delKey ?? keyOf(entry)));
  if (entry?.kind === 'ranking') addPrevRanks(entry, list);
  if (entry?.regions) { const gone = pruneNew(entry, list); if (gone.length) console.log(`Nicht neu, Fettung entfernt: ${gone.join(', ')}`); }
  // Thesen v2: Deckel gegen den Bestand im Blob (3 neue Sub-Sektor-Thesen je Woche, 15 aktive).
  const capErr = entry ? capErrors(list, entry) : [];
  if (capErr.length) throw new Error(`Briefing ungültig: ${capErr.join('; ')}`);
  if (entry) list.push(entry);
  list.sort((a, b) => (a.day < b.day ? 1 : -1));
  // höchstens KEEP je Art, neueste zuerst
  const seen = {};
  const briefings = list.filter((b) => (seen[kindOf(b)] = (seen[kindOf(b)] ?? 0) + 1) <= (KEEP_KIND[kindOf(b)] ?? KEEP));

  if (process.env.DRY_RUN === '1') {
    console.log(`DRY_RUN: ${briefings.length} Briefings, neuestes ${briefings[0]?.day ?? '–'}`);
    return;
  }
  await storage({
    op: 'write', blob_type: 'market',
    blob: { ...doc, schema_version: 'discovery-market-1.0', blob_type: 'market', updated_at: new Date().toISOString(), briefings },
  });
  console.log(del ? `✓ ${delKey} gelöscht` : `✓ ${entry.day} gespeichert (${kindOf(entry)})`, `· ${briefings.length} Briefings im Blob`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
