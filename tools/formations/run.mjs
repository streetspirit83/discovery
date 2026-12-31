/**
 * Formationen-Nachtlauf (GitHub Action formations.yml, werktags nach US-Schluss und nach der Auto-Rotation).
 *
 * Holt je Titel aus Watchlist und Archiv zwei Jahre Tageskerzen, erkennt die Chartformation mit derselben Logik wie die App (ui/lib/chart-patterns.js)
 * und speichert das Ergebnis als Feld `formation` (ui/lib/formation-store.js) samt kurzer Kurslinie `line`. Die Kerzen mit Analyse gehen in den Blob `bars` (ui/lib/bars-store.js).
 * Quelle: Yahoo direkt, ersatzweise einmal über die scrape-proxy; US-Titel ohne Yahoo-Kerzen danach über TwelveData (8 s Abstand, höchstens TD_MAX je Lauf).
 * Eine noch laufende Tageskerze zählt nicht. Ohne frische Kerzen bleibt der alte Stand stehen, er verfällt in der App nach 10 Tagen.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, optional TWELVEDATA_API_KEY, BUCKETS (Standard "watch,archive"), DRY=1 (nichts schreiben)
 */
import { parseYahooChart, yahooChartSymbol, isUsTicker, smaTail, fetchSwingAnalysis, analysisOf, KEEP_BARS } from '../../ui/lib/tv-swings.js';
import { normalizeExchange } from '../../ui/lib/exchange-map.js';
import { packBars, lineOf } from '../../ui/lib/bars-store.js';
import { fetchFxRate } from '../../ui/lib/tv-enrichment.js';
import { loadShort, keyOf } from './short.mjs';
import { packFormation } from '../../ui/lib/formation-store.js';

const CHUNK = 40, BARS_CHUNK = 100, WAVE = 4, PAUSE = 250, TD_MAX = 60, TD_GAP = 8000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json,text/plain,*/*', 'Accept-Language': 'en-US,en;q=0.5', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/',
};
const mem = new Map([['discovery_twelvedata_key', process.env.TWELVEDATA_API_KEY || null]]);
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const EURONEXT = { FR: '.PA', NL: '.AS', BE: '.BR', PT: '.LS', IE: '.IR' }, SUFFIX = /\.(DE|MI|MC|VI|ST|CO|OL|HE|L|SW|PA|AS|BR|LS|IR|WA|F|SG|MU|DU|HM|T|HK|TO|AX)$/;
/** Yahoo-Symbole in der Reihenfolge der Versuche. Aktienklassen mit Bindestrich (BRK.B → BRK-B, SAAB_B → SAAB-B.ST); Euronext nach Land der ISIN zuerst. */
export function symbolsOf(c) {
  const given = String(c.yahoo_symbol ?? '').trim(), raw = String(c.symbol ?? '').trim().replace(/\.$/, '').replace(/[._ ]/g, '-');
  if (isUsTicker(c)) return [...new Set([(given || raw).replace(/[._]/g, '-')])].filter(Boolean);
  // Hinterlegtes Kürzel zuerst, danach das aus Symbol und Börse abgeleitete: Euronext-Titel tragen teils das falsche Land.
  const suf = given.match(SUFFIX)?.[0], own = suf ? [given.slice(0, -suf.length).replace(/\.$/, '').replace(/[._ ]/g, '-') + suf] : [];
  let more = [];
  if (normalizeExchange(c.exchange || '') === 'EURONEXT') { const first = EURONEXT[String(c.isin ?? c.tv_data?.isin ?? '').slice(0, 2)]; more = raw ? [first, ...Object.values(EURONEXT)].filter(Boolean).map((x) => raw + x) : []; }
  else { const s = yahooChartSymbol({ ...c, symbol: raw, yahoo_symbol: '' }); more = s ? [s] : given && !suf ? [given] : []; }
  return [...new Set([...own, ...more])];
}
/** Gehört die Reihe zum Titel? Schlusskurs gegen TradingView, höchstens 25 % Abstand (GBP gegen Pence gilt als gleich); ohne Vergleichswert ja. */
export function samePrice(c, close) {
  const t = c.tv_data?.close; if (!(t > 0) || !(close > 0)) return true;
  return [1, 100, 0.01].some((k) => Math.abs((close * k) / t - 1) <= 0.25);
}

