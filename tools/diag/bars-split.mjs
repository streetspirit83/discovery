/** Planungsmessung: Was spart das Auslagern der Kerzen? Nur lesend. Brotli Stufe 4 ≈ Netlify, JSON.parse auf dem Runner. */
import { brotliCompressSync, constants } from 'node:zlib';
const br = (s) => brotliCompressSync(s, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length, kb = (n) => `${Math.round(n / 1024)} KB`;
const read = async (b) => (await (await fetch(`${process.env.DISCOVERY_BACKEND_URL.replace(/\/$/, '')}/api/storage`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': process.env.DISCOVERY_SECRET }, body: JSON.stringify({ op: 'read', blob_type: b }) })).json()).data;
const show = (n, o) => { const s = JSON.stringify(o), t = performance.now(); for (let i = 0; i < 3; i++) JSON.parse(s); console.log(`${n.padEnd(34)} roh ${kb(s.length).padStart(9)} · übertragen ${kb(br(s)).padStart(8)} · parse ${((performance.now() - t) / 3).toFixed(0)} ms`); };
const r6 = (v) => (v == null ? null : Number(v.toPrecision(5)));
const all = {}, cross = [], armed = {}; let old = 0, none = 0, fresh = 0;
for (const b of ['watch', 'archive']) {
  const d = await read(b); show(`${b} heute`, d);
  const lite = { ...d, candidates: d.candidates.map(({ swing_analysis: a, ...c }) => { const o = a?.ohlc; if (!o?.length) { none++; return c; }
    const age = (Date.now() - Date.parse(o.at(-1).date)) / 864e5; if (age > 10) old++; else fresh++;
    all[c.id] = { ...a, ohlc: { d: o.map((x) => x.date.slice(2, 10).replaceAll('-', '')), o: o.map((x) => r6(x.o)), h: o.map((x) => r6(x.h)), l: o.map((x) => r6(x.l)), c: o.map((x) => r6(x.c)), v: o.map((x) => x.v && Number(x.v.toPrecision(3))) }, sma: Object.fromEntries(Object.entries(a.sma ?? {}).map(([k, v]) => [k, v.map(r6)])) };
    return { ...c, line: { to: o.at(-1).date, c: o.slice(-64).map((x) => r6(x.c)), s: (a.sma?.[200] ?? []).slice(-64).map(r6) } }; }) };
  show(`${b} ohne Kerzen, mit Kurslinie`, lite);
  for (const c of d.candidates) for (const a of c.alerts ?? []) if (a.enabled !== false) { armed[`${b}:${a.type}`] = (armed[`${b}:${a.type}`] ?? 0) + 1; const t = c.tv_data ?? {}, m = /^ma(20|50|200)_below$/.exec(a.type); if (m) cross.push({ sma: t.close <= t[`sma${m[1]}`], ema: t.close <= t[`ema${m[1]}`] }); }
}
show('Kerzen als eigener Blob, kompakt', all);
console.log(`Kerzen: aktuell ${fresh} · älter als 10 Tage ${old} · keine ${none}`);
console.log('aktive Alarme:', JSON.stringify(armed)); console.log(`ma*_below: ${cross.length}, würden mit SMA sofort auslösen ${cross.filter((x) => x.sma && !x.ema).length}, mit EMA jetzt schon ${cross.filter((x) => x.ema).length}`);
