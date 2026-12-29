/**
 * Erzeugt focus-base.json: Themen je Titel aus den Firmenbeschreibungen der offenen FinanceDatabase (JerBouma, MIT-Lizenz).
 * Gespeichert werden nur die abgeleiteten Schlüssel, keine Texte. Von Hand laufen lassen, etwa alle drei Monate oder nach
 * Änderungen am Themenkatalog:  node tools/theme-signal/build-focus-base.mjs [equities.bz2]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { businessFocus } from '../../ui/lib/business-focus.js';
import { fetchUniverse, parseCsv } from './sources.mjs';

const URL_ = 'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/compression/equities.bz2';
const file = process.argv[2];
const bz = file ? readFileSync(file) : Buffer.from(await (await fetch(URL_)).arrayBuffer());
const rows = parseCsv(execFileSync('bunzip2', ['-c'], { input: bz, maxBuffer: 1e9 }).toString('utf8'));
const ix = Object.fromEntries(rows[0].map((h, i) => [h, i]));
const key = (x) => String(x ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !/^(inc|corp|corporation|ltd|limited|plc|ag|se|sa|nv|co|company|holdings?|group|the|ab|asa|oyj|spa|class|[abcnsv])$/.test(w)).join(' ');
const byIsin = new Map(), bySym = new Map(), byName = new Map();
const put = (m, k, v) => { if (k && (m.get(k)?.d.length ?? 0) < v.d.length) m.set(k, v); };
for (const r of rows.slice(1)) {
  const d = r[ix.summary]; if (!d) continue;
  const v = { d, n: r[ix.name] };
  put(byIsin, r[ix.isin], v);
  if (!r[ix.symbol].includes('.')) put(bySym, r[ix.symbol], v);
  const k = key(v.n); if (k.length > 3) put(byName, k, v);
}
const out = {}; let none = 0;
for (const t of await fetchUniverse()) {
  let v = byIsin.get(t.isin);
  if (!v && /^(NASDAQ|NYSE|AMEX):/.test(t.s)) { const c = bySym.get(t.s.split(':')[1].replace('.', '-')); if (c && key(c.n).split(' ')[0] === key(t.name).split(' ')[0]) v = c; }
  v ??= byName.get(key(t.name));
  if (!v) { none++; continue; }
  const f = businessFocus({ name: t.name, sector: t.sector, sub_sector: t.sub, company_profile: { description: v.d } }).map((x) => x.key);
  if (f.length) out[t.s] = f;
}
const s = Object.keys(out).sort();
writeFileSync(new URL('./focus-base.json', import.meta.url), `{"built":"${new Date().toISOString().slice(0, 10)}","source":"FinanceDatabase (MIT)","titles":{\n${s.map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',\n')}\n}}\n`);
console.log(`${s.length} Titel mit Themen, ${none} ohne Beschreibung`);