/** Antwort von Yahoo → abgeschlossene Tageskerzen. */
export function closedBars(json, now = Date.now()) {
  const { bars } = parseYahooChart(json), reg = json?.chart?.result?.[0]?.meta?.currentTradingPeriod?.regular;
  if (reg?.end && now < reg.end * 1000 && bars.at(-1)?.date === new Date(reg.start * 1000).toISOString().slice(0, 10)) bars.pop();
  return bars;
}
export function resultOf(bars, src) {
  const tail = bars.slice(-KEEP_BARS);
  return packFormation(tail, { sma200: smaTail(bars, [200])?.[200] ?? null, src });
}

/** Vor dem Schreiben warten, bis kein anderer Lauf dieselben Buckets ändert (Rotation verschiebt Titel). Höchstens 20 min; ohne Token ohne Prüfung. */
const WRITERS = ['auto-rotation.yml', 'refresh-buckets.yml', 'company-lines.yml', 'purge-excluded.yml'];
async function waitForWriters() {
  const { GITHUB_TOKEN: tok, GITHUB_REPOSITORY: repo } = process.env; if (!tok || !repo) return true;
  for (let k = 0; k < 40; k++) {
    const busy = (await Promise.all(WRITERS.map(async (w) => { const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${w}/runs?status=in_progress&per_page=1`, { headers: { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(`GitHub ${w}: ${r.status}`); return (await r.json()).total_count ? w : null; }))).filter(Boolean);
    if (!busy.length) return true;
    console.log(`Warte auf ${busy.join(', ')}`); await sleep(30000);
  }
  return false;
}

async function main() {
  const t0 = Date.now(), dry = /^(1|true)$/.test(process.env.DRY ?? ''), url = process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, ''), secret = process.env.DISCOVERY_SECRET;
  const buckets = (process.env.BUCKETS || 'watch,archive').split(',').map((b) => b.trim()).filter(Boolean);
  const post = (path, body) => fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret }, body: JSON.stringify(body) });
  const storage = async (body) => { const res = await post('storage', body), j = await res.json().catch(() => null); if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type}: ${j?.error ?? res.status}`); return j.data ?? j; };
  const direct = async (u) => { const r = await fetch(u, { headers: HEADERS, signal: AbortSignal.timeout(15000) }); return { status: r.status, text: await r.text() }; };
  const proxy = async (u) => { const w = await (await post('scrape-proxy', { url: u, method: 'GET', headers: HEADERS })).json(); return { status: w?.status ?? 0, text: w?.body ?? '' }; };

  const all = [];
  for (const b of buckets) for (const c of (await storage({ op: 'read', blob_type: b }))?.candidates ?? []) all.push({ b, c });
  console.log(`${dry ? 'Probelauf · ' : ''}Bestand: ${buckets.map((b) => `${b} ${all.filter((x) => x.b === b).length}`).join(' · ')} · USA ${all.filter((x) => isUsTicker(x.c)).length}`);
  if (!all.length) return;

  const eurUsd = await fetchFxRate({ backendUrl: url, secret }).catch(() => null), swing = new Map();   // Kerzen samt Analyse, wie sie das Detail-Sheet speichert
  const jobs = new Map(), out = new Map(), err = {}, via = { direkt: 0, proxy: 0, twelvedata: 0 };
  for (const x of all) { const s = symbolsOf(x.c), k = s.join('|'); if (k) jobs.set(k, { syms: s, list: [...(jobs.get(k)?.list ?? []), x] }); else err[x.c.id] = 'kein Yahoo-Symbol'; }
  const load = async ({ syms, list }, get, name) => {
    let why = 'HTTP 404';
    for (const sym of syms) {
      try {
        const r = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=2y&interval=1d`);
        if (r.status === 404) continue;
        if (r.status !== 200) { why = `HTTP ${r.status}`; break; }
        const json = JSON.parse(r.text), bars = closedBars(json);
        if (!bars.length) { why = 'keine Kerzen'; continue; }
        if (!samePrice(list[0].c, bars.at(-1).close)) { why = `anderer Kurs bei ${sym}: ${bars.at(-1).close} statt ${list[0].c.tv_data.close}`; continue; }
        const f = resultOf(bars, 'yahoo');
        if (!f) { why = `nur ${bars.length} Kerzen (${sym})`; continue; }
        for (const x of list) { out.set(x.c.id, f); delete err[x.c.id]; const a = analysisOf(x.c, bars, { currency: json.chart.result[0].meta?.currency ?? null, eurUsd }); if (!a.error) swing.set(x.c.id, a); }
        via[name]++; return;
      } catch (e) { why = e.name === 'TimeoutError' ? 'Zeitüberschreitung' : e.message; break; }
    }
    for (const x of list) err[x.c.id] = why;
  };
  const run = async (l, get, name) => { for (let i = 0; i < l.length; i += WAVE) { await Promise.all(l.slice(i, i + WAVE).map((j) => load(j, get, name))); await sleep(PAUSE); } };
  // Nur technische Fehler wiederholen, nicht 404, zu wenig Kerzen oder falscher Kurs.
  const retry = () => [...jobs.values()].filter(({ list }) => { const e = err[list[0].c.id]; return e && !/HTTP 404|Kerzen|anderer Kurs/.test(e); });
  await run([...jobs.values()], direct, 'direkt');
  if (retry().length) { console.log(`Yahoo direkt: ${retry().length} Fehler, neuer Versuch über die Proxy`); await sleep(5000); await run(retry(), proxy, 'proxy'); }

  if (process.env.TWELVEDATA_API_KEY) {
    const td = all.filter((x) => err[x.c.id] && isUsTicker(x.c)).slice(0, TD_MAX);
    for (const x of td) {
      const a = await fetchSwingAnalysis(x.c);
      if (a.error === 'td_limit') { console.log('TwelveData: Limit erreicht'); break; }
      const f = a.ohlc ? packFormation(a.ohlc.map((o) => ({ date: o.date, high: o.h, low: o.l, close: o.c, volume: o.v })), { sma200: a.sma?.[200] ?? null, src: 'twelvedata' }) : null;
      if (f) { out.set(x.c.id, f); swing.set(x.c.id, a); delete err[x.c.id]; via.twelvedata++; }
      await sleep(TD_GAP);
    }
  }

  const got = [...out.values()], hit = got.filter((f) => f.best), count = (k) => Object.entries(hit.reduce((m, f) => ((m[k(f)] = (m[k(f)] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}`).join(' · ');
  const size = got.map((f) => JSON.stringify(f).length).sort((a, b) => a - b), bad = all.filter((x) => err[x.c.id]);
  console.log(`Kerzen: ${out.size}/${all.length} Titel · Yahoo direkt ${via.direkt}, Proxy ${via.proxy}, TwelveData ${via.twelvedata} · letzter Kerzentag ${Object.entries(got.reduce((m, f) => ((m[f.date] = (m[f.date] ?? 0) + 1), m), {})).sort().reverse().slice(0, 4).map(([d, n]) => `${d}: ${n}`).join(', ')}`);
  console.log(`Formation: ${hit.length} · keine: ${got.length - hit.length}\n  Art: ${count((f) => f.best.name)}\n  Stand: ${count((f) => f.best.state)}`);
  console.log(`Größe je Titel: Median ${size[size.length >> 1] ?? 0} · höchstens ${size.at(-1) ?? 0} Zeichen · zusammen ${Math.round(size.reduce((a, v) => a + v, 0) / 1024)} KB`);
  for (const x of bad) console.log(`  ohne Ergebnis: ${x.c.symbol} (${x.c.exchange}) · ${err[x.c.id]}`);
  if (!out.size) { console.log('✗ Keine Kerzen, nichts verändert.'); process.exitCode = 1; return; }

  // Leerverkäufe der US-Aktien (FINRA). Fällt die Quelle aus, bleibt der alte Stand stehen.
  const short = await loadShort().catch((e) => { console.log(`Leerverkäufe: ${e.message}`); return new Map(); }), shortOf = (c) => (isUsTicker(c) ? short.get(keyOf(c.symbol)) ?? null : null);
  console.log(`Leerverkäufe: ${all.filter((x) => shortOf(x.c)).length} Titel, Stichtag ${[...short.values()][0]?.date ?? '–'}`);

  if (!await waitForWriters()) { console.log('✗ Anderer Lauf schreibt noch, nichts gespeichert.'); process.exitCode = 1; return; }
  let errors = 0;
  // Kerzen zuerst, dann die Listen mit Formation und kurzer Kurslinie. Aufgeräumt wird nur, was in keiner Liste und nicht im Papierkorb steht.
  const items = [...swing].map(([id, a]) => [id, packBars(a)]); let saved = 0, pruned = 0;
  console.log(`Kerzen-Speicher: ${items.length} Titel, ${Math.round(JSON.stringify(Object.fromEntries(items)).length / 1024)} KB`);
  if (!dry) {
    const keep = [...all.map((x) => x.c.id)]; let full = true;
    for (const b of ['inbox', 'export', 'trash', 'watch', 'archive']) try { for (const c of (await storage({ op: 'read', blob_type: b }))?.candidates ?? []) keep.push(c.id); } catch { full = false; }
    for (let i = 0; i < items.length; i += BARS_CHUNK) try {
      const last = i + BARS_CHUNK >= items.length, res = await post('storage', { op: 'patch_bars', items: Object.fromEntries(items.slice(i, i + BARS_CHUNK)), ...(last && full ? { keep } : {}) }), j = await res.json().catch(() => null);
      if (!j?.ok) throw new Error(j?.error ?? `HTTP ${res.status}`); saved += j.updated; pruned += j.pruned;
    } catch (e) { errors++; console.log(`✗ Kerzen: ${e.message}`); }
    console.log(`Kerzen: ${saved}/${items.length} geschrieben, ${pruned} verwaiste entfernt`);
  }
  for (const b of buckets) {
    const ups = all.filter((x) => x.b === b && (out.has(x.c.id) || shortOf(x.c))).map((x) => ({ candidate_id: x.c.id, updates: { ...(out.has(x.c.id) && { formation: out.get(x.c.id) }), ...(shortOf(x.c) && { short: shortOf(x.c) }), ...(swing.has(x.c.id) ? { line: lineOf(swing.get(x.c.id)) } : {}) } })); let n = 0;
    if (!dry) for (let i = 0; i < ups.length; i += CHUNK) try { n += (await storage({ op: 'bulk_update_candidates', blob_type: b, updates: ups.slice(i, i + CHUNK) }))?.updated ?? 0; } catch (e) { errors++; console.log(`✗ ${e.message}`); }
    console.log(`${b}: ${dry ? `würde ${ups.length} schreiben` : `${n}/${ups.length} geschrieben`}`);
  }
  console.log(`Dauer ${Math.round((Date.now() - t0) / 1000)} s`);
  if (errors) process.exitCode = 1;
}
if (process.argv[1]?.endsWith('formations/run.mjs')) main().catch((e) => { console.error(`✗ ${e.stack ?? e.message}`); process.exit(1); });
