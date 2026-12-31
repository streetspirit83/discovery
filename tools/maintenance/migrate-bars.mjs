/**
 * Umzug der Kerzen aus den Listen in den Blob `bars` (einmalig, 31.12.2026) – Schritte: check | backup | copy | verify | cut | paste (zurück).
 * `verify` rechnet für jeden Titel die kerzenbasierten Werte einmal mit den Kerzen der Liste und einmal mit denen aus `bars` und bricht bei Abweichung ab.
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, STEPS (kommagetrennt), NAME (Name der Sicherung)
 */
import { attachBars, lineOf } from '../../ui/lib/bars-store.js';
import { momentumEntry, setMomentumContext } from '../../ui/lib/momentum-entry.js';
import { trendRisk } from '../../ui/lib/trend-risk.js';
import { trend200 } from '../../ui/lib/trend200.js';
import { trendLight } from '../../ui/lib/trend-light.js';
import { trendSpan, trendLine, trendLine200 } from '../../ui/lib/trend-span.js';
import { smaTrendScore, smaReversal } from '../../ui/lib/sma-trend-score.js';
import { newScores } from '../../ui/lib/new-scores.js';
import { formationOf } from '../../ui/lib/formation-store.js';
import { buyZoneOf } from '../../ui/lib/buy-zone.js';
import { rangeInputs } from '../../ui/lib/range-levels.js';

const LISTS = ['watch', 'archive', 'inbox', 'export'];
const mem = new Map(); globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const now = Date.now();
const FN = { ME: momentumEntry, TW: trendRisk, '200er': trend200, Ampel: (c) => trendLight(c, now), Trend: (c) => trendSpan(c, now), Kurslinie: (c) => trendLine(c, now), Linie200: (c) => trendLine200(c, now), SMAT: smaTrendScore, Umkehr: smaReversal, Scores: newScores, Formation: (c) => { const f = formationOf(c, now); return f && { ...f.best, date: f.date }; }, Kaufzone: (c) => buyZoneOf(c), Range: (c) => rangeInputs(c, 1.1).hist };
/** Abweichung zweier Werte: Zahlen auf 1e-4 genau, sonst gleich. → Pfad oder null */
export function differs(a, b, at = '') {
  if (typeof a === 'number' && typeof b === 'number') return Object.is(a, b) || Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a)) ? null : `${at}: ${a} / ${b}`;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = differs(a[k], b[k], `${at}.${k}`); if (d) return d; } return null; }
  return a === b || (a == null && b == null) || typeof a === 'function' ? null : `${at}: ${a} / ${b}`;
}
/** Alle kerzenbasierten Werte je Titel. ME und TW bekommen denselben Peer-Kreis wie in der App. */
export function valuesOf(cands) {
  setMomentumContext(() => ({ universe: cands, desk: null }));
  return new Map(cands.map((c) => [c.id, Object.fromEntries(Object.entries(FN).map(([k, f]) => { try { return [k, structuredClone(f(c) ?? null)]; } catch (e) { return [k, `Fehler: ${e.message}`]; } }))]));
}
export function compare(old, fresh) {
  const bad = []; for (const [id, v] of old) for (const k of Object.keys(FN)) { const d = differs(v[k], fresh.get(id)?.[k]); if (d) bad.push({ id, k, d }); }
  return bad;
}

async function main() {
  const url = process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, ''), post = async (body) => { const r = await fetch(`${url}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': process.env.DISCOVERY_SECRET }, body: JSON.stringify(body) }), j = await r.json().catch(() => null); if (!j?.ok) throw new Error(`${body.op} ${body.step ?? body.blob_type ?? ''} ${body.list ?? ''}: ${j?.error ?? r.status}`); return j; };
  const read = async (b) => (await post({ op: 'read', blob_type: b })).data;
  for (const step of (process.env.STEPS || 'check').split(',').map((s) => s.trim())) {
    console.log(`\n== ${step}`);
    if (step === 'check') { const bars = await read('bars'); console.log(`bars: ${Object.keys(bars.bars ?? {}).length} Titel`); for (const l of LISTS) { const d = await read(l); console.log(`${l}: ${d.candidates.length} Titel · Kerzen in der Liste ${d.candidates.filter((c) => c.swing_analysis).length} · Kurslinie ${d.candidates.filter((c) => c.line).length} · umgezogen ${!!d.lite} · ${Math.round(JSON.stringify(d).length / 1024)} KB`); } }
    else if (step === 'backup') for (const l of LISTS) { const r = await post({ op: 'migrate_bars', step, list: l, name: process.env.NAME || 'kerzen' }); console.log(`${l}: ${r.empty ? 'leer' : `${r.key}, ${Math.round(r.size / 1024)} KB, zurückgelesen und gleich`}`); }
    else if (['copy', 'cut', 'paste'].includes(step)) for (const l of LISTS) console.log(`${l}: ${(await post({ op: 'migrate_bars', step, list: l })).n} Titel`);
    else if (step === 'verify') {
      const bars = await read('bars'), docs = []; for (const l of LISTS) docs.push(await read(l));
      if (docs.some((d) => d.lite)) throw new Error('Liste schon umgezogen, nichts zu vergleichen');
      const a = docs.flatMap((d) => d.candidates), b = structuredClone(a), withSwing = a.filter((c) => c.swing_analysis);
      const lost = withSwing.filter((c) => !bars.bars?.[c.id]);
      for (const c of b) { if (c.swing_analysis) c.line = lineOf(c.swing_analysis); delete c.swing_analysis; }
      attachBars(b, bars);
      const bad = compare(valuesOf(a), valuesOf(b)), titles = new Set(bad.map((x) => x.id));
      console.log(`${withSwing.length} Titel mit Kerzen · fehlend in bars: ${lost.length} · Titel mit abweichenden Werten: ${titles.size} von ${a.length} (${Object.keys(FN).length} Werte je Titel)`);
      for (const x of bad.slice(0, 25)) console.log(`  ${a.find((c) => c.id === x.id).symbol} ${x.k}${x.d}`);
      if (lost.length || titles.size) throw new Error('Vergleich nicht bestanden');
    } else throw new Error(`Unbekannter Schritt ${step}`);
  }
}
if (process.argv[1]?.endsWith('migrate-bars.mjs')) main().catch((e) => { console.error(`✗ ${e.message}`); process.exit(1); });
