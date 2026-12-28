/**
 * Rückblick zum Themen-Screening (`ui/lib/news-themes.js`): läuft über die Feed-Strecke und listet je Stichtag die neuen Themen.
 * node tools/market-bullets/screen.mjs <Ordner mit SP_SPX.de.json …> [--drop=chips,trade]   (--drop: bekannte Themen weglassen, findet das Screening sie selbst?)
 */
import { readFileSync, existsSync } from 'node:fs';
import { feedItems, mergeFeeds, newThemes, regionThemes, KNOWN, THEME_FEEDS } from '../../ui/lib/news-themes.js';
const dir = process.argv[2], drop = (process.argv.find((a) => a.startsWith('--drop='))?.slice(7) ?? '').split(',');
const known = KNOWN.filter((k) => !drop.includes(k.key));
const items = mergeFeeds(THEME_FEEDS.map(([s, l]) => { const f = `${dir}/${s.replace(':', '_')}.${l}.json`; return existsSync(f) ? feedItems(JSON.parse(readFileSync(f, 'utf8')), l) : []; }));
console.log(items.length, 'Meldungen');
for (let d = Date.parse('2026-12-14T08:00:00+01:00'); d <= Date.parse('2026-12-28T10:00:00+01:00'); d += 12 * 36e5) {
  const now = Math.min(d, Date.now()), hh = new Date(now).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit' });
  const rt = regionThemes(items, now, known);
  console.log(`\n${hh} | ${Object.entries(rt).map(([k, l]) => `${k}: ${l.slice(0, 2).map((x) => `${x.label} (${x.n})`).join(', ') || '–'}`).join(' | ')}`);
  for (const t of newThemes(items, now, known)) console.log(`   NEU [${t.lang}] ${t.label}  n=${t.n} x${t.ratio} ${t.sources.join('/')}\n        ${t.titles.slice(0, 3).map((x) => x.title.slice(0, 110)).join('\n        ')}`);
}
