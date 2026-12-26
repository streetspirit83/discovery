/**
 * Themen-Signal — Wochenlauf (Workflow theme-signal.yml, freitags vor US-Handel, Reserve samstags). Logik in lib.mjs.
 *
 * Liest die Firmenprofile aus Watchlist, Archiv und Inbox (sie schlagen focus-base.json), holt Titel und ETF-Bestände direkt,
 * misst alle Themen, trägt die Überrendite seit dem Vorlauf nach und schreibt alles in den monitor-Blob, Feld `themes`:
 *   {current: {day, market, items, check, small}, journal, summary, last, etf}
 * Die App liest dieses Feld nicht, sie bekommt den kleinen Block `theme_signal` im market-Blob (`publishApp`). Gretas Prüfliste legt der Monitor-Lauf als `sector_desk.theme_check` in „Discovery Rankings.json“.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; FORCE=1 (Abstand und Börsenzeit ignorieren), DRY_RUN=1 (nichts speichern),
 *      NO_STORAGE=1 (ganz ohne Backend), STATE_FILE (Stand lesen/schreiben als Datei, nur mit NO_STORAGE), OUT_FILE.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { businessFocus, FOCUS_THEMES } from '../../ui/lib/business-focus.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { usTradingDay, priceTiming, nyseTradingDaysBetween } from '../../ui/lib/market-calendar.js';
import { fetchUniverse, fetchEtfs } from './sources.mjs';
import { TS, TS_LABEL, toTitle, buildBaskets, measureThemes, sinceLast, lastOf, addEntry, summarize, checkList, appBlock } from './lib.mjs';

const on = (k) => process.env[k] === '1';
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const MIN_TITLES = 2000;      // darunter ist der Scanner-Abruf unvollständig
const GAP_DAYS = 4;

async function storage(body) {
  const base = process.env.DISCOVERY_BACKEND_URL?.replace(/\/$/, ''), secret = process.env.DISCOVERY_SECRET;
  if (!base || !secret) throw new Error('DISCOVERY_BACKEND_URL oder DISCOVERY_SECRET fehlt');
  const res = await fetchRetry(`${base}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify(body) }, { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type}` });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`);
  return j.data;
}

/** Block für die App in den market-Blob: frisch lesen, nur dieses Feld ersetzen. Unveränderter Stand schreibt nichts. */
async function publishApp(current) {
  const block = appBlock(current);
  if (!block) return;
  const market = await storage({ op: 'read', blob_type: 'market' });
  if (!Array.isArray(market?.briefings)) { console.warn('market-Blob nicht lesbar – App-Block nicht geschrieben'); return; }
  if (market.theme_signal?.at === block.at) return;
  await storage({ op: 'write', blob_type: 'market', blob: { ...market, theme_signal: block } });
  console.log(`gespeichert (market.theme_signal, ${Math.round(JSON.stringify(block).length / 1024)} KB): ${Object.entries(block.lists).map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
}

async function main() {
  const now = new Date(), day = usTradingDay(now);
  const local = on('NO_STORAGE'), sf = process.env.STATE_FILE;
  let state = {}; const own = new Map();
  if (local) { if (sf && existsSync(sf)) state = JSON.parse(readFileSync(sf, 'utf8')); }
  else {
    // Ohne lesbaren Stand kein Lauf: ein Neuanfang würde das Journal löschen.
    const monitor = await storage({ op: 'read', blob_type: 'monitor' });
    state = monitor?.themes ?? {};
  }
  if (!on('FORCE')) {
    const gap = state.current?.day ? (Date.parse(day) - Date.parse(state.current.day)) / 864e5 : null;
    if (gap != null && gap < GAP_DAYS) {
      console.log(`Letzter Lauf ${state.current.day}, Abstand ${gap} Tage – Ende.`);
      if (!local && !on('DRY_RUN')) await publishApp(state.current);   // holt einen fehlenden App-Block nach
      return;
    }
    const pt = priceTiming(now, day);
    if (pt.us !== 'close') { console.log(`US-Handel läuft (${day}) – keine Schlusskurse, Ende.`); return; }
  }
  if (!local) {
    for (const b of ['inbox', 'archive', 'watch']) {
      const blob = await storage({ op: 'read', blob_type: b }).catch((e) => { console.warn(e.message); return null; });
      for (const c of blob?.candidates ?? []) if (c.company_profile?.description) {
        const f = businessFocus(c).map((x) => x.key);
        if (f.length) own.set(`${normalizeExchange(c.exchange) || c.exchange}:${String(c.symbol).toUpperCase()}`, f);
      }
    }
  }

  const titles = (await fetchUniverse()).map(toTitle);
  if (titles.length < MIN_TITLES) throw new Error(`nur ${titles.length} Titel vom Scanner – Abbruch ohne Änderung`);
  const base = json('./focus-base.json'); let nOwn = 0;
  const focusOf = (t) => {
    const [ex, sym] = t.s.split(':'); const o = own.get(`${normalizeExchange(ex) || ex}:${sym}`);
    if (o) { nOwn++; return o; }
    return base.titles[t.s] ?? [];
  };
  const etf = await fetchEtfs(titles, { prev: state.etf ?? {}, day });
  const baskets = buildBaskets(titles, focusOf, etf.themes);
  const excluded = new Set(Object.values(json('../auto-rotation/exclusions.json').groups).flat());
  const res = measureThemes({ titles, baskets, labels: FOCUS_THEMES.map((t) => [t.key, t.label]), excluded });
  // Ein zweiter Lauf am selben Tag behält den Vergleich mit dem Vorlauf, statt gegen sich selbst zu messen.
  const same = state.last?.day === day;
  const since = same ? null : sinceLast(state.last, titles);
  const prevE = same ? (state.journal ?? []).find((e) => e.day === day) : null;
  let journal = addEntry(state.journal, day, res.items, since);
  if (prevE) journal = journal.map((e) => (e.day === day ? { ...e, since: prevE.since, covered: prevE.covered, r: prevE.r } : e));
  const check = checkList(res.items);
  const next = { current: { day, at: now.toISOString(), n_titles: titles.length, n_own: nOwn, market: res.market, items: res.items, check, small: res.small },
    journal, summary: summarize(journal, nyseTradingDaysBetween), last: lastOf(day, titles, baskets, res.items), etf: etf.store };

  const cnt = {}; for (const x of res.items) { cnt[x.sign] ??= [0, 0]; cnt[x.sign][0]++; if (x.stab >= TS.stable) cnt[x.sign][1]++; }
  console.log(`Themen-Signal ${day}: ${titles.length} Titel (${nOwn} mit eigenem Profil), ${res.items.length} Themen messbar, ${res.small.length} zu klein`);
  for (const [k, [a, b]] of Object.entries(cnt)) console.log(`  ${TS_LABEL[k].padEnd(30)} ${String(a).padStart(3)}, davon stabil ${b}`);
  console.log(`  ETFs: ${Object.entries(etf.store).map(([k, v]) => `${k} ${v.s.length}/${v.n}`).join(' · ')}`);
  if (since) console.log(`  Seit ${since.from}: ${since.covered}/${since.n} Titel nachgemessen`);
  console.log(`Prüfliste für Greta (${check.length}):`);
  for (const x of check) console.log(`  ${x.label}: 6M ${x.rel.p6} · Umsatz ${x.biz.growth} % · stabil ${x.stab} % · ${x.sub_sector} · ${x.titles.slice(0, 3).map((t) => t.symbol).join(', ')}`);
  if (process.env.OUT_FILE) writeFileSync(process.env.OUT_FILE, JSON.stringify(next));
  console.log(`Stand: ${Math.round(JSON.stringify(next).length / 1024)} KB`);
  if (on('DRY_RUN')) { console.log('DRY_RUN – nichts gespeichert.'); return; }
  if (local) { if (sf) writeFileSync(sf, JSON.stringify(next)); return; }
  // Frisch lesen, nur das eigene Feld ersetzen. Gleiche Concurrency-Gruppe wie der Monitor-Lauf, der diesen Blob ebenfalls schreibt.
  const cur = await storage({ op: 'read', blob_type: 'monitor' });
  if (!cur?.snapshots) throw new Error('monitor-Blob ohne Vortagszustand – nichts geschrieben');
  await storage({ op: 'write', blob_type: 'monitor', blob: { ...cur, themes: next } });
  console.log('gespeichert (monitor.themes)');
  await publishApp(next.current);
}
main().catch((e) => { console.error(e); process.exit(1); });
