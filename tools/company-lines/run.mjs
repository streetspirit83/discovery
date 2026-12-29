/**
 * Kurzer deutscher Firmentext, Schlagwörter und Firmensitz je Titel — ohne KI (seit 29.12.2026, Vorgabe David).
 * Quelle: FinanceDatabase (JerBouma, MIT), ersatzweise das gespeicherte Firmenprofil. Übersetzung über ui/lib/translate.js.
 * Schreibt je Titel `biz` {de, kw[], cc, v, at} in Watchlist, Archiv und Inbox, nur wo es fehlt, veraltet ist (`LINE.version`) oder overrides.json abweicht.
 * Läuft als letzter Schritt des Bucket-Refresh; von Hand: company-lines.yml.  Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, DRY=1
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { businessFocus } from '../../ui/lib/business-focus.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { isEtf } from '../../ui/lib/instrument-type.js';
import { translateDe } from '../../ui/lib/translate.js';
import { parseCsv } from '../theme-signal/sources.mjs';
import { LINE, countryCode, phraseOf, polishDe, usable, nameKey } from './lib.mjs';

const BASE = process.env.DISCOVERY_BACKEND_URL?.replace(/\/$/, ''), DRY = process.env.DRY === '1' || process.env.DRY === 'true';
const FIXED = JSON.parse(readFileSync(new URL('./overrides.json', import.meta.url)));
const URL_ = 'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/compression/equities.bz2';
const keyOf = (c) => `${normalizeExchange(c.exchange)}:${c.symbol}`;

async function storage(body) {
  const res = await fetch(`${BASE}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': process.env.DISCOVERY_SECRET }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`);
  return j.data ?? j;
}
/** Nachschlagen nach ISIN, US-Symbol (mit Namensabgleich), Name. */
export function lookup(csv) {
  const rows = parseCsv(csv), ix = Object.fromEntries(rows[0].map((h, i) => [h, i])), byIsin = new Map(), bySym = new Map(), byName = new Map();
  const put = (m, k, v) => { if (k && (!m.has(k) || (usable(v.d) && v.d.length > (usable(m.get(k).d) ? m.get(k).d.length : 0)))) m.set(k, v); };
  for (const r of rows.slice(1)) {
    const v = { d: r[ix.summary], n: r[ix.name], cc: countryCode(r[ix.country]) };
    if (!v.d) continue;
    put(byIsin, r[ix.isin], v);
    if (!r[ix.symbol].includes('.')) put(bySym, r[ix.symbol], v);
    const k = nameKey(v.n); if (k.length > 3) put(byName, k, v);
  }
  return (c) => {
    const hit = byIsin.get(c.isin), s = bySym.get(String(c.symbol).replace('.', '-')), n = nameKey(c.name);
    const sym = /^(NASDAQ|NYSE|AMEX)$/.test(normalizeExchange(c.exchange)) && s && nameKey(s.n).split(' ')[0] === n.split(' ')[0] ? s : null;
    return [hit, sym, byName.get(n)].find((v) => usable(v?.d)) ?? hit ?? sym ?? null;
  };
}
/** `biz` für eine Liste Kandidaten; null, wo weder Text noch Schlagwort vorliegt. */
export async function buildBiz(cands, find, { translate = translateDe, now = new Date() } = {}) {
  const pre = cands.map((c) => {
    const v = find(c), own = c.company_profile?.description, d = usable(v?.d) ? v.d : own ?? null;
    return { v, en: FIXED[keyOf(c)] ? null : phraseOf(d, c.name), kw: businessFocus({ name: c.name, sector: c.sector, sub_sector: c.sub_sector, company_profile: { description: own ?? d } }).map((x) => x.key) };
  });
  const de = await translate(pre.map((p) => p.en ?? ''), { pause: 250 });
  return cands.map((c, i) => {
    const text = FIXED[keyOf(c)] ?? polishDe(de[i]), p = pre[i];
    // Übersetzung ausgefallen: nichts speichern, der nächste Lauf versucht es wieder.
    if (p.en && !text) return null;
    return text || p.kw.length ? { ...(text ? { de: text } : {}), kw: p.kw, ...(p.v?.cc ? { cc: p.v.cc } : {}), v: LINE.version, at: now.toISOString().slice(0, 10) } : null;
  });
}

if (process.argv[1]?.endsWith('company-lines/run.mjs')) {
  const jobs = [];
  for (const b of ['watch', 'archive', 'inbox']) {
    const list = ((await storage({ op: 'read', blob_type: b }))?.candidates ?? []).filter((c) => !isEtf(c));
    const todo = list.filter((c) => c.biz?.v !== LINE.version || (FIXED[keyOf(c)] && c.biz.de !== FIXED[keyOf(c)]));
    console.log(`${b}: ${list.length} Aktien, ${todo.length} offen`);
    if (todo.length) jobs.push([b, todo]);
  }
  if (jobs.length) {
    const bz = Buffer.from(await (await fetch(URL_)).arrayBuffer());
    const find = lookup(execFileSync('bunzip2', ['-c'], { input: bz, maxBuffer: 1e9 }).toString('utf8'));
    for (const [b, todo] of jobs) {
      const biz = await buildBiz(todo, find), ups = todo.map((c, i) => (biz[i] ? { candidate_id: c.id, updates: { biz: biz[i] } } : null)).filter(Boolean);
      const miss = todo.filter((_, i) => !biz[i]?.de).map((c) => c.symbol);
      console.log(`${b}: ${ups.filter((u) => u.updates.biz.de).length} mit Text, ${ups.filter((u) => u.updates.biz.kw.length).length} mit Schlagwort${miss.length ? ` · ohne Text: ${miss.slice(0, 40).join(', ')}` : ''}`);
      if (DRY) { for (const u of ups.slice(0, 12)) console.log('  ', u.candidate_id, JSON.stringify(u.updates.biz)); continue; }
      for (let i = 0; i < ups.length; i += 100) await storage({ op: 'bulk_update_candidates', blob_type: b, updates: ups.slice(i, i + 100) });
    }
  }
}
