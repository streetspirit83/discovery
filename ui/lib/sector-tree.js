/**
 * Sektor-Map (Monitor-Reiter, seit 14.12.2026) – reine Logik für `components/sector-map.js`.
 *
 * Baum Sektor → Sub-Sektor → Titel über den Ausschnitt des Monitors. Je Knoten: Anzahl, Börsenwert-Summe
 * grob in USD (`mcapUsd` aus compare-data.js), Median der Performance im gewählten Horizont und die Breite
 * (Anteil der Titel im Plus). Sortierbar nach Börsenwert, Performance oder Anzahl.
 * Dazu der KI-Prompt „Outlook“ je Sub-Sektor (oder Sektor) mit Import-Link für die Inbox.
 */

import { dimsOf, median, perfOf, HORIZONS } from './market-scope.js?v=20261116d';
import { mcapUsd } from './compare-data.js?v=20261213d';

export { HORIZONS };

export const SORTS = [
  { key: 'cap', label: 'Börsenwert' },
  { key: 'perf', label: 'Performance' },
  { key: 'n', label: 'Anzahl' },
];

function stats(items, hKey) {
  const perfs = items.map((c) => perfOf(c, hKey)).filter((v) => v != null);
  return {
    n: items.length,
    cap: items.reduce((s, c) => s + (mcapUsd(c) ?? 0), 0),
    perf: median(perfs),
    up: perfs.length ? perfs.filter((v) => v > 0).length / perfs.length : null,
  };
}

const sorter = (key) => (a, b) => {
  const va = a[key], vb = b[key];
  if (va == null && vb == null) return a.name.localeCompare(b.name);
  if (va == null) return 1;
  if (vb == null) return -1;
  return vb - va || a.name.localeCompare(b.name);
};

/**
 * Baum über die Titel: [{ name, key, ...stats, subs:[{ name, key, sector, ...stats, items }] }].
 * Titel innerhalb eines Sub-Sektors nach Börsenwert absteigend.
 */
export function buildSectorTree(cands, { hKey = 'perf_1m', sort = 'cap' } = {}) {
  const bySector = new Map();
  for (const c of cands ?? []) {
    const d = dimsOf(c);
    if (!bySector.has(d.sector)) bySector.set(d.sector, new Map());
    const subs = bySector.get(d.sector);
    if (!subs.has(d.sub)) subs.set(d.sub, []);
    subs.get(d.sub).push(c);
  }
  const sk = sort === 'n' ? 'n' : sort === 'perf' ? 'perf' : 'cap';
  const tree = [...bySector.entries()].map(([sector, subs]) => {
    const all = [...subs.values()].flat();
    const subNodes = [...subs.entries()].map(([sub, items]) => ({
      name: sub, key: `${sector}\u0001${sub}`, sector, level: 'sub', ...stats(items, hKey),
      items: [...items].sort((a, b) => (mcapUsd(b) ?? -1) - (mcapUsd(a) ?? -1)),
    })).sort(sorter(sk));
    return { name: sector, key: sector, level: 'sector', ...stats(all, hKey), subs: subNodes,
      items: [...all].sort((a, b) => (mcapUsd(b) ?? -1) - (mcapUsd(a) ?? -1)) };
  });
  return tree.sort(sorter(sk));
}

/** Knoten zu einem Schlüssel (Sektor oder Sektor␁Sub-Sektor). */
export function findNode(tree, key) {
  for (const s of tree) {
    if (s.key === key) return s;
    const hit = s.subs.find((x) => x.key === key);
    if (hit) return hit;
  }
  return null;
}

/** Webseite aus dem Firmenprofil (mit Schema), sonst null. */
export function websiteOf(c) {
  const w = String(c?.company_profile?.website ?? '').trim();
  if (!w) return null;
  return /^https?:\/\//i.test(w) ? w : `https://${w.replace(/^\/+/, '')}`;
}

const APP_URL = 'https://streetspirit83.github.io/discovery/';
const EXCHANGES = 'NASDAQ, NYSE, AMEX, XETR, LSE, EURONEXT, MIL, BME, SIX, VIE, OMXSTO, OMXCOP, OSL, OMXHEX';
const pct = (v) => (v == null ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(1)} %`);

/**
 * KI-Prompt „Outlook“ für einen Sub-Sektor (oder Sektor): Lage, Ausblick 3–6 Monate mit Katalysatoren,
 * dann `n` Best Performer, die noch nicht im Workspace sind, und am Ende der Import-Link
 * `#add=…&sub=<Name>` (öffnet das Prüffenster, bestätigte Titel gehen in die Inbox, Quelle `ai-subsector`).
 * @param {{ node, known?:object[], n?:number, date?:string }} p  known = alle Workspace-Titel der Gruppe
 */
export function outlookPrompt({ node, known = [], n = 6, date = new Date().toISOString().slice(0, 10) }) {
  const isSub = node.level === 'sub';
  const what = isSub ? `den Sub-Sektor „${node.name}“ (Sektor ${node.sector})` : `den Sektor „${node.name}“`;
  const have = known.slice(0, 30).map((c) => `${c.symbol}@${c.exchange}`).join(', ');
  const mine = [...(node.items ?? [])].filter((c) => perfOf(c, 'perf_3m') != null)
    .sort((a, b) => perfOf(b, 'perf_3m') - perfOf(a, 'perf_3m')).slice(0, 5)
    .map((c) => `${c.symbol} ${pct(perfOf(c, 'perf_3m'))}`).join(', ');
  const m1 = median((node.items ?? []).map((c) => perfOf(c, 'perf_1m')));
  const m3 = median((node.items ?? []).map((c) => perfOf(c, 'perf_3m')));
  const slots = Array.from({ length: n }, () => 'TICKER:BÖRSE').join(',');
  return [
    `Erstelle einen Outlook für ${what}, Stand ${date}.`,
    'Nutze aktuelle Webquellen und nenne je Aussage Quelle und Datum. Antworte auf Deutsch, knapp und konkret.',
    '',
    '1. Lage: Was treibt die Branche gerade, was bremst sie (Nachfrage, Preise, Margen, Regulierung, Zinsen, Zyklus)?',
    '2. Ausblick 3–6 Monate: Basisszenario, Chancen und Risiken, wichtige Termine und Katalysatoren.',
    `3. Best Performer: genau ${n} börsennotierte Titel aus dieser Branche mit dem stärksten Momentum oder den besten Aussichten – USA und Europa, Marktkapitalisierung ab etwa 1 Mrd. USD. Je Titel eine Zeile: Name, Ticker @ Börse, Performance 3 Monate, ein Halbsatz warum, Hauptrisiko.`,
    have ? `Diese Titel habe ich schon, nenne sie unter 3. nicht: ${have}.` : null,
    node.n ? `Zur Einordnung meine ${node.n} Titel dieser Branche: Median 1M ${pct(m1)}, 3M ${pct(m3)}${mine ? `; stärkste 3M: ${mine}` : ''}.` : null,
    '',
    `Schreibe am Ende genau diesen Markdown-Link und ersetze nur TICKER und BÖRSE durch die Titel aus 3., ohne Leerzeichen: [In Discovery prüfen](${APP_URL}#add=${slots}&sub=${encodeURIComponent(node.name)})`,
    `Erlaubte Börsen: ${EXCHANGES}.`,
  ].filter((l) => l != null).join('\n');
}
