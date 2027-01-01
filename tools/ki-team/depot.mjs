/**
 * Musterdepot des KI-Teams rechnen: node tools/ki-team/depot.mjs (schreibt docs/musterdepot.json nur mit --write).
 * Einstieg = Schlusskurs des ersten Handelstags ab `ab`; über `limit` verfällt die Idee. Ausstieg = Schlusskurs des Tages, an dem eine Regel greift:
 *   trade −15 %, `bruch_kurs` oder 63 Handelstage · spekulativ +20 %, −15 % oder 15 Handelstage · anlage nur nach Beschluss (`beenden`: Datum, `grund`).
 * Rendite in Euro, 0,25 % Kosten je Kauf und Verkauf; Vergleich = MSCI-World-ETF (EUNL.DE) über dieselben Tage.
 */
import fs from 'node:fs';
const FILE = new URL('../../docs/musterdepot.json', import.meta.url), d = JSON.parse(fs.readFileSync(FILE)), cache = new Map();
async function hist(sym) {
  if (!cache.has(sym)) {
    const j = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5y&interval=1d&events=div,splits`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).json(), r = j?.chart?.result?.[0];
    if (!r) throw new Error(`${sym}: keine Kurse`);
    const a = r.indicators.adjclose?.[0]?.adjclose ?? [], c = r.indicators.quote[0].close, off = r.meta.gmtoffset ?? 0, open = r.meta.currentTradingPeriod?.regular?.end * 1000 > Date.now() ? new Date((r.meta.currentTradingPeriod.regular.start + off) * 1000).toISOString().slice(0, 10) : null;
    cache.set(sym, r.timestamp.map((t, i) => ({ day: new Date((t + off) * 1000).toISOString().slice(0, 10), c: c[i], a: a[i] ?? c[i] })).filter((x) => x.c > 0 && x.day !== open));
  }
  return cache.get(sym);
}
const upTo = (h, day, k = 'a') => { let v = null; for (const x of h) { if (x.day > day) break; v = x[k]; } return v; };
const r1 = (v) => Math.round(v * 10) / 10;
for (const p of d.positionen) {
  if (p.status === 'verfallen' || p.status === 'beendet') continue;
  const h = (await hist(p.yahoo)).filter((x) => x.day >= p.ab), fx = p.waehrung === 'EUR' ? null : await hist(`${p.waehrung === 'GBX' ? 'GBP' : p.waehrung}EUR=X`), w = await hist('EUNL.DE');
  if (!h.length) continue;
  const e = h[0], eur = (day) => (fx ? upTo(fx, day) : 1);
  if (p.limit && e.c > p.limit) { Object.assign(p, { status: 'verfallen', grund: `Schlusskurs ${e.c.toFixed(2)} über der Obergrenze ${p.limit}` }); continue; }
  let out = null;
  for (let i = 1; i < h.length && !out; i++) {
    const x = h[i], g = (x.a / e.a - 1) * 100;
    if (p.art !== 'anlage' && g <= -15) out = [x, 'Verlustgrenze −15 %'];
    else if (p.art === 'trade' && p.bruch_kurs && x.c < p.bruch_kurs) out = [x, `Schluss unter ${p.bruch_kurs}`];
    else if (p.art === 'spekulativ' && g >= 20) out = [x, 'Ziel +20 % erreicht'];
    else if (p.art === 'trade' && i >= 63) out = [x, '63 Handelstage']; else if (p.art === 'spekulativ' && i >= 15) out = [x, '15 Handelstage'];
    else if (p.beenden && x.day >= p.beenden) out = [x, p.grund ?? 'Beschluss'];
  }
  const z = out?.[0] ?? h.at(-1), cost = out ? 0.5 : 0.25, ret = (z.a * eur(z.day) / (e.a * eur(e.day)) - 1) * 100 - cost, idx = (upTo(w, z.day) / upTo(w, e.day) - 1) * 100;
  Object.assign(p, { status: out ? 'beendet' : 'offen', einstieg_tag: e.day, einstieg: +e.c.toFixed(4), stand_tag: z.day, kurs: +z.c.toFixed(4), rendite_eur: r1(ret), index_eur: r1(idx), vorsprung: r1(ret - idx), handelstage: h.indexOf(z), ...(out && { grund: out[1] }) });
}
d.stand = new Date().toISOString().slice(0, 10);
d.bilanz = Object.fromEntries(['trade', 'anlage', 'spekulativ'].map((art) => { const l = d.positionen.filter((p) => p.art === art && p.rendite_eur != null); return [art, { n: l.length, vor_index: l.filter((p) => p.vorsprung > 0).length, vorsprung: l.length ? r1(l.reduce((a, p) => a + p.vorsprung, 0) / l.length) : null }]; }));
if (process.argv.includes('--write')) fs.writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(JSON.stringify({ stand: d.stand, bilanz: d.bilanz, positionen: d.positionen.map(({ these, gegen, ...p }) => p) }, null, 1));
